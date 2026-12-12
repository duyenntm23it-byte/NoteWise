"""Store private AI chat conversations for signed-in users."""

import sqlalchemy as sa

from alembic import op

revision = "0010_chat_history"
down_revision = "0009_quiz_courses"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "chat_conversations",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False,
        ),
        sa.Column("title", sa.String(100), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("course_id", sa.Uuid(), sa.ForeignKey("courses.id", ondelete="SET NULL")),
        sa.Column("document_ids", sa.JSON(), nullable=False),
        sa.Column("use_general_knowledge", sa.Boolean(), nullable=False),
    )
    op.create_index(
        "ix_chat_conversations_user_updated", "chat_conversations", ["user_id", "updated_at"],
    )
    op.create_table(
        "chat_exchanges",
        sa.Column(
            "conversation_id", sa.Uuid(),
            sa.ForeignKey("chat_conversations.id", ondelete="CASCADE"), primary_key=True,
        ),
        sa.Column("position", sa.Integer(), primary_key=True),
        sa.Column("question", sa.Text(), nullable=False),
        sa.Column("response", sa.JSON(), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("chat_exchanges")
    op.drop_index("ix_chat_conversations_user_updated", table_name="chat_conversations")
    op.drop_table("chat_conversations")
