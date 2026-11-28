from datetime import UTC, datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.auth import get_current_user
from app.core.db import get_db_session
from app.models.course import Course
from app.models.document import Document
from app.models.user import User
from app.schemas.study import CourseList, CourseRead, CourseWrite, StudyMaterial, StudyPlan
from app.services.study import build_study_plan, get_owned_course, get_study_topics

router = APIRouter(prefix="/courses", tags=["courses"])
CurrentUser = Annotated[User, Depends(get_current_user)]
Session = Annotated[AsyncSession, Depends(get_db_session)]


@router.get("/", response_model=CourseList)
async def list_courses(current_user: CurrentUser, session: Session) -> CourseList:
    courses = await session.scalars(
        select(Course).where(Course.user_id == current_user.id).order_by(Course.name, Course.id)
    )
    materials = await session.scalars(
        select(Document)
        .where(Document.user_id == current_user.id)
        .order_by(Document.title, Document.id)
    )
    return CourseList(
        courses=[CourseRead.model_validate(course) for course in courses],
        materials=[StudyMaterial.model_validate(material) for material in materials],
    )


@router.post("/", response_model=CourseRead, status_code=201)
async def create_course(
    payload: CourseWrite, current_user: CurrentUser, session: Session
) -> CourseRead:
    async with session.begin():
        course = Course(user_id=current_user.id, **payload.model_dump())
        session.add(course)
        await session.flush()
        return CourseRead.model_validate(course)


@router.put("/{course_id}", response_model=CourseRead)
async def update_course(
    course_id: UUID, payload: CourseWrite, current_user: CurrentUser, session: Session
) -> CourseRead:
    async with session.begin():
        course = await get_owned_course(session, current_user.id, course_id, lock=True)
        if course is None:
            raise HTTPException(status_code=404, detail="Course not found.")
        course.name = payload.name
        course.exam_date = payload.exam_date
        course.daily_minutes = payload.daily_minutes
        return CourseRead.model_validate(course)


@router.put("/{course_id}/materials/{document_id}", response_model=StudyMaterial)
async def assign_material(
    course_id: UUID, document_id: UUID, current_user: CurrentUser, session: Session
) -> StudyMaterial:
    async with session.begin():
        course = await get_owned_course(session, current_user.id, course_id, lock=True)
        if course is None:
            raise HTTPException(status_code=404, detail="Course not found.")
        material = await session.scalar(
            select(Document)
            .where(Document.id == document_id, Document.user_id == current_user.id)
            .with_for_update()
        )
        if material is None:
            raise HTTPException(status_code=404, detail="Material not found.")
        material.course_id = course.id
        return StudyMaterial.model_validate(material)


@router.delete("/{course_id}/materials/{document_id}", status_code=204)
async def unassign_material(
    course_id: UUID, document_id: UUID, current_user: CurrentUser, session: Session
) -> None:
    async with session.begin():
        material = await session.scalar(
            select(Document)
            .where(
                Document.id == document_id,
                Document.user_id == current_user.id,
                Document.course_id == course_id,
            )
            .with_for_update()
        )
        if material is None:
            raise HTTPException(status_code=404, detail="Material not found in this course.")
        material.course_id = None


@router.get("/{course_id}/plan", response_model=StudyPlan)
async def read_plan(
    course_id: UUID,
    current_user: CurrentUser,
    session: Session,
    utc_offset_minutes: Annotated[int, Query(ge=-720, le=840)] = 0,
) -> StudyPlan:
    course = await get_owned_course(session, current_user.id, course_id)
    if course is None:
        raise HTTPException(status_code=404, detail="Course not found.")
    topics = await get_study_topics(session, current_user.id, course.id)
    return build_study_plan(course, topics, datetime.now(UTC), utc_offset_minutes)
