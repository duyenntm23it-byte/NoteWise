from pathlib import Path
from uuid import UUID

import pytest
from httpx import ASGITransport, AsyncClient
from pydantic import SecretStr
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.core import db
from app.core.config import settings
from app.core.guest import guests, open_guest, remove_guest
from app.core.security import create_access_token
from app.main import app
from app.models.base import Base
from app.models.course import Course
from app.models.quiz import Quiz, QuizAttempt, QuizQuestion
from app.models.user import User
from app.services.embeddings import get_embedding_service


class GuestEmbeddings:
    async def embed_documents(self, texts: list[str]) -> list[list[float]]:
        return [[0.1] * 768 for _ in texts]


@pytest.mark.asyncio
async def test_guest_material_and_result_are_private_until_saved(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    engine = create_async_engine("sqlite+aiosqlite://")
    factory = async_sessionmaker(engine, expire_on_commit=False)
    monkeypatch.setattr(db, "AsyncSessionLocal", factory)
    monkeypatch.setattr(settings, "document_storage_path", tmp_path)
    monkeypatch.setattr(
        settings, "secret_key", SecretStr("guest-test-secret-key-for-authentication"),
    )
    monkeypatch.setitem(app.dependency_overrides, get_embedding_service, GuestEmbeddings)
    prefix = settings.api_v1_prefix

    try:
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)
        async with factory() as session, session.begin():
            account = User(email="account@example.com", hashed_password="unused")
            session.add(account)
            await session.flush()
            course = Course(name="AI4LIFE", user_id=account.id, daily_minutes=30)
            session.add(course)
        registered = {"Authorization": f"Bearer {create_access_token(account.id)}"}

        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            token = (await client.post(f"{prefix}/auth/guest")).json()["access_token"]
            temporary = {"Authorization": f"Bearer {token}"}
            upload = await client.post(
                f"{prefix}/materials/upload", headers=temporary,
                files={"file": ("notes.txt", b"Source material for the guest.", "text/plain")},
            )
            assert upload.status_code == 201, upload.text
            document_id = UUID(upload.json()["id"])
            async with open_guest(token) as session, session.begin():
                guest = session.info["guest"]
                quiz = Quiz(
                    document_id=document_id, user_id=guest.user_id, kind="exam",
                    title="Quiz", total_questions=1,
                )
                session.add(quiz)
                await session.flush()
                question = QuizQuestion(
                    quiz_id=quiz.id, position=1, question_text="Question",
                    options=["A", "B", "C", "D"], correct_answer=0, explanation="Explanation",
                )
                session.add(question)
                await session.flush()
                session.add(QuizAttempt(
                    quiz_id=quiz.id, user_id=guest.user_id, score=1,
                    answers=[{"question_id": str(question.id), "selected_index": 0}],
                ))
            private_stats = await client.get(f"{prefix}/analytics/summary", headers=temporary)
            assert private_stats.status_code == 403
            assert (await client.get(f"{prefix}/quizzes/", headers=registered)).json() == []

            payload = {"guest_token": token, "course_id": str(course.id)}
            response = await client.post(
                f"{prefix}/auth/guest/save", headers=registered, json=payload,
            )
            assert response.status_code == 204, response.text
            assert (await client.post(
                f"{prefix}/auth/guest/save", headers=registered, json=payload,
            )).status_code == 204
            saved = (await client.get(f"{prefix}/quizzes/", headers=registered)).json()
            assert len(saved) == 1
            assert saved[0]["course_id"] == str(course.id)
            assert saved[0]["latest_score"] == 1
            stats = (await client.get(f"{prefix}/analytics/summary", headers=registered)).json()
            assert stats["courses"][0]["attempt_count"] == 1
            assert stats["courses"][0]["accuracy_percent"] == 100
            assert (tmp_path / str(account.id)).is_dir()
    finally:
        for token, guest in list(guests.items()):
            await remove_guest(token, guest)
        await engine.dispose()
