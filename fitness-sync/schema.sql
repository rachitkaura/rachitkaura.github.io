CREATE TABLE IF NOT EXISTS fitness_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  salt TEXT NOT NULL,
  ciphertext TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS auth_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ip TEXT NOT NULL,
  attempted_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_auth_attempts_ip_time ON auth_attempts(ip, attempted_at);
CREATE TABLE IF NOT EXISTS coach_records (
  kind TEXT PRIMARY KEY CHECK (kind IN ('summary', 'plan', 'keys')),
  body TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS food_photos (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  image TEXT NOT NULL,
  result TEXT,
  created_at TEXT NOT NULL,
  done_at TEXT
);
