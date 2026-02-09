import * as SQLite from 'expo-sqlite';
import { CREATE_TABLES, DROP_ALL_TABLES, INITIAL_METADATA, SCHEMA_VERSION } from './schema';
import type { DailySummary, WorkoutSummary } from '@/types/health';
import { Platform } from 'react-native';

class DatabaseClient {
  private db: SQLite.SQLiteDatabase | null = null;
  private isInitialized = false;

  async initialize(): Promise<void> {
    if (this.isInitialized) {
      return;
    }

    // 🟡 Web: skip SQLite entirely
    if (Platform.OS === 'web') {
      console.log('SQLite disabled on web');
      this.isInitialized = true;
      return;
    }

    try {
      const SQLite = await import('expo-sqlite');

      this.db = await SQLite.openDatabaseAsync('valencia-health.db');

      await this.db.execAsync(CREATE_TABLES);

      const versionRow = await this.db.getFirstAsync<{ value: string }>(
        'SELECT value FROM metadata WHERE key = ?',
        ['schema_version']
      );

      if (!versionRow) {
        for (const meta of INITIAL_METADATA) {
          await this.db.runAsync(
            'INSERT OR REPLACE INTO metadata (key, value, updated_at) VALUES (?, ?, ?)',
            [meta.key, meta.value, new Date().toISOString()]
          );
        }
      } else if (parseInt(versionRow.value) < SCHEMA_VERSION) {
        console.log('Schema migration needed');
        await this.db.runAsync(
          'UPDATE metadata SET value = ?, updated_at = ? WHERE key = ?',
          [SCHEMA_VERSION.toString(), new Date().toISOString(), 'schema_version']
        );
      }

      this.isInitialized = true;
      console.log('Database initialized successfully');
    } catch (error) {
      console.error('Failed to initialize database:', error);
      throw error;
    }
  }

  getDb(): SQLite.SQLiteDatabase {
    if (!this.db) {
      throw new Error('Database not initialized. Call initialize() first.');
    }
    return this.db;
  }

  async reset(): Promise<void> {
    const db = this.getDb();
    await db.execAsync(DROP_ALL_TABLES);
    await db.execAsync(CREATE_TABLES);

    for (const meta of INITIAL_METADATA) {
      await db.runAsync(
        'INSERT OR REPLACE INTO metadata (key, value, updated_at) VALUES (?, ?, ?)',
        [meta.key, meta.value, new Date().toISOString()]
      );
    }

    console.log('Database reset complete');
  }

  async close(): Promise<void> {
    if (this.db) {
      await this.db.closeAsync();
      this.db = null;
      this.isInitialized = false;
    }
  }

  async upsertDailySummary(summary: DailySummary): Promise<void> {
    const db = this.getDb();

    const now = new Date().toISOString();
    const id = `${summary.userId}_${summary.date}`;

    await db.runAsync(
      `INSERT OR REPLACE INTO daily_summaries (
        id, date, user_id, duel_id,
        steps, active_calories_kcal,
        total_workout_minutes, intensity_minutes,
        total_sleep_minutes, sleep_consistency_score,
        resting_hr, hrv, vo2_max,
        move_score, train_score, recover_score, vitals_bonus, total_score,
        timezone, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        summary.date,
        summary.userId,
        summary.duelId || null,
        summary.steps,
        summary.activeCaloriesKcal,
        summary.totalWorkoutMinutes,
        summary.intensityMinutes,
        summary.totalSleepMinutes,
        summary.sleepConsistencyScore,
        summary.restingHR,
        summary.hrv,
        summary.vo2Max,
        summary.scores.moveScore,
        summary.scores.trainScore,
        summary.scores.recoverScore,
        summary.scores.vitalsBonus,
        summary.scores.totalScore,
        summary.timezone,
        now,
        now,
      ]
    );

    await this.addToSyncQueue('daily_summaries', id, 'insert', summary);
  }

  async getDailySummary(userId: string, date: string): Promise<DailySummary | null> {
    const db = this.getDb();

    const row = await db.getFirstAsync<any>(
      'SELECT * FROM daily_summaries WHERE user_id = ? AND date = ?',
      [userId, date]
    );

    if (!row) {
      return null;
    }

    return this.rowToDailySummary(row);
  }

  async getDailySummariesRange(
    userId: string,
    startDate: string,
    endDate: string
  ): Promise<DailySummary[]> {
    const db = this.getDb();

    const rows = await db.getAllAsync<any>(
      'SELECT * FROM daily_summaries WHERE user_id = ? AND date >= ? AND date <= ? ORDER BY date DESC',
      [userId, startDate, endDate]
    );

    return rows.map((row) => this.rowToDailySummary(row));
  }

  async getUnsyncedDailySummaries(): Promise<DailySummary[]> {
    const db = this.getDb();

    const rows = await db.getAllAsync<any>(
      'SELECT * FROM daily_summaries WHERE synced_at IS NULL ORDER BY date DESC'
    );

    return rows.map((row) => this.rowToDailySummary(row));
  }

  async markDailySummarySynced(userId: string, date: string): Promise<void> {
    const db = this.getDb();
    const id = `${userId}_${date}`;

    await db.runAsync(
      'UPDATE daily_summaries SET synced_at = ? WHERE id = ?',
      [new Date().toISOString(), id]
    );

    await this.removeFromSyncQueue('daily_summaries', id);
  }

  async insertWorkout(
    workout: WorkoutSummary,
    userId: string,
    date: string
  ): Promise<void> {
    const db = this.getDb();

    const startTime = workout.startTime || workout.startDate;
    const endTime = workout.endTime || workout.endDate;

    const startTimeStr =
      startTime instanceof Date ? startTime.toISOString() : startTime || date;
    const endTimeStr =
      endTime instanceof Date ? endTime.toISOString() : endTime || date;

    const id = `${userId}_${date}_${startTimeStr}`;
    const dailySummaryId = `${userId}_${date}`;

    await db.runAsync(
      `INSERT OR REPLACE INTO workouts (
        id, daily_summary_id, user_id, date,
        type, start_date, end_date, duration_minutes,
        calories_kcal, distance_meters, average_heart_rate,
        source, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        dailySummaryId,
        userId,
        date,
        workout.type,
        startTimeStr,
        endTimeStr,
        workout.durationMinutes,
        workout.activeCalories || workout.caloriesKcal || null,
        workout.distance || null,
        workout.averageHeartRate || null,
        'healthbridge',
        new Date().toISOString(),
      ]
    );

  }

