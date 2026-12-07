-- Zinda Wazan database (Cloudflare D1). Safe to run again: nothing is dropped.
CREATE TABLE IF NOT EXISTS farmers (
  id TEXT PRIMARY KEY,
  farm TEXT NOT NULL,
  owner TEXT NOT NULL,
  mobile TEXT NOT NULL,
  city TEXT NOT NULL,
  lang TEXT NOT NULL DEFAULT 'en',
  contact_ok INTEGER NOT NULL DEFAULT 0,   -- 1 = agreed to be contacted with tips and offers
  calcs INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  last_calc_at INTEGER,
  mobile_n TEXT NOT NULL DEFAULT ''        -- mobile number as 11 digits, 03XXXXXXXXX: one farm per number
);
CREATE INDEX IF NOT EXISTS farmers_created ON farmers (created_at);
CREATE INDEX IF NOT EXISTS farmers_mobile ON farmers (mobile_n);

-- A phone that registered again with the same mobile number: its new id points to the one real farm.
CREATE TABLE IF NOT EXISTS aliases (alias_id TEXT PRIMARY KEY, farmer_id TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS calcs (
  id TEXT PRIMARY KEY,
  farmer_id TEXT,
  guest INTEGER NOT NULL DEFAULT 0,
  animal TEXT NOT NULL,
  breed TEXT NOT NULL,
  girth REAL NOT NULL,
  length REAL NOT NULL,
  density INTEGER NOT NULL,
  weight REAL NOT NULL,
  tag TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT '',
  client_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS calcs_created ON calcs (created_at);
CREATE INDEX IF NOT EXISTS calcs_farmer ON calcs (farmer_id, created_at);

-- Portal password (hashed) lives here.
CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, exp INTEGER NOT NULL);
-- Counters for rate limits; old rows are removed at each portal sign-in.
CREATE TABLE IF NOT EXISTS rate (k TEXT PRIMARY KEY, n INTEGER NOT NULL, exp INTEGER NOT NULL);
