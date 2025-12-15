-- SQL migration to create user_settings and settings_audit tables for SQLite
-- Run this with sqlite3 or include equivalent Django migration

CREATE TABLE IF NOT EXISTS users_usersettings (
  id integer PRIMARY KEY AUTOINCREMENT,
  user_id integer NOT NULL REFERENCES users_user(id) ON DELETE CASCADE,
  settings_json text NOT NULL DEFAULT (json('{}')),
  updated_at datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP)
);

CREATE TABLE IF NOT EXISTS users_settingsaudit (
  id integer PRIMARY KEY AUTOINCREMENT,
  user_id integer NOT NULL REFERENCES users_user(id) ON DELETE CASCADE,
  diff_json text NOT NULL,
  changed_by varchar(150) NOT NULL,
  changed_at datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP)
);

CREATE INDEX IF NOT EXISTS idx_usersettings_user ON users_usersettings(user_id);
CREATE INDEX IF NOT EXISTS idx_settingsaudit_user ON users_settingsaudit(user_id);