  async getWorkouts(userId: string, date: string): Promise<WorkoutSummary[]> {
    const db = this.getDb();

    const rows = await db.getAllAsync<any>(
      'SELECT * FROM workouts WHERE user_id = ? AND date = ? ORDER BY start_date ASC',
      [userId, date]
    );

    return rows.map((row) => ({
      type: row.type,
      startDate: new Date(row.start_date),
      endDate: new Date(row.end_date),
      durationMinutes: row.duration_minutes,
      caloriesKcal: row.calories_kcal,
      distance: row.distance_meters,
      averageHeartRate: row.average_heart_rate,
    }));
  }

  private async addToSyncQueue(
    tableName: string,
    recordId: string,
    operation: 'insert' | 'update' | 'delete',
    data: any
  ): Promise<void> {
    const db = this.getDb();

    const id = `${tableName}_${recordId}_${operation}`;

    await db.runAsync(
      `INSERT OR REPLACE INTO sync_queue (
        id, table_name, record_id, operation, data, retry_count, created_at
      ) VALUES (?, ?, ?, ?, ?, 0, ?)`,
      [id, tableName, recordId, operation, JSON.stringify(data), new Date().toISOString()]
    );
  }

  async getSyncQueue(limit = 50): Promise<
    Array<{
      id: string;
      tableName: string;
      recordId: string;
      operation: string;
      data: any;
      retryCount: number;
    }>
  > {
    const db = this.getDb();

    const rows = await db.getAllAsync<any>(
      'SELECT * FROM sync_queue ORDER BY created_at ASC LIMIT ?',
      [limit]
    );

    return rows.map((row) => ({
      id: row.id,
      tableName: row.table_name,
      recordId: row.record_id,
      operation: row.operation,
      data: JSON.parse(row.data),
      retryCount: row.retry_count,
    }));
  }

  private async removeFromSyncQueue(tableName: string, recordId: string): Promise<void> {
    const db = this.getDb();

    await db.runAsync(
      'DELETE FROM sync_queue WHERE table_name = ? AND record_id = ?',
      [tableName, recordId]
    );
  }

  async markSyncItemFailed(id: string, error: string): Promise<void> {
    const db = this.getDb();

    await db.runAsync(
      'UPDATE sync_queue SET retry_count = retry_count + 1, last_error = ? WHERE id = ?',
      [error, id]
    );
  }

  async clearSyncQueue(): Promise<void> {
    const db = this.getDb();
    await db.runAsync('DELETE FROM sync_queue');
  }

  async getMetadata(key: string): Promise<string | null> {
    const db = this.getDb();

    const row = await db.getFirstAsync<{ value: string }>(
      'SELECT value FROM metadata WHERE key = ?',
      [key]
    );

    return row?.value || null;
  }

  async setMetadata(key: string, value: string): Promise<void> {
    const db = this.getDb();

    await db.runAsync(
      'INSERT OR REPLACE INTO metadata (key, value, updated_at) VALUES (?, ?, ?)',
      [key, value, new Date().toISOString()]
    );
  }

  async cacheBaseline(userId: string, baseline: any, ttlHours = 24): Promise<void> {
    const db = this.getDb();

    const now = new Date();
    const expiresAt = new Date(now.getTime() + ttlHours * 60 * 60 * 1000);

    await db.runAsync(
      'INSERT OR REPLACE INTO baselines_cache (user_id, data, calculated_at, expires_at) VALUES (?, ?, ?, ?)',
      [userId, JSON.stringify(baseline), now.toISOString(), expiresAt.toISOString()]
    );
  }

  async getCachedBaseline(userId: string): Promise<any | null> {
    const db = this.getDb();

    const row = await db.getFirstAsync<any>(
      'SELECT * FROM baselines_cache WHERE user_id = ? AND expires_at > ?',
      [userId, new Date().toISOString()]
    );

    if (!row) {
      return null;
    }

    return JSON.parse(row.data);
  }

  private rowToDailySummary(row: any): DailySummary {
    return {
      date: row.date,
      userId: row.user_id,
      duelId: row.duel_id,
      steps: row.steps,
      activeCaloriesKcal: row.active_calories_kcal,
      totalWorkoutMinutes: row.total_workout_minutes,
      intensityMinutes: row.intensity_minutes,
      workouts: [],
      totalSleepMinutes: row.total_sleep_minutes,
      sleepConsistencyScore: row.sleep_consistency_score,
      restingHR: row.resting_hr,
      hrv: row.hrv,
      vo2Max: row.vo2_max,
      scores: {
        moveScore: row.move_score,
        trainScore: row.train_score,
        recoverScore: row.recover_score,
        vitalsBonus: row.vitals_bonus,
        totalScore: row.total_score,
      },
      timezone: row.timezone,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    };
  }
}

const databaseClient = new DatabaseClient();

export function getDatabase(): DatabaseClient {
  return databaseClient;
}

export default databaseClient;
