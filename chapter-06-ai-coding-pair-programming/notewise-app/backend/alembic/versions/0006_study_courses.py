"""Group documents into courses and allow three-question practice."""

import sqlalchemy as sa

from alembic import op

revision = "0006_study_courses"
down_revision = "0005_quizzes"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "courses",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False
        ),
        sa.Column("name", sa.String(length=100), nullable=False),
        sa.Column("exam_date", sa.Date(), nullable=True),
        sa.Column("daily_minutes", sa.Integer(), nullable=False),
        sa.CheckConstraint("daily_minutes BETWEEN 5 AND 240", name="ck_courses_daily_minutes"),
    )
    op.create_index("ix_courses_user_id", "courses", ["user_id"])
    op.add_column("documents", sa.Column("course_id", sa.Uuid(), nullable=True))
    op.create_foreign_key(
        "fk_documents_course_id", "documents", "courses", ["course_id"], ["id"],
        ondelete="SET NULL",
    )
    op.create_index("ix_documents_course_id", "documents", ["course_id"])
    op.drop_constraint("ck_quizzes_total_questions", "quizzes", type_="check")
    op.create_check_constraint(
        "ck_quizzes_total_questions", "quizzes", "total_questions IN (3, 5, 10)"
    )


def downgrade() -> None:
    op.drop_constraint("ck_quizzes_total_questions", "quizzes", type_="check")
    op.create_check_constraint(
        "ck_quizzes_total_questions", "quizzes", "total_questions IN (5, 10)"
    )
    op.drop_index("ix_documents_course_id", table_name="documents")
    op.drop_constraint("fk_documents_course_id", "documents", type_="foreignkey")
    op.drop_column("documents", "course_id")
    op.drop_index("ix_courses_user_id", table_name="courses")
    op.drop_table("courses")
