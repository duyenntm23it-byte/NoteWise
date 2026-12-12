from asyncio import Lock, sleep, to_thread
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from dataclasses import dataclass, field
from pathlib import Path
from secrets import token_urlsafe
from shutil import copyfile
from tempfile import TemporaryDirectory
from time import monotonic
from uuid import UUID, uuid4

from fastapi import HTTPException
from sqlalchemy import inspect, select
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, create_async_engine

from app.core.config import settings
from app.models.base import Base
from app.models.course import Course
from app.models.document import Document, DocumentChunk
from app.models.quiz import Quiz, QuizAttempt, QuizQuestion
from app.models.user import User

GUEST_PREFIX = "guest."
GUEST_LIFETIME_SECONDS = 7200
MAX_GUESTS = 24
MAX_UPLOADS = 6
MAX_WRITES = 80


@dataclass
class Guest:
    user_id: UUID
    engine: AsyncEngine
    storage: TemporaryDirectory
    expires: float
    uploads: int = 0
    writes: int = 0
    lock: Lock = field(default_factory=Lock)


guests: dict[str, Guest] = {}
creation_lock = Lock()


async def remove_guest(token: str, guest: Guest) -> None:
    guests.pop(token, None)
    await guest.engine.dispose()
    await to_thread(guest.storage.cleanup)


async def clean_expired_guests() -> None:
    while True:
        await sleep(60)
        for token, guest in list(guests.items()):
            if guest.expires <= monotonic() and not guest.lock.locked():
                async with guest.lock:
                    if guests.get(token) is guest:
                        await remove_guest(token, guest)


async def create_guest() -> str:
    async with creation_lock:
        if len(guests) >= MAX_GUESTS:
            raise HTTPException(503, "Phiên khách đang bận. Hãy thử lại hoặc đăng nhập.")
        token = GUEST_PREFIX + token_urlsafe(32)
        user_id = uuid4()
        engine = create_async_engine("sqlite+aiosqlite:///:memory:")
        storage = TemporaryDirectory(prefix="notewise-guest-")
        try:
            async with engine.begin() as connection:
                await connection.run_sync(Base.metadata.create_all)
            async with AsyncSession(engine) as session, session.begin():
                session.add(User(
                    id=user_id, email=f"{user_id}@guest.invalid", hashed_password="guest",
                    is_active=True,
                ))
        except BaseException:
            await engine.dispose()
            storage.cleanup()
            raise
        guests[token] = Guest(user_id, engine, storage, monotonic() + GUEST_LIFETIME_SECONDS)
        return token


@asynccontextmanager
async def open_guest(token: str) -> AsyncIterator[AsyncSession]:
    guest = guests.get(token)
    if guest is None:
        raise HTTPException(401, "Phiên khách đã hết hạn.")
    async with guest.lock:
        if guests.get(token) is not guest or guest.expires <= monotonic():
            raise HTTPException(401, "Phiên khách đã hết hạn.")
        async with AsyncSession(guest.engine, expire_on_commit=False) as session:
            session.info["guest"] = guest
            yield session


def clone_row(row: Base, **overrides: object) -> Base:
    values = {column.key: getattr(row, column.key) for column in inspect(type(row)).column_attrs}
    return type(row)(**(values | overrides))


async def save_guest(session: AsyncSession, token: str, user_id: UUID, course_id: UUID) -> None:
    files: list[Path] = []
    try:
        async with open_guest(token) as source, session.begin():
            course = await session.scalar(select(Course).where(
                Course.id == course_id, Course.user_id == user_id,
            ).with_for_update())
            if course is None:
                raise HTTPException(404, "Không tìm thấy môn học.")
            documents = list(await source.scalars(select(Document)))
            quizzes = list(await source.scalars(select(Quiz)))
            existing = set(await session.scalars(select(Document.id).where(
                Document.id.in_([doc.id for doc in documents]), Document.user_id == user_id,
            )))
            if existing:
                if existing == {doc.id for doc in documents}:
                    return
                raise HTTPException(409, "Phiên khách đã được lưu một phần.")
            destination = settings.document_storage_path.resolve() / str(user_id)
            await to_thread(destination.mkdir, parents=True, exist_ok=True)
            for document in documents:
                path = destination / f"{uuid4()}.{document.file_type}"
                if Path(document.file_path).is_file():
                    files.append(path)
                    await to_thread(copyfile, document.file_path, path)
                session.add(clone_row(
                    document, user_id=user_id, course_id=course_id, file_path=str(path),
                ))
            await session.flush()
            session.add_all(clone_row(row) for row in await source.scalars(select(DocumentChunk)))
            session.add_all(clone_row(row, user_id=user_id, course_id=course_id) for row in quizzes)
            await session.flush()
            session.add_all(clone_row(row) for row in await source.scalars(select(QuizQuestion)))
            session.add_all(
                clone_row(row, user_id=user_id)
                for row in await source.scalars(select(QuizAttempt))
            )
    except BaseException:
        for path in files:
            await to_thread(path.unlink, missing_ok=True)
        raise
