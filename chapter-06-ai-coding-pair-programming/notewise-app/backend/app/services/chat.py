from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.chat import ChatConversation, ChatExchange
from app.schemas.rag import ConversationSummary, RagAnswer, RagQuery


async def find_conversation(
    session: AsyncSession, user_id: UUID, conversation_id: UUID, *, lock: bool = False,
) -> ChatConversation:
    query = select(ChatConversation).where(
        ChatConversation.id == conversation_id, ChatConversation.user_id == user_id,
    )
    conversation = await session.scalar(query.with_for_update() if lock else query)
    if conversation is None:
        raise LookupError("Không tìm thấy cuộc trò chuyện.")
    return conversation


async def save_exchange(
    session: AsyncSession, user_id: UUID, query: RagQuery, answer: RagAnswer,
) -> ConversationSummary:
    if query.conversation_id is not None:
        conversation = await find_conversation(session, user_id, query.conversation_id, lock=True)
        last_position = await session.scalar(
            select(func.max(ChatExchange.position))
            .where(ChatExchange.conversation_id == conversation.id)
        )
    else:
        conversation = ChatConversation(
            user_id=user_id, title=" ".join(query.question.split())[:100],
        )
        session.add(conversation)
        last_position = None

    conversation.updated_at = datetime.now(UTC)
    conversation.course_id = query.course_id
    conversation.document_ids = [str(document_id) for document_id in query.document_ids or []]
    conversation.use_general_knowledge = query.use_general_knowledge
    await session.flush()
    session.add(ChatExchange(
        conversation_id=conversation.id,
        position=(last_position if last_position is not None else 0) + 1,
        question=query.question,
        response=answer.model_dump(mode="json"),
    ))
    return ConversationSummary.model_validate(conversation)
