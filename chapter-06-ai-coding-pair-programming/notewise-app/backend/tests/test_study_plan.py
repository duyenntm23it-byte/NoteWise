from datetime import UTC, date, datetime
from uuid import uuid4

from app.models.course import Course
from app.schemas.study import StudyTopic, TopicAttempt
from app.services.study import build_study_plan


def test_same_exam_plan_prioritizes_each_learners_weak_sections() -> None:
    now = datetime(2026, 11, 28, 12, tzinfo=UTC)
    course = Course(name="Databases", exam_date=date(2026, 11, 29), daily_minutes=10)
    document_id = uuid4()

    def learner_topics(scores: tuple[int, int]) -> list[StudyTopic]:
        return [
            StudyTopic(
                document_id=document_id,
                document_title="SQL.pdf",
                label=f"Page {index}",
                page_number=index,
                history=[TopicAttempt(completed_at=now, correct=score, total=3, focused=False)],
            )
            for index, score in enumerate(scores, 1)
        ]

    first = build_study_plan(course, learner_topics((0, 3)), now, 420)
    second = build_study_plan(course, learner_topics((3, 1)), now, 420)
    assert first.days[0].tasks[0].topic.page_number == 1
    assert second.days[0].tasks[0].topic.page_number == 2
    assert all(day.date <= course.exam_date for day in first.days)
    assert all(sum(task.minutes for task in day.tasks) <= 10 for day in second.days)

    next_day = datetime(2026, 11, 29, 12, tzinfo=UTC)
    rescheduled = build_study_plan(course, learner_topics((0, 3)), next_day, 420)
    assert rescheduled.days[0].date == course.exam_date
    assert rescheduled.days[0].tasks[0].topic.page_number == 1
