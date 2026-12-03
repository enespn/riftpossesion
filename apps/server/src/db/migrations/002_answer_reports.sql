-- Player feedback: "I think this answer is correct" reports, reviewed by hand against the game data.
-- `note` is plain text typed by a player (render with textContent only).

CREATE TABLE answer_reports (
  id                 bigserial PRIMARY KEY,
  player_id          uuid NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  criterion          varchar(40) NOT NULL,
  champion           varchar(40) NOT NULL, -- resolved champion name from the pack
  raw_input          varchar(40) NOT NULL, -- exactly what the player typed
  note               varchar(200),
  matched_at_report  boolean NOT NULL,     -- did matchesCriteria return true when the report was filed
  data_version       varchar(40) NOT NULL, -- Data Dragon version of the pack at that time
  created_at         timestamptz NOT NULL DEFAULT now(),
  UNIQUE (player_id, criterion, champion)
);

CREATE INDEX answer_reports_review_idx ON answer_reports (criterion, champion);
CREATE INDEX answer_reports_player_time_idx ON answer_reports (player_id, created_at);
