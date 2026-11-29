from collections import defaultdict
from datetime import UTC, date, datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy import case, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.course import Course
from app.models.document import Document, DocumentChunk, DocumentStatus
from app.models.quiz import Quiz, QuizAttempt, QuizQuestion
from app.schemas.study import StudyDay, StudyPlan, StudyTask, StudyTopic, TopicAttempt
from app.services.analytics import selected_answers

TopicKey = tuple[UUID, int | None, int | None]
SESSION_MINUTES = 10
PLAN_DAYS = 7
HISTORY_LIMIT = 6


async def get_owned_course(
    session: AsyncSession, user_id: UUID, course_id: UUID, *, lock: bool = False
) -> Course | None:
    query = select(Course).where(Course.id == course_id, Course.user_id == user_id)
    return await session.scalar(query.with_for_update() if lock else query)


async def get_study_topics(
    session: AsyncSession, user_id: UUID, course_id: UUID
) -> list[StudyTopic]:
    source_chunk = case(
        (DocumentChunk.page_number.is_(None), DocumentChunk.chunk_index), else_=None
    ).label("source_chunk")
    sources = await session.execute(
        select(Document.id, Document.title, DocumentChunk.page_number, source_chunk)
        .join(DocumentChunk, DocumentChunk.document_id == Document.id)
        .where(
            Document.user_id == user_id,
            Document.course_id == course_id,
            Document.status == DocumentStatus.READY.value,
            DocumentChunk.content != "",
        )
        .distinct()
        .order_by(Document.title, Document.id, DocumentChunk.page_number, source_chunk)
    )
    topics: dict[TopicKey, StudyTopic] = {}
    for document_id, title, page, chunk in sources:
        topics[document_id, page, chunk] = StudyTopic(
            document_id=document_id,
            document_title=title,
            page_number=page,
            chunk_index=chunk,
            label=f"Page {page}" if page is not None else f"Passage {chunk + 1}",
            history=[],
        )

    source_document_id = case(
        (QuizQuestion.source_document_title.is_(None), Quiz.document_id),
        else_=QuizQuestion.source_document_id,
    )
    quiz_questions = await session.execute(
        select(source_document_id, Quiz.total_questions, Quiz.kind, QuizQuestion)
        .join(Quiz, Quiz.id == QuizQuestion.quiz_id)
        .join(Document, Document.id == source_document_id)
        .where(
            Quiz.user_id == user_id,
            Document.user_id == user_id,
            Document.course_id == course_id,
        )
    )
    questions_by_quiz: dict[UUID, list[tuple[TopicKey, QuizQuestion]]] = defaultdict(list)
    focused_quiz_ids: set[UUID] = set()
    for document_id, total_questions, kind, question in quiz_questions:
        page = question.source_page_number
        chunk = question.source_chunk_index if page is None else None
        key = (document_id, page, chunk)
        if key in topics:
            questions_by_quiz[question.quiz_id].append((key, question))
            if kind == "practice" or (kind == "legacy" and total_questions == 3):
                focused_quiz_ids.add(question.quiz_id)

    if not questions_by_quiz:
        return list(topics.values())

    attempts = await session.scalars(
        select(QuizAttempt)
        .where(QuizAttempt.user_id == user_id, QuizAttempt.quiz_id.in_(questions_by_quiz))
        .order_by(QuizAttempt.completed_at.desc(), QuizAttempt.id.desc())
    )
    for attempt in attempts:
        answers = selected_answers(attempt.answers)
        topic_results: dict[TopicKey, list[bool]] = defaultdict(list)
        for key, question in questions_by_quiz[attempt.quiz_id]:
            if len(topics[key].history) < HISTORY_LIMIT:
                topic_results[key].append(answers.get(str(question.id)) == question.correct_answer)
        for key, results in topic_results.items():
            topics[key].history.append(TopicAttempt(
                completed_at=attempt.completed_at, correct=sum(results), total=len(results),
                focused=attempt.quiz_id in focused_quiz_ids,
            ))
    return list(topics.values())


def _review_priority(
    topic: StudyTopic, today: date, user_timezone: timezone
) -> tuple[date, float, str]:
    if not topic.history:
        return today, 0.45, "No practice recorded for this section."
    latest = topic.history[0]
    completed_at = latest.completed_at
    if completed_at.tzinfo is None:
        completed_at = completed_at.replace(tzinfo=UTC)
    practice_date = completed_at.astimezone(user_timezone).date()
    missed = latest.total - latest.correct
    difficulty = missed / latest.total
    interval = 1 if difficulty >= 0.5 else 3 if missed else 7
    if difficulty >= 0.5 and not latest.focused:
        interval = 0
    return (
        practice_date + timedelta(days=interval),
        difficulty,
        f"Latest practice: {latest.correct}/{latest.total} correct on {practice_date.isoformat()}.",
    )


def build_study_plan(
    course: Course, topics: list[StudyTopic], now: datetime, utc_offset_minutes: int
) -> StudyPlan:
    user_timezone = timezone(timedelta(minutes=utc_offset_minutes))
    today = now.astimezone(user_timezone).date()
    # The exam date is inclusive to support a short review on exam day.
    duration = (
        min(PLAN_DAYS, (course.exam_date - today).days + 1) if course.exam_date else PLAN_DAYS
    )
    pending = sorted(
        [(topic, *_review_priority(topic, today, user_timezone)) for topic in topics],
        key=lambda item: (-item[2], item[1]),
    )
    days: list[StudyDay] = []
    for offset in range(duration):
        day = today + timedelta(days=offset)
        remaining_minutes = course.daily_minutes
        tasks: list[StudyTask] = []
        deferred: list[tuple[StudyTopic, date, float, str]] = []
        for topic, due, difficulty, reason in pending:
            # Due sections roll forward when a learner skips a day or runs out of time.
            if due > day or remaining_minutes < 5:
                deferred.append((topic, due, difficulty, reason))
                continue
            minutes = min(SESSION_MINUTES, remaining_minutes)
            tasks.append(StudyTask(topic=topic, minutes=minutes, reason=reason))
            remaining_minutes -= minutes
        days.append(StudyDay(date=day, tasks=tasks))
        pending = deferred
    return StudyPlan(topics=topics, days=days)
