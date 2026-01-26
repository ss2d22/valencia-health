/**
 * SQLite Schema for Valencia Health
 *
 * Local cache for offline-first architecture
 * Data flows: HealthKit/Health Connect → SQLite → Supabase
 *
 * Tables:
 * - daily_summaries: Complete daily health data
 * - workouts: Detailed workout records
 * - sync_queue: Tracks items pending upload to Supabase
 * - metadata: App configuration and state
 */

export const SCHEMA_VERSION = 1;

/**
 * Creates all database tables
 * Run this on first launch or after schema updates
 */
export const CREATE_TABLES = `
  -- Daily health summaries (complete data for one day)
  CREATE TABLE IF NOT EXISTS daily_summaries (
    id TEXT PRIMARY KEY,
    date TEXT NOT NULL,
    user_id TEXT NOT NULL,
    duel_id TEXT,

    -- Move ring
    steps INTEGER NOT NULL DEFAULT 0,
    active_calories_kcal INTEGER NOT NULL DEFAULT 0,

    -- Train ring
    total_workout_minutes INTEGER NOT NULL DEFAULT 0,
    intensity_minutes INTEGER NOT NULL DEFAULT 0,

    -- Recover ring
    total_sleep_minutes INTEGER NOT NULL DEFAULT 0,
    sleep_consistency_score INTEGER NOT NULL DEFAULT 0,

    -- Vitals (optional)
    resting_hr INTEGER,
    hrv INTEGER,
    vo2_max INTEGER,

    -- Computed scores
    move_score INTEGER,
    train_score INTEGER,
    recover_score INTEGER,
    vitals_bonus INTEGER,
    total_score INTEGER,

    -- Metadata
    timezone TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    synced_at TEXT,

    UNIQUE(user_id, date)
  );

  -- Detailed workout records
  CREATE TABLE IF NOT EXISTS workouts (
    id TEXT PRIMARY KEY,
    daily_summary_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    date TEXT NOT NULL,

    -- Workout details
    type TEXT NOT NULL,
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    duration_minutes INTEGER NOT NULL,
    calories_kcal INTEGER,
    distance_meters REAL,
    average_heart_rate INTEGER,

    -- Metadata
    source TEXT,
    created_at TEXT NOT NULL,
    synced_at TEXT,

    FOREIGN KEY (daily_summary_id) REFERENCES daily_summaries(id) ON DELETE CASCADE
  );

  -- Sync queue (tracks items pending upload to Supabase)
  CREATE TABLE IF NOT EXISTS sync_queue (
    id TEXT PRIMARY KEY,
    table_name TEXT NOT NULL,
    record_id TEXT NOT NULL,
    operation TEXT NOT NULL CHECK(operation IN ('insert', 'update', 'delete')),
    data TEXT NOT NULL,
    retry_count INTEGER NOT NULL DEFAULT 0,
    last_error TEXT,
    created_at TEXT NOT NULL,

    UNIQUE(table_name, record_id, operation)
  );

  -- Metadata (app configuration and state)
  CREATE TABLE IF NOT EXISTS metadata (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  -- User baselines cache (for scoring without network)
  CREATE TABLE IF NOT EXISTS baselines_cache (
    user_id TEXT PRIMARY KEY,
    data TEXT NOT NULL,
    calculated_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
  );

  -- Indexes for common queries
  CREATE INDEX IF NOT EXISTS idx_daily_summaries_user_date
    ON daily_summaries(user_id, date DESC);

  CREATE INDEX IF NOT EXISTS idx_daily_summaries_synced
    ON daily_summaries(synced_at) WHERE synced_at IS NULL;

  CREATE INDEX IF NOT EXISTS idx_workouts_daily_summary
    ON workouts(daily_summary_id);

  CREATE INDEX IF NOT EXISTS idx_workouts_user_date
    ON workouts(user_id, date DESC);

  CREATE INDEX IF NOT EXISTS idx_sync_queue_created
    ON sync_queue(created_at ASC);
`;

/**
 * Clears all tables (for testing or reset)
 */
export const DROP_ALL_TABLES = `
  DROP TABLE IF EXISTS daily_summaries;
  DROP TABLE IF EXISTS workouts;
  DROP TABLE IF EXISTS sync_queue;
  DROP TABLE IF EXISTS metadata;
  DROP TABLE IF EXISTS baselines_cache;
`;

/**
 * Initial metadata values
 */
export const INITIAL_METADATA = [
  { key: 'schema_version', value: SCHEMA_VERSION.toString() },
  { key: 'last_sync', value: new Date(0).toISOString() },
  { key: 'last_baseline_update', value: new Date(0).toISOString() },
  { key: 'sync_enabled', value: 'true' },
];
