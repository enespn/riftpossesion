-- Phase 2b: guest players, one daily run per player per day, finished 2-player matches.

CREATE TABLE players (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nickname     varchar(16) NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz
);

CREATE TABLE daily_runs (
  id            bigserial PRIMARY KEY,
  player_id     uuid NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  date          date NOT NULL,
  status        text NOT NULL CHECK (status IN ('in_progress', 'finished')),
  score         integer NOT NULL DEFAULT 0,
  time_seconds  integer,
  hexes_claimed integer,
  moves         jsonb,
  started_at    timestamptz NOT NULL DEFAULT now(),
  finished_at   timestamptz,
  UNIQUE (player_id, date)
);

CREATE INDEX daily_runs_leaderboard_idx ON daily_runs (date, status, score DESC, time_seconds ASC);

CREATE TABLE matches (
  id           bigserial PRIMARY KEY,
  mode         text NOT NULL,
  room_code    text,
  settings     jsonb,
  p1_player_id uuid REFERENCES players (id) ON DELETE SET NULL,
  p2_player_id uuid REFERENCES players (id) ON DELETE SET NULL,
  winner       smallint,
  p1_score     integer,
  p2_score     integer,
  moves        jsonb,
  started_at   timestamptz,
  ended_at     timestamptz NOT NULL DEFAULT now()
);
