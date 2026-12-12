from collections.abc import AsyncGenerator

from fastapi import HTTPException, Request
from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from app.core.config import settings
from app.core.guest import GUEST_PREFIX, MAX_UPLOADS, MAX_WRITES, open_guest

engine = create_async_engine(
    settings.database_url,
    pool_pre_ping=True,
    pool_size=5,
    max_overflow=10,
)
AsyncSessionLocal = async_sessionmaker(engine, expire_on_commit=False)


async def get_db_session(request: Request) -> AsyncGenerator[AsyncSession, None]:
    scheme, _, token = request.headers.get("authorization", "").partition(" ")
    if scheme.lower() == "bearer" and token.startswith(GUEST_PREFIX):
        path = request.url.path.removeprefix(settings.api_v1_prefix)
        if not (
            path.startswith(("/materials/", "/quizzes/", "/rag/"))
            or (path.rstrip("/") == "/courses" and request.method == "GET")
        ):
            raise HTTPException(403, "Đăng nhập để mở mục này.")
        async with open_guest(token) as guest_session:
            guest = guest_session.info["guest"]
            if request.method in {"POST", "PUT", "PATCH"}:
                if guest.writes >= MAX_WRITES:
                    raise HTTPException(429, "Phiên khách đã đạt giới hạn thao tác.")
                guest.writes += 1
            if path == "/materials/upload" and request.method == "POST":
                if guest.uploads >= MAX_UPLOADS:
                    raise HTTPException(429, "Phiên khách đã đạt giới hạn tải tệp.")
                guest.uploads += 1
            yield guest_session
        return
    async with AsyncSessionLocal() as session:
        yield session
