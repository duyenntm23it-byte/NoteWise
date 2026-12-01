from datetime import date, datetime
from typing import Annotated, Self
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator


class CourseWrite(BaseModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
    exam_date: date | None = None
    daily_minutes: int = Field(default=30, ge=5, le=240)


class CourseRead(CourseWrite):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    quiz_count: int = 0


class StudyMaterial(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    title: str
    status: str
    course_id: UUID | None


class CourseList(BaseModel):
    courses: list[CourseRead]
    materials: list[StudyMaterial]


class SourceLocation(BaseModel):
    page_number: int | None = Field(default=None, ge=1)
    chunk_index: int | None = Field(default=None, ge=0)


class ReviewSource(SourceLocation):
    @model_validator(mode="after")
    def require_one_location(self) -> Self:
        if (self.page_number is None) == (self.chunk_index is None):
            raise ValueError("Choose exactly one source page or passage.")
        return self


class TopicAttempt(BaseModel):
    completed_at: datetime
    correct: int
    total: int
    focused: bool


class StudyTopic(SourceLocation):
    document_id: UUID
    document_title: str
    label: str
    history: list[TopicAttempt]


class StudyTask(BaseModel):
    topic: StudyTopic
    minutes: int
    reason: str


class StudyDay(BaseModel):
    date: date
    tasks: list[StudyTask]


class StudyPlan(BaseModel):
    topics: list[StudyTopic]
    days: list[StudyDay]
