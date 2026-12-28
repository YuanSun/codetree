"""reading_chapter_day: reading time per child, chapter and day (for the parent's chapter pages)

Revision ID: 0006
Revises: 0005
"""
from alembic import op

revision = "0006"
down_revision = "0005"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Filled by PUT /api/progress alongside reading_day (per book). Time read before this table existed is only
    # counted per book and per day, not per chapter.
    op.execute("""
        CREATE TABLE IF NOT EXISTS lecture.reading_chapter_day (
          user_id    bigint NOT NULL REFERENCES lecture.app_user(id),
          chapter_id bigint NOT NULL REFERENCES lecture.chapter(id) ON DELETE CASCADE,
          day        date   NOT NULL,
          seconds    int    NOT NULL DEFAULT 0 CHECK (seconds >= 0),
          PRIMARY KEY (user_id, chapter_id, day)
        )""")


def downgrade() -> None:
    op.execute("DROP TABLE IF EXISTS lecture.reading_chapter_day")
