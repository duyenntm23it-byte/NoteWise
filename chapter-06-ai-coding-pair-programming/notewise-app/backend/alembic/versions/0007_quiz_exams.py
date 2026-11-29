"""Support longer quizzes and keep per-question sources."""

import sqlalchemy as sa

from alembic import op

revision = "0007_quiz_exams"
down_revision = "0006_study_courses"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.drop_constraint("ck_quizzes_total_questions", "quizzes", type_="check")
    op.create_check_constraint(
        "ck_quizzes_total_questions", "quizzes", "total_questions BETWEEN 1 AND 50"
    )
    op.add_column(
        "quizzes", sa.Column("kind", sa.String(16), server_default="legacy", nullable=False)
    )
    op.add_column("quiz_questions", sa.Column("source_document_id", sa.Uuid(), nullable=True))
    op.add_column(
        "quiz_questions", sa.Column("source_document_title", sa.String(255), nullable=True)
    )
    op.create_foreign_key(
        "fk_quiz_questions_source_document_id", "quiz_questions", "documents",
        ["source_document_id"], ["id"], ondelete="SET NULL",
    )


def downgrade() -> None:
    op.create_check_constraint(
        "ck_quizzes_legacy_count", "quizzes", "total_questions IN (3, 5, 10)"
    )
    op.drop_constraint("ck_quizzes_total_questions", "quizzes", type_="check")
    op.execute(
        "ALTER TABLE quizzes RENAME CONSTRAINT ck_quizzes_legacy_count "
        "TO ck_quizzes_total_questions"
    )
    op.drop_constraint(
        "fk_quiz_questions_source_document_id", "quiz_questions", type_="foreignkey"
    )
    op.drop_column("quiz_questions", "source_document_title")
    op.drop_column("quiz_questions", "source_document_id")
    op.drop_column("quizzes", "kind")
