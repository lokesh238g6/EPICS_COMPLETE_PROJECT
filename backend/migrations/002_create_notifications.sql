-- SQL to create notifications tables (SQLite example)
CREATE TABLE IF NOT EXISTS notifications_usernotification (
  id integer PRIMARY KEY AUTOINCREMENT,
  user_id integer NOT NULL REFERENCES users_user(id) ON DELETE CASCADE,
  type varchar(50) DEFAULT 'info',
  title varchar(255) NOT NULL,
  body text NOT NULL,
  data_json text DEFAULT (json('{}')),
  read boolean DEFAULT 0,
  created_at datetime DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS notifications_userpushsubscription (
  id integer PRIMARY KEY AUTOINCREMENT,
  user_id integer NOT NULL REFERENCES users_user(id) ON DELETE CASCADE,
  subscription_json text NOT NULL,
  created_at datetime DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS notifications_usernotificationpref (
  id integer PRIMARY KEY AUTOINCREMENT,
  user_id integer NOT NULL REFERENCES users_user(id) ON DELETE CASCADE,
  push_enabled boolean DEFAULT 1,
  email_enabled boolean DEFAULT 0,
  email_freq varchar(20) DEFAULT 'weekly',
  last_sent_at datetime
);

CREATE INDEX IF NOT EXISTS idx_usernotification_user ON notifications_usernotification(user_id);
CREATE INDEX IF NOT EXISTS idx_pushsubscription_user ON notifications_userpushsubscription(user_id);
