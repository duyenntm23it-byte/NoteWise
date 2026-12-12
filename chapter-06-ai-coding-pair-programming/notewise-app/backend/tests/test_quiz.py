import json
from collections.abc import AsyncIterator
from types import SimpleNamespace
from typing import Any
from unittest.mock import AsyncMock
from uuid import UUID, uuid4

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import event
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

from app.api.v1.auth import get_current_user
from app.core.db import get_db_session
from app.main import app
from app.models.base import Base
from app.models.document import Document, DocumentChunk
from app.models.user import User
from app.schemas.quiz import GeminiQuizSchema
from app.services.quiz_import import parse_import_pages
from app.services.quizzes import (
    GeminiQuizGenerator,
    InvalidQuizOutput,
    QuizExcerpt,
    get_quiz_generator,
)
from app.services.rag import AnswerProviderError


def generated_quiz(
    count: int = 5,
    *,
    options: list[str] | None = None,
    correct_answer: int = 0,
    source_excerpt: int = 1,
) -> dict[str, Any]:
    return {
        "questions": [
            {
                "question_text": f"Question {index + 1}?",
                "options": (
                    options if options is not None else [f"Choice {letter}" for letter in "ABCD"]
                ),
                "correct_answer": correct_answer,
                "explanation": f"Explanation {index + 1}.",
                "citations": [{"excerpt_number": source_excerpt, "quote": "evidence"}],
            }
            for index in range(count)
        ]
    }


class FakeQuizGenerator:
    def __init__(self, outputs: list[object] | None = None) -> None:
        self.outputs = outputs or []
        self.call_count = 0
        self.contexts: list[list[QuizExcerpt]] = []
        self.feedback: list[str | None] = []

    async def generate(
        self, context: list[QuizExcerpt], num_questions: int, *, feedback: str | None = None
    ) -> object:
        self.call_count += 1
        self.contexts.append(context)
        self.feedback.append(feedback)
        if self.outputs:
            return self.outputs.pop(0)
        return generated_quiz(num_questions)


class FailingQuizGenerator:
    async def generate(
        self, context: list[QuizExcerpt], num_questions: int, *, feedback: str | None = None
    ) -> object:
        raise AnswerProviderError("The quiz provider could not generate this quiz.")


@pytest_asyncio.fixture
async def quiz_client() -> AsyncIterator[
    tuple[AsyncClient, UUID, UUID, UUID, FakeQuizGenerator, UUID, UUID]
]:
    engine = create_async_engine(
        "sqlite+aiosqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

    @event.listens_for(engine.sync_engine, "connect")
    def enable_foreign_keys(connection, _) -> None:
        cursor = connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)

    session_factory = async_sessionmaker(engine, expire_on_commit=False)
    user_id = uuid4()
    other_user_id = uuid4()
    document_id = uuid4()
    second_pdf_id = uuid4()
    processing_document_id = uuid4()
    empty_document_id = uuid4()
    foreign_document_id = uuid4()
    generator = FakeQuizGenerator()
    async with session_factory() as session:
        async with session.begin():
            session.add_all(
                [
                    User(id=user_id, email="quiz@example.com", hashed_password="unused"),
                    User(
                        id=other_user_id,
                        email="other-quiz@example.com",
                        hashed_password="unused",
                    ),
                ]
            )
            await session.flush()
            session.add_all(
                [
                    Document(
                        id=document_id,
                        user_id=user_id,
                        title="Biology notes.pdf",
                        file_path="unused",
                        file_type="pdf",
                        status="ready",
                    ),
                    Document(
                        id=second_pdf_id, user_id=user_id, title="Second chapter.pdf",
                        file_path="unused", file_type="pdf", status="ready",
                    ),
                    Document(
                        id=processing_document_id,
                        user_id=user_id,
                        title="Processing notes.txt",
                        file_path="unused",
                        file_type="txt",
                        status="processing",
                    ),
                    Document(
                        id=empty_document_id,
                        user_id=user_id,
                        title="Empty notes.txt",
                        file_path="unused",
                        file_type="txt",
                        status="ready",
                    ),
                    Document(
                        id=foreign_document_id,
                        user_id=other_user_id,
                        title="Private notes.pdf",
                        file_path="unused",
                        file_type="pdf",
                        status="ready",
                    ),
                ]
            )
            await session.flush()
            session.add_all(
                [
                    DocumentChunk(
                        document_id=document_id,
                        content=f"Passage {index:02d}: " + "evidence " * 120,
                        chunk_index=index,
                        page_number=index + 1,
                    )
                    for index in range(15)
                ] + [DocumentChunk(document_id=second_pdf_id, content="Second chapter evidence",
                                   chunk_index=0, page_number=3)]
            )

    async def override_db_session() -> AsyncIterator[AsyncSession]:
        async with session_factory() as session:
            yield session

    async def override_current_user() -> User:
        return User(id=user_id, email="quiz@example.com", hashed_password="unused")

    app.dependency_overrides[get_db_session] = override_db_session
    app.dependency_overrides[get_current_user] = override_current_user
    app.dependency_overrides[get_quiz_generator] = lambda: generator
    try:
        async with AsyncClient(
            transport=ASGITransport(app=app),
            base_url="http://testserver",
        ) as client:
            yield (
                client,
                user_id,
                document_id,
                foreign_document_id,
                generator,
                processing_document_id,
                empty_document_id,
            )
    finally:
        app.dependency_overrides.pop(get_db_session, None)
        app.dependency_overrides.pop(get_current_user, None)
        app.dependency_overrides.pop(get_quiz_generator, None)
        await engine.dispose()


