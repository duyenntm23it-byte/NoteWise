from datetime import UTC, datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator


class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=2000)


class RagQuery(BaseModel):
    question: str = Field(min_length=1, max_length=4000)
    document_ids: list[UUID] | None = Field(default=None, max_length=100)

    course_id: UUID | None = None
    use_general_knowledge: bool = False
    conversation_id: UUID | None = None
    save_conversation: bool = False
    history: list[ChatTurn] = Field(default_factory=list, max_length=6)

    @field_validator("question")
    @classmethod
    def question_must_not_be_blank(cls, question: str) -> str:
        question = question.strip()
        if not question:
            raise ValueError("Question must not be blank.")
        return question


class CitationRead(BaseModel):
    reference: int
    document_id: UUID
    document_title: str
    chunk_index: int
    page_number: int | None
    content: str


class ConversationSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    title: str
    updated_at: datetime

    @field_validator("updated_at")
    @classmethod
    def normalize_time(cls, value: datetime) -> datetime:
        return value.replace(tzinfo=UTC) if value.tzinfo is None else value.astimezone(UTC)


class RagAnswer(BaseModel):
    answer: str
    citations: list[CitationRead]
    general_knowledge: str | None = None

    conversation: ConversationSummary | None = Field(
        default=None, exclude_if=lambda value: value is None,
    )
    history_save_failed: bool = Field(default=False, exclude_if=lambda value: not value)


class SavedExchange(BaseModel):
    question: str
    response: RagAnswer


class ConversationDetail(ConversationSummary):
    course_id: UUID | None
    document_ids: list[UUID]
    use_general_knowledge: bool
    exchanges: list[SavedExchange]
