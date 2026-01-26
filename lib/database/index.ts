/**
 * Database module exports
 * Provides SQLite client, schema, and React context
 */

export { getDatabase } from './client';
export { DatabaseProvider, useDatabase } from './DatabaseProvider';
export { SCHEMA_VERSION, CREATE_TABLES, DROP_ALL_TABLES, INITIAL_METADATA } from './schema';

export type { DailySummary, WorkoutSummary } from '@/types/health';