async def create_quiz(client: AsyncClient, document_id: UUID) -> dict[str, Any]:
    response = await client.post(
        "/api/v1/quizzes/generate",
        json={"document_id": str(document_id), "num_questions": 5},
    )
    assert response.status_code == 201, response.text
    return response.json()


@pytest.mark.asyncio
async def test_course_plan_reacts_to_focused_practice(quiz_client) -> None:
    client, _, document_id, foreign_document, generator, _, _ = quiz_client
    response = await client.post(
        "/api/v1/courses/",
        json={"name": "Biology", "daily_minutes": 10},
    )
    assert response.status_code == 201, response.text
    course_id = response.json()["id"]
    course_url = f"/api/v1/courses/{course_id}"
    assert (await client.put(f"{course_url}/materials/{foreign_document}")).status_code == 404
    assigned = await client.put(f"{course_url}/materials/{document_id}")
    assert assigned.status_code == 200
    assert assigned.json()["course_id"] == course_id

    generator.outputs.append(generated_quiz(source_excerpt=2))
    diagnostic = await create_quiz(client, document_id)
    target_page = generator.contexts[0][1].page_number
    assert target_page is not None
    submitted = await client.post(
        f"/api/v1/quizzes/{diagnostic['id']}/submit", json={"answers": []}
    )
    assert submitted.status_code == 200
    before = (await client.get(f"{course_url}/plan")).json()
    scheduled = before["days"][0]["tasks"][0]
    assert scheduled["minutes"] == 10
    assert scheduled["topic"]["page_number"] == target_page
    assert scheduled["topic"]["history"][0]["correct"] == 0

    source_url = f"/api/v1/materials/{document_id}/source?page_number={target_page}"
    source = await client.get(source_url)
    assert source.status_code == 200
    assert [excerpt.strip() for excerpt in source.json()] == [generator.contexts[0][1].content]
    assert (await client.get(
        f"/api/v1/materials/{foreign_document}/source?page_number=1"
    )).status_code == 404

    response = await client.post(
        "/api/v1/quizzes/generate",
        json={
            "document_id": str(document_id),
            "num_questions": 3,
            "focus": {"page_number": target_page},
        },
    )
    assert response.status_code == 201, response.text
    practice = response.json()
    assert practice["total_questions"] == 3
    assert "correct_answer" not in practice["questions"][0]
    assert {excerpt.page_number for excerpt in generator.contexts[-1]} == {target_page}
    submitted = await client.post(
        f"/api/v1/quizzes/{practice['id']}/submit",
        json={"answers": [
            {"question_id": question["id"], "selected_index": 0}
            for question in practice["questions"]
        ]},
    )
    assert submitted.status_code == 200
    assert submitted.json()["score"] == 3
    after = (await client.get(f"{course_url}/plan")).json()
    history = next(
        topic["history"] for topic in after["topics"] if topic["page_number"] == target_page
    )
    assert [(item["correct"], item["total"]) for item in history] == [(3, 3), (0, 5)]
    assert after["days"][0]["tasks"][0]["topic"]["page_number"] != target_page


