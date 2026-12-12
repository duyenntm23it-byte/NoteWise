from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.auth import get_current_user
from app.core.db import get_db_session
from app.models.user import User
from app.schemas.quiz import (
    ImportPreview,
    ImportQuizRequest,
    ImportSource,
    QuizAttemptRead,
    QuizCourseWrite,
    QuizGenerateRequest,
    QuizRead,
    QuizSubmitRequest,
    QuizSummary,
)
from app.services.quiz_import import preview_import, save_import
from app.services.quizzes import (
    InvalidQuizOutput,
    QuizDocumentEmpty,
    QuizDocumentNotReady,
    QuizGenerator,
    QuizQuestionNotInQuiz,
    assign_quiz_course,
    delete_user_quiz,
    generate_document_quiz,
    get_latest_quiz_attempt,
    get_quiz_generator,
    get_user_quiz,
    list_user_quizzes,
    submit_quiz_answers,
)
from app.services.rag import AnswerProviderError, AnswerServiceUnavailable

router = APIRouter(prefix="/quizzes", tags=["quizzes"])


@router.post(
    "/generate",
    response_model=QuizRead,
    status_code=status.HTTP_201_CREATED,
)
async def generate_quiz(
    payload: QuizGenerateRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_db_session)],
    generator: Annotated[QuizGenerator, Depends(get_quiz_generator)],
) -> QuizRead:
    try:
        return await generate_document_quiz(
            session,
            user_id=current_user.id,
            document_id=payload.document_id,
            document_ids=payload.document_ids,
            num_questions=payload.num_questions,
            generator=generator,
            focus=payload.focus,
            course_id=payload.course_id,
            inherit_course="course_id" not in payload.model_fields_set,
        )
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except QuizDocumentNotReady as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    except QuizDocumentEmpty as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc
    except AnswerServiceUnavailable as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except (AnswerProviderError, InvalidQuizOutput) as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc


@router.post("/import/preview", response_model=ImportPreview)
async def preview_imported_quiz(
    payload: ImportSource,
    current_user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_db_session)],
) -> ImportPreview:
    try:
        return await preview_import(session, current_user.id, payload.document_id)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except (QuizDocumentEmpty, QuizDocumentNotReady) as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.post("/import", response_model=QuizRead, status_code=201)
async def save_imported_quiz(
    payload: ImportQuizRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_db_session)],
) -> QuizRead:
    try:
        return await save_import(session, current_user.id, payload)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except (QuizDocumentEmpty, QuizDocumentNotReady) as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.get("/", response_model=list[QuizSummary])
async def list_quizzes(
    current_user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_db_session)],
) -> list[QuizSummary]:
    return await list_user_quizzes(session, current_user.id)


@router.get("/{quiz_id}", response_model=QuizRead)
async def read_quiz(
    quiz_id: UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_db_session)],
) -> QuizRead:
    quiz = await get_user_quiz(session, user_id=current_user.id, quiz_id=quiz_id)
    if quiz is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Quiz not found.")
    return quiz


@router.delete("/{quiz_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_quiz(
    quiz_id: UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_db_session)],
) -> Response:
    if not await delete_user_quiz(session, user_id=current_user.id, quiz_id=quiz_id):
        raise HTTPException(status_code=404, detail="Không tìm thấy bộ đề.")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.put("/{quiz_id}/course", status_code=204)
async def set_quiz_course(
    quiz_id: UUID,
    payload: QuizCourseWrite,
    current_user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_db_session)],
) -> Response:
    try:
        await assign_quiz_course(
            session, user_id=current_user.id, quiz_id=quiz_id, course_id=payload.course_id,
        )
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{quiz_id}/latest-attempt", response_model=QuizAttemptRead)
async def read_latest_attempt(
    quiz_id: UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_db_session)],
) -> QuizAttemptRead:
    attempt = await get_latest_quiz_attempt(session, user_id=current_user.id, quiz_id=quiz_id)
    if attempt is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy lượt làm đề đã lưu.")
    return attempt


@router.post("/{quiz_id}/submit", response_model=QuizAttemptRead)
async def submit_quiz(
    quiz_id: UUID,
    payload: QuizSubmitRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_db_session)],
) -> QuizAttemptRead:
    try:
        return await submit_quiz_answers(
            session,
            user_id=current_user.id,
            quiz_id=quiz_id,
            answers=payload.answers,
            submission_id=payload.submission_id,
        )
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except QuizQuestionNotInQuiz as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc
