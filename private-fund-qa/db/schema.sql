-- Saved progress for /simu/. Safe to repeat: `server.py --migrate` runs the whole file every time, as the admin role.
-- user_id is lecture.app_user.id (Lecture Magique's profiles). No foreign key: this app may only read that table.
CREATE SCHEMA IF NOT EXISTS simu;

CREATE TABLE IF NOT EXISTS simu.progress (
  user_id    bigint NOT NULL,
  item       text   NOT NULL,            -- "k/1-1" mastery, "a/1-1.1" quiz answers, "s/1-1" last opened, "h/..." finished test, "run", "reset"
  data       jsonb  NOT NULL,
  t          bigint NOT NULL,            -- when it was changed on the device, ms since 1970: the newest change wins
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, item)
);

-- The site signs in to Postgres as MathCompetition's role, which already may read the five profile columns it needs.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'mathlab_app') THEN
    GRANT USAGE ON SCHEMA simu TO mathlab_app;
    GRANT SELECT, INSERT, UPDATE, DELETE ON simu.progress TO mathlab_app;
  END IF;
END $$;