@pytest.mark.asyncio
async def test_generate_quiz_uses_spread_context_and_hides_answer_key(quiz_client) -> None:
    client, _, document_id, _, generator, _, _ = quiz_client

    response = await client.post(
        "/api/v1/quizzes/generate",
        json={"document_id": str(document_id), "num_questions": 5},
    )

    assert response.status_code == 201, response.text
    payload = response.json()
    assert payload["total_questions"] == 5
    assert len(payload["questions"]) == 5
    assert all(
        set(question) == {"id", "position", "question_text", "options"}
        for question in payload["questions"]
    )
    assert all(
        "correct_answer" not in question and "explanation" not in question
        for question in payload["questions"]
    )
    assert generator.call_count == 1
    context = generator.contexts[0]
    assert sum(len(excerpt.content) for excerpt in context) <= 12_000
    assert context[0].chunk_index == 0
    assert context[-1].chunk_index == 14
    assert len({excerpt.chunk_index for excerpt in context}) == len(context)


@pytest.mark.asyncio
async def test_generate_quiz_hides_foreign_document(quiz_client) -> None:
    client, _, _, foreign_document_id, generator, _, _ = quiz_client

    response = await client.post(
        "/api/v1/quizzes/generate",
        json={"document_id": str(foreign_document_id), "num_questions": 5},
    )

    assert response.status_code == 404
    assert generator.call_count == 0


@pytest.mark.asyncio
async def test_generate_quiz_rejects_document_not_ready(quiz_client) -> None:
    client, _, _, _, generator, processing_document_id, _ = quiz_client

    response = await client.post(
        "/api/v1/quizzes/generate",
        json={"document_id": str(processing_document_id), "num_questions": 5},
    )
    assert response.status_code == 409
    assert generator.call_count == 0


@pytest.mark.asyncio
async def test_generate_quiz_rejects_empty_document_without_calling_generator(quiz_client) -> None:
    client, _, _, _, generator, _, empty_document_id = quiz_client

    response = await client.post(
        "/api/v1/quizzes/generate",
        json={"document_id": str(empty_document_id), "num_questions": 5},
    )

    assert response.status_code == 422
    assert generator.call_count == 0


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "invalid_output",
    [
        generated_quiz(options=["Only", "three", "choices"]),
        generated_quiz(correct_answer=4),
        generated_quiz(count=4),
        generated_quiz(source_excerpt=99),
        {"questions": [
            {**question, "citations": [{"excerpt_number": 1, "quote": "Invented text"}]}
            for question in generated_quiz()["questions"]
        ]},
        generated_quiz(options=["Same", "Same", "Other", "Last"]),
        {
            "questions": [
                {
                    "question_text": "Repeated?",
                    "options": ["A", "B", "C", "D"],
                    "correct_answer": 0,
                    "explanation": "Reason",
                    "citations": [{"excerpt_number": 1, "quote": "evidence"}],
                },
                {
                    "question_text": " repeated? ",
                    "options": ["E", "F", "G", "H"],
                    "correct_answer": 0,
                    "explanation": "Reason",
                    "citations": [{"excerpt_number": 1, "quote": "evidence"}],
                },
                *generated_quiz(count=3)["questions"],
            ]
        },
        {"questions": [{"question_text": "Missing choices"}]},
    ],
)
async def test_invalid_quiz_output_regenerates_once_then_returns_502(
    quiz_client, invalid_output: object
) -> None:
    client, _, document_id, _, generator, _, _ = quiz_client
    generator.outputs = [invalid_output, invalid_output]

    response = await client.post(
        "/api/v1/quizzes/generate",
        json={"document_id": str(document_id), "num_questions": 5},
    )

    assert response.status_code == 502
    assert generator.call_count == 2


