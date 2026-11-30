CREATE TABLE waitlist (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  platform TEXT NOT NULL CHECK (platform IN ('ios','android')),
  source TEXT,
  utm_source TEXT,
  utm_medium TEXT,
  utm_campaign TEXT,
  referral_code TEXT NOT NULL UNIQUE,
  referred_by TEXT,
  wtp TEXT CHECK (wtp IS NULL OR wtp IN ('no','5','10','15+')),
  founding_reserved INTEGER NOT NULL DEFAULT 0,
  confirm_token TEXT NOT NULL,
  confirmed_at TEXT,
  unsub_token TEXT NOT NULL,
  created_at TEXT NOT NULL,
  ip_hash TEXT
);
CREATE INDEX idx_waitlist_confirm ON waitlist(confirm_token);
CREATE INDEX idx_waitlist_unsub ON waitlist(unsub_token);

CREATE TABLE contact_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL,
  ip_hash TEXT
);

CREATE TABLE rate_limits (
  key TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  count INTEGER NOT NULL
);
