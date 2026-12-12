from datetime import datetime
from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StrictInt, model_validator

from app.schemas.study import ReviewSource


class QuizGenerateRequest(BaseModel):
    document_id: UUID | None = None
    document_ids: list[UUID] | None = Field(default=None, min_length=1, max_length=3)
    num_questions: Annotated[int, Field(strict=True)]
    focus: ReviewSource | None = None
    course_id: UUID | None = None

    @model_validator(mode="after")
    def validate_question_count(self) -> "QuizGenerateRequest":
        if (self.document_id is None) == (self.document_ids is None):
            raise ValueError("Choose one source or a list of sources.")
        if self.document_ids and len(set(self.document_ids)) != len(self.document_ids):
            raise ValueError("Choose distinct source documents.")
        if self.focus is not None and self.document_id is None:
            raise ValueError("Focused practice requires one document.")
        if self.focus is not None:
            if self.num_questions != 3:
                raise ValueError("Focused practice requires exactly 3 questions.")
            return self
        if not 5 <= self.num_questions <= 50:
            raise ValueError("num_questions must be between 5 and 50.")
        return self


# --- Schema CHỈ để gửi cho Gemini (response_schema) ---
# Không dùng extra="forbid" hay StrictInt ở đây: Gemini không hỗ trợ
# "additionalProperties" và sẽ trả lỗi 400. Kết quả trả về luôn được
# validate lại bằng GeneratedQuiz (chặt) bên dưới.
class GeminiQuestionSchema(BaseModel):
    question_text: str
    options: list[str] = Field(description="Exactly four distinct answer options.")
    correct_answer: int = Field(description="Zero-based index (0 to 3) of the correct option.")
    explanation: str
    source_ids: list[int] = Field(description="IDs of 1 to 5 supplied source segments.")


class GeminiQuizSchema(BaseModel):
    questions: list[GeminiQuestionSchema]


# --- Schema CHẶT để validate kết quả từ Gemini ---
class GeneratedQuizCitation(BaseModel):
    model_config = ConfigDict(extra="forbid")

    excerpt_number: StrictInt
    quote: str = Field(min_length=1, max_length=400)


class GeneratedQuestion(BaseModel):
    model_config = ConfigDict(extra="forbid")

    question_text: str
    options: list[str]
    correct_answer: StrictInt
    explanation: str
    citations: list[GeneratedQuizCitation] = Field(min_length=1, max_length=5)


class GeneratedQuiz(BaseModel):
    model_config = ConfigDict(extra="forbid")

    questions: list[GeneratedQuestion]


class ImportSource(BaseModel):
    document_id: UUID


class DraftQuestion(BaseModel):
    question_text: str = Field(min_length=1, max_length=4000)
    options: list[str] = Field(min_length=4, max_length=4)
    correct_answer: Annotated[StrictInt, Field(ge=0, le=3)] | None = None
    source_page_number: int | None = Field(default=None, ge=1)


class QuizCourseWrite(BaseModel):
    course_id: UUID | None


class ImportQuizRequest(ImportSource):
    course_id: UUID | None = None
    questions: list[DraftQuestion] = Field(min_length=1, max_length=50)


class ImportPreview(BaseModel):
    questions: list[DraftQuestion]
    detected: int
    skipped: int


class QuizQuestionRead(BaseModel):
    id: UUID
    position: int
    question_text: str
    options: list[str]


class QuizRead(BaseModel):
    id: UUID
    title: str
    total_questions: int
    questions: list[QuizQuestionRead]


class QuizSummary(BaseModel):
    id: UUID
    title: str
    total_questions: int
    created_at: datetime
    latest_score: int | None
    latest_attempt_id: UUID | None = None
    document_id: UUID
    document_title: str
    course_id: UUID | None
    course_name: str | None
    kind: str


class SubmittedAnswer(BaseModel):
    question_id: UUID
    selected_index: Annotated[StrictInt, Field(ge=0, le=3)] | None = None


class QuizSubmitRequest(BaseModel):
    answers: list[SubmittedAnswer] = Field(max_length=50)
    submission_id: UUID | None = None

    @model_validator(mode="after")
    def question_ids_must_be_unique(self) -> "QuizSubmitRequest":
        question_ids = [answer.question_id for answer in self.answers]
        if len(question_ids) != len(set(question_ids)):
            raise ValueError("Each question may be answered only once.")
        return self


class QuizCitation(BaseModel):
    document_title: str
    page_number: int | None
    chunk_index: int
    quote: str


class QuizQuestionResult(BaseModel):
    question_id: UUID
    position: int
    question_text: str
    options: list[str]
    selected_index: int | None
    correct_answer: int
    is_correct: bool
    explanation: str
    source_document_title: str
    source_document_id: UUID | None = None
    source_chunk_index: int | None
    source_page_number: int | None
    citations: list[QuizCitation] = Field(default_factory=list)


class QuizAttemptRead(BaseModel):
    attempt_id: UUID | None = None
    score: int
    total: int
    results: list[QuizQuestionResult]