@pytest.mark.asyncio
async def test_generate_quiz_rejects_more_than_fifty_questions(quiz_client) -> None:
    client, _, document_id, _, generator, _, _ = quiz_client

    response = await client.post(
        "/api/v1/quizzes/generate",
        json={"document_id": str(document_id), "num_questions": 51},
    )

    assert response.status_code == 422
    assert generator.call_count == 0


@pytest.mark.asyncio
async def test_generate_ten_questions_after_one_invalid_output(quiz_client) -> None:
    client, _, document_id, _, generator, _, _ = quiz_client
    generator.outputs = [generated_quiz(count=4), generated_quiz(count=10)]

    response = await client.post(
        "/api/v1/quizzes/generate",
        json={"document_id": str(document_id), "num_questions": 10},
    )

    assert response.status_code == 201, response.text
    assert response.json()["total_questions"] == 10
    assert len(response.json()["questions"]) == 10
    assert generator.call_count == 2
    assert generator.feedback == [
        None, "The quiz provider returned the wrong number of questions."
    ]


@pytest.mark.asyncio
async def test_generate_quiz_returns_503_without_google_key(quiz_client) -> None:
    client, _, document_id, _, generator, _, _ = quiz_client
    app.dependency_overrides[get_quiz_generator] = lambda: GeminiQuizGenerator(None)

    response = await client.post(
        "/api/v1/quizzes/generate",
        json={"document_id": str(document_id), "num_questions": 5},
    )

    assert response.status_code == 503
    assert "GOOGLE_API_KEY" in response.json()["detail"]
    assert generator.call_count == 0


@pytest.mark.asyncio
async def test_quiz_provider_failure_returns_502(quiz_client) -> None:
    client, _, document_id, _, _, _, _ = quiz_client
    app.dependency_overrides[get_quiz_generator] = lambda: FailingQuizGenerator()

    response = await client.post(
        "/api/v1/quizzes/generate",
        json={"document_id": str(document_id), "num_questions": 5},
    )

    assert response.status_code == 502


@pytest.mark.asyncio
async def test_get_quiz_and_quiz_list_never_return_answer_keys(quiz_client) -> None:
    client, _, document_id, _, _, _, _ = quiz_client
    quiz = await create_quiz(client, document_id)

    detail = await client.get(f"/api/v1/quizzes/{quiz['id']}")
    listing = await client.get("/api/v1/quizzes/")
    latest = await client.get(f"/api/v1/quizzes/{quiz['id']}/latest-attempt")

    assert detail.status_code == 200
    assert listing.status_code == 200
    assert latest.status_code == 404
    for question in detail.json()["questions"]:
        assert "correct_answer" not in question
        assert "explanation" not in question
        assert "source_chunk_index" not in question
    assert listing.json()[0]["latest_score"] is None


@pytest.mark.asyncio
async def test_submit_scores_correct_wrong_and_unanswered_answers(quiz_client) -> None:
    client, _, document_id, _, _, _, _ = quiz_client
    quiz = await create_quiz(client, document_id)
    questions = quiz["questions"]

    response = await client.post(
        f"/api/v1/quizzes/{quiz['id']}/submit",
        json={
            "answers": [
                {
                    "question_id": questions[0]["id"],
                    "selected_index": 0,
                    "correct_answer": 3,
                    "is_correct": False,
                },
                {"question_id": questions[1]["id"], "selected_index": 1},
            ],
            "score": 5,
        },
    )

    assert response.status_code == 200, response.text
    result = response.json()
    assert result["score"] == 1
    assert result["total"] == 5
    assert result["results"][0]["is_correct"] is True
    assert result["results"][0]["correct_answer"] == 0
    assert result["results"][1]["is_correct"] is False
    assert result["results"][1]["selected_index"] == 1
    assert result["results"][2]["selected_index"] is None
    assert result["results"][2]["is_correct"] is False
    assert result["results"][0]["source_document_title"] == "Biology notes.pdf"
    assert result["results"][0]["source_document_id"] == str(document_id)
    assert result["results"][0]["source_page_number"] == 1
    latest = await client.get(f"/api/v1/quizzes/{quiz['id']}/latest-attempt")
    assert latest.status_code == 200
    assert latest.json() == result

    second = await client.post(f"/api/v1/quizzes/{quiz['id']}/submit", json={"answers": []})
    latest = await client.get(f"/api/v1/quizzes/{quiz['id']}/latest-attempt")
    assert latest.json() == second.json()
    assert latest.json()["score"] == 0


@pytest.mark.asyncio
async def test_submit_rejects_invalid_selected_index(quiz_client) -> None:
    client, _, document_id, _, _, _, _ = quiz_client
    quiz = await create_quiz(client, document_id)

    response = await client.post(
        f"/api/v1/quizzes/{quiz['id']}/submit",
        json={"answers": [{"question_id": quiz["questions"][0]["id"], "selected_index": 4}]},
    )

    assert response.status_code == 422


@pytest.mark.asyncio
async def test_submit_rejects_question_id_not_in_quiz(quiz_client) -> None:
    client, _, document_id, _, _, _, _ = quiz_client
    quiz = await create_quiz(client, document_id)

    response = await client.post(
        f"/api/v1/quizzes/{quiz['id']}/submit",
        json={"answers": [{"question_id": str(uuid4()), "selected_index": 0}]},
    )

    assert response.status_code == 422


@pytest.mark.asyncio
async def test_submit_rejects_duplicate_question_ids(quiz_client) -> None:
    client, _, document_id, _, _, _, _ = quiz_client
    quiz = await create_quiz(client, document_id)
    first_question_id = quiz["questions"][0]["id"]

    response = await client.post(
        f"/api/v1/quizzes/{quiz['id']}/submit",
        json={
            "answers": [
                {"question_id": first_question_id, "selected_index": 0},
                {"question_id": first_question_id, "selected_index": 1},
            ]
        },
    )

    assert response.status_code == 422


@pytest.mark.asyncio
async def test_submit_hides_foreign_quiz(quiz_client) -> None:
    client, _, document_id, foreign_document_id, _, _, _ = quiz_client
    quiz = await create_quiz(client, document_id)
    submitted = await client.post(f"/api/v1/quizzes/{quiz['id']}/submit", json={"answers": []})
    assert submitted.status_code == 200
    session_dependency = app.dependency_overrides[get_db_session]
    session_generator = session_dependency()
    session = await anext(session_generator)
    try:
        from sqlalchemy import select, update

        from app.models.quiz import Quiz

        foreign_user_id = await session.scalar(
            select(Document.user_id).where(Document.id == foreign_document_id)
        )
        assert foreign_user_id is not None
        await session.execute(
            update(Quiz).where(Quiz.id == UUID(quiz["id"])).values(user_id=foreign_user_id)
        )
        await session.commit()
    finally:
        await session_generator.aclose()

    detail = await client.get(f"/api/v1/quizzes/{quiz['id']}")
    latest = await client.get(f"/api/v1/quizzes/{quiz['id']}/latest-attempt")
    deletion = await client.delete(f"/api/v1/quizzes/{quiz['id']}")
    response = await client.post(
        f"/api/v1/quizzes/{quiz['id']}/submit",
        json={"answers": []},
    )

    assert detail.status_code == 404
    assert latest.status_code == 404
    assert deletion.status_code == 404
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_delete_saved_quiz_keeps_its_document(quiz_client) -> None:
    client, _, document_id, _, _, _, _ = quiz_client
    quiz = await create_quiz(client, document_id)
    path = f"/api/v1/quizzes/{quiz['id']}"
    assert (await client.post(f"{path}/submit", json={"answers": []})).status_code == 200
    assert (await client.delete(path)).status_code == 204
    assert (await client.get(path)).status_code == 404
    assert (await client.get(f"{path}/latest-attempt")).status_code == 404
    assert (await client.delete(path)).status_code == 404
    documents = await client.get("/api/v1/materials/")
    assert any(item["id"] == str(document_id) for item in documents.json())


