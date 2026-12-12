import logging
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.auth import get_current_user
from app.core.db import get_db_session
from app.models.chat import ChatConversation, ChatExchange
from app.models.user import User
from app.schemas.rag import (
    CitationRead,
    ConversationDetail,
    ConversationSummary,
    RagAnswer,
    RagQuery,
    SavedExchange,
)
from app.services.chat import find_conversation, save_exchange
from app.services.embeddings import (
    EmbeddingDimensionError,
    EmbeddingProviderError,
    EmbeddingService,
    EmbeddingServiceUnavailable,
    get_embedding_service,
)
from app.services.rag import (
    AnswerProviderError,
    AnswerService,
    AnswerServiceUnavailable,
    answer_question,
    get_answer_service,
)

router = APIRouter(prefix="/rag", tags=["RAG"])
logger = logging.getLogger(__name__)


def require_account(session: AsyncSession) -> None:
    if session.info.get("guest"):
        raise HTTPException(status_code=403, detail="Đăng nhập để xem lịch sử trò chuyện.")


@router.get("/conversations", response_model=list[ConversationSummary])
async def list_conversations(
    current_user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_db_session)],
) -> list[ConversationSummary]:
    require_account(session)
    rows = await session.scalars(
        select(ChatConversation).where(ChatConversation.user_id == current_user.id)
        .order_by(ChatConversation.updated_at.desc(), ChatConversation.id.desc())
    )
    return [ConversationSummary.model_validate(row) for row in rows]


@router.get("/conversations/{conversation_id}", response_model=ConversationDetail)
async def read_conversation(
    conversation_id: UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_db_session)],
) -> ConversationDetail:
    require_account(session)
    async with session.begin():
        try:
            conversation = await find_conversation(session, current_user.id, conversation_id)
        except LookupError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
        rows = await session.scalars(
            select(ChatExchange).where(ChatExchange.conversation_id == conversation.id)
            .order_by(ChatExchange.position)
        )
        return ConversationDetail(
            **ConversationSummary.model_validate(conversation).model_dump(),
            course_id=conversation.course_id,
            document_ids=[UUID(document_id) for document_id in conversation.document_ids],
            use_general_knowledge=conversation.use_general_knowledge,
            exchanges=[SavedExchange.model_validate(row, from_attributes=True) for row in rows],
        )


@router.post("/query", response_model=RagAnswer)
async def query_documents(
    payload: RagQuery,
    current_user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_db_session)],
    embedding_service: Annotated[EmbeddingService, Depends(get_embedding_service)],
    answer_service: Annotated[AnswerService, Depends(get_answer_service)],
) -> RagAnswer:
    user_id = current_user.id
    save_history = payload.save_conversation or payload.conversation_id is not None
    if save_history:
        require_account(session)
    try:
        if payload.conversation_id is not None:
            await find_conversation(session, user_id, payload.conversation_id)
        answer, citations, general_knowledge = await answer_question(
            session,
            user_id=user_id,
            question=payload.question,
            document_ids=payload.document_ids,
            course_id=payload.course_id,
            history=payload.history,
            use_general_knowledge=payload.use_general_knowledge,
            embedding_service=embedding_service,
            answer_service=answer_service,
        )
    except LookupError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc
    except EmbeddingServiceUnavailable as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except (EmbeddingProviderError, EmbeddingDimensionError) as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc
    except AnswerServiceUnavailable as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except AnswerProviderError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc

    result = RagAnswer(
        answer=answer,
        general_knowledge=general_knowledge,
        citations=[CitationRead.model_validate(citation) for citation in citations],
    )
    if save_history:
        try:
            # Close the retrieval transaction before the short write transaction.
            await session.commit()
            async with session.begin():
                result.conversation = await save_exchange(session, user_id, payload, result)
        except LookupError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
        except SQLAlchemyError as exc:
            logger.warning("Unable to save chat exchange (%s)", type(exc).__name__)
            result.conversation = None
            result.history_save_failed = True
    return result
