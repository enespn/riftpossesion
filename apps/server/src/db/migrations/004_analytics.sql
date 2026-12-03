-- Anonymous site analytics: one row per browser tab session. No IP, no user agent, no personal data.
CREATE TABLE IF NOT EXISTS site_sessions (
  session_id   uuid PRIMARY KEY,
  visitor_id   uuid NOT NULL,
  started_at   timestamptz NOT NULL,
  last_seen_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS site_sessions_started_at_idx ON site_sessions (started_at);