@pytest.mark.asyncio
async def test_generation_read_then_write_persists_quiz_and_attempt(quiz_client) -> None:
    client, _, document_id, _, _, _, _ = quiz_client
    quiz = await create_quiz(client, document_id)
    response = await client.post(
        f"/api/v1/quizzes/{quiz['id']}/submit",
        json={"answers": []},
    )

    assert response.status_code == 200
    assert response.json()["score"] == 0
    listing = await client.get("/api/v1/quizzes/")
    assert listing.json()[0]["latest_score"] == 0

def test_gemini_response_schema_has_no_unsupported_keywords() -> None:
    # Gemini trả 400 nếu schema chứa additionalProperties
    schema_text = json.dumps(GeminiQuizSchema.model_json_schema())
    assert "additionalProperties" not in schema_text


@pytest.mark.asyncio
async def test_gemini_source_ids_resolve_to_original_text(monkeypatch) -> None:
    question = generated_quiz(count=1)["questions"][0]
    question.pop("citations")
    provider = AsyncMock(return_value=SimpleNamespace(
        text=json.dumps({"questions": [{**question, "source_ids": [2, 1]}]})
    ))
    generator = GeminiQuizGenerator(None)
    monkeypatch.setattr(generator._answer_service, "generate_structured", provider)
    excerpts = [
        QuizExcerpt(7, 0, 1, "Original\n supporting text."),
        QuizExcerpt(8, 1, 2, "Another source."),
    ]

    quiz = await generator.generate(excerpts, 1, feedback="Use a supporting source.")

    assert [citation.model_dump() for citation in quiz.questions[0].citations] == [
        {"excerpt_number": 8, "quote": "Another source."},
        {"excerpt_number": 7, "quote": "Original supporting text."},
    ]
    prompt = provider.await_args.args[0]
    assert "Use a supporting source." in prompt
    assert "Source ID 2" in prompt

    provider.return_value = SimpleNamespace(
        text=json.dumps({"questions": [{**question, "source_ids": [99]}]})
    )
    with pytest.raises(InvalidQuizOutput, match="only source IDs"):
        await generator.generate(excerpts, 1)


def test_import_reads_inline_answer_without_appending_it_to_option_d() -> None:
    preview = parse_import_pages([
        (3, "Câu 12. “Nói đi đôi với làm” thể hiện nguyên tắc nào?\n"
            "A. Thống nhất lời nói và việc làm.\nB. Ưu tiên lời nói hơn kết quả.\n"
            "C. Đánh giá qua khẩu hiệu.\nD. Không cần tự rèn luyện.\n"
            "Đáp án: A\nGiải thích: A. Lời nói đi cùng hành động.\n"
            "Câu 13. Câu tiếp theo?\nA. Một\nB. Hai\nC. Ba\nD. Bốn"),
        (4, "Bảng đáp án\n13. C"),
    ])

    assert preview.detected == 2 and preview.skipped == 0
    first, second = preview.questions
    assert first.options[3] == "Không cần tự rèn luyện."
    assert first.correct_answer == 0
    assert first.source_page_number == 3
    assert second.correct_answer == 2


def test_import_does_not_count_numbered_headings_toward_question_limit() -> None:
    exam = "\n".join(
        f"Câu {number}. Câu hỏi {number}?\nA. Một\nB. Hai\nC. Ba\nD. Bốn"
        for number in range(1, 51)
    )
    preview = parse_import_pages([(1, f"1. Hướng dẫn làm bài\n{exam}")])

    assert preview.detected == 51
    assert preview.skipped == 1
    assert len(preview.questions) == 50


