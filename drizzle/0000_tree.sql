CREATE TABLE gifts (
  id TEXT PRIMARY KEY NOT NULL,
  at TEXT NOT NULL,
  seat INTEGER NOT NULL UNIQUE CHECK (seat BETWEEN 0 AND 119),
  name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 28),
  shape TEXT NOT NULL,
  tint TEXT NOT NULL,
  message TEXT NOT NULL CHECK (length(message) <= 280),
  opened INTEGER NOT NULL DEFAULT 0 CHECK (opened IN (0, 1)),
  receipt TEXT NOT NULL UNIQUE,
  sender_bucket TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  look TEXT,
  music TEXT
);
