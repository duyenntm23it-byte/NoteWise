"""Store verified quiz citations."""

import sqlalchemy as sa

from alembic import op

revision = "0008_quiz_citations"
down_revision = "0007_quiz_exams"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("quiz_questions", sa.Column("citations", sa.JSON(), nullable=True))


def downgrade() -> None:
    op.drop_column("quiz_questions", "citations")