@pytest.mark.asyncio
async def test_fifty_question_exam_and_import_are_player_safe(quiz_client) -> None:
    client, _, document_id, _, _, _, _ = quiz_client
    response = await client.post("/api/v1/quizzes/generate", json={
        "document_ids": [str(document_id)], "num_questions": 50,
    })
    assert response.status_code == 201, response.text
    exam = response.json()
    assert len(exam["questions"]) == 50
    assert not any("correct_answer" in item for item in exam["questions"])
    score = await client.post(f"/api/v1/quizzes/{exam['id']}/submit", json={
        "answers": [{"question_id": item["id"], "selected_index": 0}
                    for item in exam["questions"]],
    })
    assert score.status_code == 200, score.text
    assert score.json()["score"] == 50

    draft = parse_import_pages([
        (1, "Câu 1. Câu hỏi mẫu?\nA. Một\nB. Hai\nC. Ba\nD. Bốn"),
        (2, "Đáp án\n1.B"),
    ])
    assert draft.detected == 1 and draft.skipped == 0
    assert draft.questions[0].correct_answer == 1
    assert draft.questions[0].source_page_number == 1
    imported = await client.post("/api/v1/quizzes/import", json={
        "document_id": str(document_id),
        "questions": [item.model_dump() for item in draft.questions],
    })
    assert imported.status_code == 201, imported.text
    quiz = imported.json()
    assert "correct_answer" not in quiz["questions"][0]
    score = await client.post(f"/api/v1/quizzes/{quiz['id']}/submit", json={
        "answers": [{"question_id": quiz["questions"][0]["id"], "selected_index": 1}],
    })
    assert score.json()["score"] == 1
    assert score.json()["results"][0]["source_page_number"] == 1

@pytest.mark.asyncio
async def test_assign_quiz_after_submission_keeps_attempt_and_other_quizzes(quiz_client) -> None:
    client, _, document_id, _, _, _, _ = quiz_client
    course = await client.post("/api/v1/courses/", json={"name": "Kinh tế chính trị"})
    course_id = course.json()["id"]
    duplicate = await client.post("/api/v1/courses/", json={"name": " KINH TẾ CHÍNH TRỊ "})
    assert duplicate.status_code == 409
    assert duplicate.json()["detail"] == "Môn học đã tồn tại."
    assigned = await client.put(f"/api/v1/courses/{course_id}/materials/{document_id}")
    assert assigned.status_code == 200
    source = {"document_ids": [str(document_id)], "num_questions": 5}
    first = await client.post("/api/v1/quizzes/generate", json={**source, "course_id": None})
    second = await client.post("/api/v1/quizzes/generate", json=source)
    assert first.status_code == second.status_code == 201
    quiz_id, other_id = first.json()["id"], second.json()["id"]
    listing = {item["id"]: item for item in (await client.get("/api/v1/quizzes/")).json()}
    assert listing[quiz_id]["course_id"] is None
    assert listing[other_id]["course_id"] == course_id
    submitted = await client.post(f"/api/v1/quizzes/{quiz_id}/submit", json={"answers": []})
    assert submitted.status_code == 200
    assert (await client.put(f"/api/v1/quizzes/{quiz_id}/course", json={
        "course_id": str(uuid4()),
    })).status_code == 404
    assert (await client.put(f"/api/v1/quizzes/{quiz_id}/course", json={
        "course_id": course_id,
    })).status_code == 204
    latest = await client.get(f"/api/v1/quizzes/{quiz_id}/latest-attempt")
    assert latest.json() == submitted.json()
    listing = {item["id"]: item for item in (await client.get("/api/v1/quizzes/")).json()}
    assert listing[quiz_id]["course_id"] == listing[other_id]["course_id"] == course_id
    assert listing[quiz_id]["latest_score"] == 0
    draft = parse_import_pages([
        (1, "Câu 1. Câu hỏi mẫu?\nA. Một\nB. Hai\nC. Ba\nD. Bốn\nĐáp án\n1.B"),
    ])
    imported = await client.post("/api/v1/quizzes/import", json={
        "document_id": str(document_id),
        "course_id": None,
        "questions": [item.model_dump() for item in draft.questions],
    })
    assert imported.status_code == 201, imported.text
    listing = {item["id"]: item for item in (await client.get("/api/v1/quizzes/")).json()}
    assert listing[imported.json()["id"]]["course_id"] is None
    assert (await client.get("/api/v1/courses/")).json()["courses"][0]["quiz_count"] == 2
    assert (await client.delete(f"/api/v1/courses/{course_id}")).status_code == 204
    assert (await client.delete(f"/api/v1/courses/{course_id}")).status_code == 404
    listing = {item["id"]: item for item in (await client.get("/api/v1/quizzes/")).json()}
    assert listing[quiz_id]["course_id"] is None
    assert listing[other_id]["course_id"] is None
    materials = (await client.get("/api/v1/courses/")).json()["materials"]
    assert next(item for item in materials if item["id"] == str(document_id))["course_id"] is None
    after_delete = await client.get(f"/api/v1/quizzes/{quiz_id}/latest-attempt")
    assert after_delete.json() == submitted.json()


