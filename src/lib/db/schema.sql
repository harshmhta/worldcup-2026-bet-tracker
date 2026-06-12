-- World Cup 2026 Bet Tracker — SQLite schema.
-- Odds are stored as DECIMAL (REAL) everywhere. Money is stored in USD as REAL.

PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

-- ── Bets ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS bets (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  title          TEXT    NOT NULL,
  placed_at      TEXT    NOT NULL,            -- ISO timestamp
  stake          REAL    NOT NULL,            -- USD
  odds           REAL    NOT NULL,            -- combined decimal odds
  boosted        INTEGER NOT NULL DEFAULT 0,  -- 0/1
  original_odds  REAL,                        -- pre-boost decimal odds
  status         TEXT    NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending','won','lost','void','cashed_out')),
  returned       REAL,                        -- total returned once settled
  screenshot_path TEXT,
  notes          TEXT
);

CREATE TABLE IF NOT EXISTS bet_legs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  bet_id      INTEGER NOT NULL REFERENCES bets(id) ON DELETE CASCADE,
  event_id    TEXT,                           -- linked fixture, if any
  match_label TEXT    NOT NULL,
  market      TEXT    NOT NULL,
  selection   TEXT    NOT NULL,
  odds        REAL    NOT NULL,               -- decimal odds for this leg
  status      TEXT    NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending','won','lost','void','cashed_out'))
);

CREATE INDEX IF NOT EXISTS idx_bet_legs_bet ON bet_legs(bet_id);
CREATE INDEX IF NOT EXISTS idx_bet_legs_event ON bet_legs(event_id);

-- ── Bankroll ledger ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS bankroll_entries (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  occurred_at TEXT    NOT NULL,
  amount      REAL    NOT NULL,               -- +credit / -debit
  kind        TEXT    NOT NULL
                CHECK (kind IN ('deposit','stake','payout','adjustment')),
  bet_id      INTEGER REFERENCES bets(id) ON DELETE SET NULL,
  memo        TEXT
);

CREATE INDEX IF NOT EXISTS idx_bankroll_bet ON bankroll_entries(bet_id);

-- ── Fixtures (from BetsAPI + seeded reference data) ───────────────────────
CREATE TABLE IF NOT EXISTS fixtures (
  id          TEXT PRIMARY KEY,               -- BetsAPI event id or seed id
  starts_at   TEXT NOT NULL,
  home        TEXT NOT NULL,
  away        TEXT NOT NULL,
  home_iso2   TEXT,
  away_iso2   TEXT,
  "group"     TEXT,
  venue       TEXT,
  stage       TEXT NOT NULL DEFAULT 'Group Stage',
  status      TEXT NOT NULL DEFAULT 'scheduled'
                CHECK (status IN ('scheduled','live','ended')),
  home_score  INTEGER,
  away_score  INTEGER,
  updated_at  TEXT
);

CREATE INDEX IF NOT EXISTS idx_fixtures_starts ON fixtures(starts_at);

-- ── Odds quotes (one row per outcome, refreshed from BetsAPI) ─────────────
CREATE TABLE IF NOT EXISTS odds_quotes (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id     TEXT NOT NULL REFERENCES fixtures(id) ON DELETE CASCADE,
  market       TEXT NOT NULL,
  selection    TEXT NOT NULL,
  decimal_odds REAL NOT NULL,
  captured_at  TEXT NOT NULL,
  UNIQUE(event_id, market, selection)
);

CREATE INDEX IF NOT EXISTS idx_odds_event ON odds_quotes(event_id);

-- ── App settings (single-row key/value) ───────────────────────────────────
CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- ── Saved recommendations (audit trail of what Claude suggested) ──────────
CREATE TABLE IF NOT EXISTS recommendations (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at   TEXT NOT NULL,
  kind         TEXT NOT NULL CHECK (kind IN ('value_pick','post_mortem')),
  payload_json TEXT NOT NULL                  -- full Recommendation[] as JSON
);
