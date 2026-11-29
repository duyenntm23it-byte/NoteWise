from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field, field_validator, model_validator


class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=2000)


class RagQuery(BaseModel):
    question: str = Field(min_length=1, max_length=4000)
    document_ids: list[UUID] | None = Field(default=None, max_length=100)

    course_id: UUID | None = None
    use_general_knowledge: bool = False
    history: list[ChatTurn] = Field(default_factory=list, max_length=6)

    @model_validator(mode="after")
    def general_knowledge_requires_course(self) -> "RagQuery":
        if self.use_general_knowledge and self.course_id is None:
            raise ValueError("Choose a course to use general knowledge.")
        return self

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


class RagAnswer(BaseModel):
    answer: str
    citations: list[CitationRead]
    general_knowledge: str | None = None