@pytest.mark.asyncio
async def test_multi_pdf_exam_preserves_both_sources(quiz_client) -> None:
    client, _, first, _, _, _, _ = quiz_client
    materials = (await client.get("/api/v1/courses/")).json()["materials"]
    second = next(item["id"] for item in materials if item["title"] == "Second chapter.pdf")
    ids = [str(first), second]
    request = {"document_ids": ids, "num_questions": 5}
    rejected = await client.post("/api/v1/quizzes/generate", json=request)
    assert rejected.status_code == 422
    course_id = (await client.post("/api/v1/courses/", json={"name": "Biology"})).json()["id"]
    for doc_id in ids:
        assigned = await client.put(f"/api/v1/courses/{course_id}/materials/{doc_id}")
        assert assigned.status_code == 200

    class MultiGenerator(FakeQuizGenerator):
        async def generate(self, context, num_questions, *, feedback=None):
            result = await super().generate(context, num_questions)
            second_citation = {
                "excerpt_number": context[-1].excerpt_number,
                "quote": "Second chapter evidence",
            }
            result["questions"][0]["citations"].append(second_citation)
            result["questions"][-1]["citations"] = [second_citation]
            return result

    app.dependency_overrides[get_quiz_generator] = lambda: MultiGenerator()
    reply = await client.post("/api/v1/quizzes/generate", json=request)
    assert reply.status_code == 201, reply.text
    result = await client.post(f"/api/v1/quizzes/{reply.json()['id']}/submit", json={"answers": []})
    assert result.status_code == 200
    citations = result.json()["results"][0]["citations"]
    assert [citation["quote"] for citation in citations] == ["evidence", "Second chapter evidence"]
    assert [citation["page_number"] for citation in citations] == [1, 3]
    latest = await client.get(f"/api/v1/quizzes/{reply.json()['id']}/latest-attempt")
    assert latest.json()["results"][0]["citations"] == citations
    assert {item["source_document_title"] for item in result.json()["results"]} == {
        "Biology notes.pdf", "Second chapter.pdf",
    }


@pytest.mark.asyncio
async def test_retrying_a_saved_draft_does_not_create_another_attempt(quiz_client) -> None:
    client, _, document_id, _, _, _, _ = quiz_client
    quiz = await create_quiz(client, document_id)
    url = f"/api/v1/quizzes/{quiz['id']}/submit"
    submission_id = str(uuid4())
    choice = {"question_id": quiz["questions"][0]["id"], "selected_index": 0}
    first = await client.post(url, json={"submission_id": submission_id, "answers": [choice]})
    assert first.status_code == 200, first.text

    retry = await client.post(url, json={"submission_id": submission_id, "answers": []})
    assert retry.status_code == 200, retry.text
    assert retry.json() == first.json()
    summary = await client.get("/api/v1/analytics/summary")
    assert summary.json()["total_attempts"] == 1
