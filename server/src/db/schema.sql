-- First version of the schema. The walking skeleton added the tasks table (M4), M1 adds revoked_tokens and M3 adds events; the other tables for M5-M8 are added in their own pull requests.

CREATE TABLE IF NOT EXISTS users (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  name            TEXT    NOT NULL,
  email           TEXT    NOT NULL UNIQUE,
  password_hash   TEXT    NOT NULL,
  role            TEXT    NOT NULL CHECK (role IN ('parent', 'specialist', 'child')),
  specialist_type TEXT
);

-- A child user and the parent who owns their data
CREATE TABLE IF NOT EXISTS children (
  user_id   INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  parent_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE
);

-- Specialists the parent has linked to a child (M2)
CREATE TABLE IF NOT EXISTS specialist_links (
  child_id      INTEGER NOT NULL REFERENCES children(user_id) ON DELETE CASCADE,
  specialist_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  linked_at     TEXT    NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (child_id, specialist_id)
);

-- Tasks a parent or linked specialist assigns to a child (M4)
CREATE TABLE IF NOT EXISTS tasks (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  child_id         INTEGER NOT NULL REFERENCES children(user_id) ON DELETE CASCADE,
  assigned_by      INTEGER NOT NULL REFERENCES users(id),
  title            TEXT    NOT NULL,
  description      TEXT,
  development_area TEXT    NOT NULL CHECK (development_area IN ('language', 'motor_skills', 'social_emotional', 'cognitive', 'self_care')),
  due_date         TEXT    NOT NULL,
  status           TEXT    NOT NULL DEFAULT 'not_done' CHECK (status IN ('not_done', 'done')),
  completed_at     TEXT,
  created_at       TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Tokens ended by logout; a row is only needed until the token would have expired anyway (M1)
CREATE TABLE IF NOT EXISTS revoked_tokens (
  jti        TEXT PRIMARY KEY,
  expires_at TEXT NOT NULL
);

-- Events on a child's weekly schedule (M3). Dates are 'YYYY-MM-DD' and times 'HH:MM', so text order is time order.
CREATE TABLE IF NOT EXISTS events (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  child_id   INTEGER NOT NULL REFERENCES children(user_id) ON DELETE CASCADE,
  created_by INTEGER NOT NULL REFERENCES users(id),
  title      TEXT    NOT NULL,
  event_date TEXT    NOT NULL,
  start_time TEXT    NOT NULL,
  end_time   TEXT    NOT NULL,
  created_at TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- The week view reads the events of one child between two dates.
CREATE INDEX IF NOT EXISTS events_child_date ON events (child_id, event_date);

-- Documents uploaded by a parent or linked specialist (M6).
CREATE TABLE IF NOT EXISTS documents (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  child_id      INTEGER NOT NULL REFERENCES children(user_id) ON DELETE CASCADE,
  original_name TEXT    NOT NULL,
  mime_type     TEXT    NOT NULL,
  size_bytes    INTEGER NOT NULL,
  stored_path   TEXT    NOT NULL,
  uploaded_by   INTEGER NOT NULL REFERENCES users(id),
  uploaded_at   TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS documents_child ON documents (child_id, uploaded_at DESC, id DESC);

-- Specialist observation entries about a child (M5).
CREATE TABLE IF NOT EXISTS entries (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  child_id   INTEGER NOT NULL REFERENCES children(user_id) ON DELETE CASCADE,
  author_id  INTEGER NOT NULL REFERENCES users(id),
  entry_date TEXT    NOT NULL,
  content    TEXT    NOT NULL,
  edited     INTEGER NOT NULL DEFAULT 0 CHECK (edited IN (0, 1)),
  edited_at  TEXT,
  created_at TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS entries_child_date ON entries (child_id, entry_date DESC, id DESC);

-- Stored role-based weekly AI summaries (M8).
CREATE TABLE IF NOT EXISTS ai_summaries (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  child_id          INTEGER NOT NULL REFERENCES children(user_id) ON DELETE CASCADE,
  week_start        TEXT    NOT NULL,
  reader_role       TEXT    NOT NULL CHECK (reader_role IN ('parent', 'specialist')),
  summary_text      TEXT    NOT NULL,
  source_record_ids TEXT    NOT NULL,
  created_at        TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS ai_summaries_lookup ON ai_summaries (child_id, week_start, reader_role, id DESC);

-- Reader feedback on an AI summary: helpful or incorrect (FR-M8-09).
CREATE TABLE IF NOT EXISTS summary_feedback (
  summary_id INTEGER NOT NULL REFERENCES ai_summaries(id) ON DELETE CASCADE,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  value      TEXT    NOT NULL CHECK (value IN ('helpful', 'incorrect')),
  updated_at TEXT    NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (summary_id, user_id)
);
