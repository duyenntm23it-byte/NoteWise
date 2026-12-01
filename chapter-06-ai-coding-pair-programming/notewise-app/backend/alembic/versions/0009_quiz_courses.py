"""Assign a course directly to a saved quiz."""

import sqlalchemy as sa

from alembic import op

revision = "0009_quiz_courses"
down_revision = "0008_quiz_citations"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("quizzes", sa.Column("course_id", sa.Uuid(), nullable=True))
    op.create_foreign_key(
        "fk_quizzes_course_id", "quizzes", "courses", ["course_id"], ["id"], ondelete="SET NULL"
    )
    op.create_index("ix_quizzes_course_id", "quizzes", ["course_id"])
    op.execute(
        "UPDATE quizzes SET course_id = documents.course_id FROM documents "
        "WHERE documents.id = quizzes.document_id AND documents.user_id = quizzes.user_id"
    )


def downgrade() -> None:
    op.drop_index("ix_quizzes_course_id", table_name="quizzes")
    op.drop_constraint("fk_quizzes_course_id", "quizzes", type_="foreignkey")
    op.drop_column("quizzes", "course_id")
