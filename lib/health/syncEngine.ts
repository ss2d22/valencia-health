import {
  queryHealthData,
  queryHealthDataRange,
  HealthDataType,
  isHealthDataAvailable,
  requestHealthPermissions,
  getHealthPermissionStatus,
  HealthPermissionStatus,
} from '@/modules/health-bridge/src';
import { getDatabase } from '@/lib/database';
import { supabase } from '@/lib/supabase/client';
import {
  calculateDailyScores,
  calculateSleepConsistency,
  calculateVitalsBonus,
  DEFAULT_BASELINE,
} from '@/lib/scoring/algorithm';
import type { DailySummary, UserBaseline } from '@/types/health';

export interface SyncOptions {
  userId: string;
  duelId?: string;
  date?: Date;
  forceRefresh?: boolean;
}

export interface SyncResult {
  success: boolean;
  date: string;
  summary?: DailySummary;
  error?: string;
}

export async function syncHealthData(options: SyncOptions): Promise<SyncResult> {
  const { userId, duelId, date = new Date(), forceRefresh = false } = options;
  const dateString = date.toISOString().split('T')[0];

  try {
    const available = await isHealthDataAvailable();
    if (!available) {
      return {
        success: false,
        date: dateString,
        error: 'Health data not available on this device',
      };
    }

    const requiredDataTypes = [
      HealthDataType.STEPS,
      HealthDataType.ACTIVE_CALORIES,
      HealthDataType.WORKOUTS,
      HealthDataType.SLEEP,
      HealthDataType.HEART_RATE,
      HealthDataType.HRV,
      HealthDataType.VO2_MAX,
    ];

    const permissionStatus = await getHealthPermissionStatus(requiredDataTypes);
    console.log('[syncHealthData] Permission status:', permissionStatus);

    if (permissionStatus !== HealthPermissionStatus.AUTHORIZED) {
      console.log('[syncHealthData] Requesting health permissions...');
      const permissionResult = await requestHealthPermissions(requiredDataTypes);
      console.log('[syncHealthData] Permission result:', JSON.stringify(permissionResult));

      if (!permissionResult.granted) {
        return {
          success: false,
          date: dateString,
          error: `Health permissions not granted (status: ${permissionResult.status}). Go to Settings tab to enable.`,
        };
      }
    }

    const db = getDatabase();

    if (!forceRefresh) {
      const existingSummary = await db.getDailySummary(userId, dateString);
      if (existingSummary) {
        return {
          success: true,
          date: dateString,
          summary: existingSummary,
        };
      }
    }

    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);

    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    const healthData = await queryHealthData({
      startDate: startOfDay,
      endDate: endOfDay,
      dataTypes: [
        HealthDataType.STEPS,
        HealthDataType.ACTIVE_CALORIES,
        HealthDataType.WORKOUTS,
        HealthDataType.SLEEP,
        HealthDataType.HEART_RATE,
        HealthDataType.HRV,
        HealthDataType.VO2_MAX,
      ],
    });

    const baseline = await getUserBaseline(userId);

    let sleepConsistency = 50;
    try {
      const sevenDaysAgo = new Date(endOfDay);
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

      const pastSleepData = await queryHealthDataRange(
        sevenDaysAgo,
        endOfDay,
        [HealthDataType.SLEEP]
      );

      const sleepSessions: Array<{ start: Date; end: Date }> = [];
      for (const day of pastSleepData) {
        if (day.data.workouts && day.data.workouts.length > 0) {
          const dayDate = new Date(day.date);
          const sleepStart = new Date(dayDate);
          sleepStart.setHours(22, 0, 0, 0); // Assume 10 PM start
          const sleepEnd = new Date(dayDate);
          sleepEnd.setDate(sleepEnd.getDate() + 1);
          sleepEnd.setHours(6, 0, 0, 0); // Assume 6 AM end

          sleepSessions.push({
            start: sleepStart,
            end: sleepEnd,
          });
        }
      }

      if (sleepSessions.length >= 3) {
        sleepConsistency = calculateSleepConsistency(sleepSessions);
      }
    } catch (error) {
      console.warn('[syncHealthData] Failed to calculate sleep consistency:', error);
    }

    const vitalsBaseline = baseline || DEFAULT_BASELINE;
    const vitalsBonus = calculateVitalsBonus(
      {
        restingHR: healthData.restingHR || null,
        hrv: healthData.hrv || null,
        vo2Max: healthData.vo2Max || null,
      },
      vitalsBaseline,
      {
        restingHR: healthData.restingHR || null,
        hrv: healthData.hrv || null,
        vo2Max: healthData.vo2Max || null,
      }
    );

    const summary: DailySummary = {
      date: dateString,
      userId,
      duelId: duelId || null,
      steps: healthData.steps || 0,
      activeCaloriesKcal: healthData.activeCaloriesKcal || 0,
      totalWorkoutMinutes: healthData.totalWorkoutMinutes || 0,
      intensityMinutes: healthData.intensityMinutes || 0,
      workouts: healthData.workouts || [],
      totalSleepMinutes: healthData.totalSleepMinutes || 0,
      sleepConsistencyScore: sleepConsistency,
      restingHR: healthData.restingHR || null,
      hrv: healthData.hrv || null,
      vo2Max: healthData.vo2Max || null,
      scores: { moveScore: 0, trainScore: 0, recoverScore: 0, vitalsBonus: 0, totalScore: 0 },
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const effectiveBaseline = baseline || DEFAULT_BASELINE;
    summary.scores = calculateDailyScores(summary, effectiveBaseline, sleepConsistency, vitalsBonus);

    await db.upsertDailySummary(summary);

    for (const workout of summary.workouts) {
      await db.insertWorkout(workout, userId, dateString);
    }

    return {
      success: true,
      date: dateString,
      summary,
    };
  } catch (error) {
    console.error('[syncHealthData] Error:', error);
    return {
      success: false,
      date: dateString,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

export async function syncHealthDataRange(
  userId: string,
  duelId: string | undefined,
  startDate: Date,
  endDate: Date
): Promise<SyncResult[]> {
  const results: SyncResult[] = [];

  let currentDate = new Date(startDate);
  while (currentDate <= endDate) {
    const result = await syncHealthData({
      userId,
      duelId,
      date: new Date(currentDate),
      forceRefresh: false,
    });

    results.push(result);

    currentDate.setDate(currentDate.getDate() + 1);
  }

  return results;
}

export async function uploadPendingData(): Promise<{
  success: boolean;
  uploaded: number;
  failed: number;
  errors: string[];
}> {
  const db = getDatabase();
  const errors: string[] = [];
  let uploaded = 0;
  let failed = 0;

  try {
    const queue = await db.getSyncQueue(50);
    console.log(`[uploadPendingData] Found ${queue.length} items in sync queue`);

    for (const item of queue) {
      try {
        if (item.tableName === 'daily_summaries') {
          const summary = item.data as DailySummary;

          const dailyMetricId = await uploadDailySummary(summary);

          if (dailyMetricId) {
            uploaded++;
            console.log(`[uploadPendingData] Uploaded ${summary.date} to Supabase (id: ${dailyMetricId})`);

            if (summary.workouts && summary.workouts.length > 0) {
              for (const workout of summary.workouts) {
                try {
                  await uploadWorkout(
                    { ...workout, userId: summary.userId },
                    dailyMetricId
                  );
                } catch (workoutError) {
                  console.warn('[uploadPendingData] Workout upload failed:', workoutError);
                }
              }
            }

            await db.markDailySummarySynced(summary.userId, summary.date);
          }
        }
      } catch (error) {
        failed++;
        const errorMsg = error instanceof Error ? error.message : 'Unknown error';
        errors.push(`${item.tableName}/${item.recordId}: ${errorMsg}`);

        await db.markSyncItemFailed(item.id, errorMsg);
      }
    }

    console.log(`[uploadPendingData] Complete: ${uploaded} uploaded, ${failed} failed`);
    if (errors.length > 0) {
      console.error('[uploadPendingData] Errors:', errors);
    }

    return {
      success: failed === 0,
      uploaded,
      failed,
      errors,
    };
  } catch (error) {
    console.error('[uploadPendingData] Error:', error);
    return {
      success: false,
      uploaded,
      failed,
      errors: [error instanceof Error ? error.message : 'Unknown error'],
    };
  }
}

async function getUserBaseline(userId: string): Promise<UserBaseline | null> {
  const db = getDatabase();

  const cached = await db.getCachedBaseline(userId);
  if (cached) {
    return cached;
  }

  try {
    const { data, error } = await supabase
      .from('baselines')
      .select('*')
      .eq('user_id', userId)
      .order('calculated_at', { ascending: false })
      .limit(1)
      .single();

    if (error || !data) {
      console.log('[getUserBaseline] No custom baseline found - will use default baseline for scoring');
      return null;
    }

    const baseline: UserBaseline = {
      userId: data.user_id,
      calculatedAt: data.calculated_at,
      stepsDistribution: data.steps_distribution,
      caloriesDistribution: data.calories_distribution,
      workoutMinutesDistribution: data.workout_minutes_distribution,
      sleepDurationDistribution: data.sleep_duration_distribution,
      sleepConsistencyDistribution: data.sleep_consistency_distribution,
      restingHRBaseline: data.resting_hr_baseline,
      hrvBaseline: data.hrv_baseline,
      vo2MaxBaseline: data.vo2_max_baseline,
    };

    await db.cacheBaseline(userId, baseline, 24);

    return baseline;
  } catch (error) {
    console.error('[getUserBaseline] Error fetching baseline:', error);
    return null;
  }
}

async function uploadDailySummary(summary: DailySummary): Promise<string | null> {
  const roundedScores = {
    moveScore: Math.round(summary.scores.moveScore),
    trainScore: Math.round(summary.scores.trainScore),
    recoverScore: Math.round(summary.scores.recoverScore),
    vitalsBonus: Math.round(summary.scores.vitalsBonus),
    totalScore: Math.round(summary.scores.totalScore),
  };

  const payload = {
    user_id: summary.userId,
    duel_id: summary.duelId || null,
    date_local: summary.date,
    steps: summary.steps,
    active_calories_kcal: summary.activeCaloriesKcal,
    total_workout_minutes: Math.round(summary.totalWorkoutMinutes),
    intensity_minutes: Math.round(summary.intensityMinutes),
    total_sleep_minutes: Math.round(summary.totalSleepMinutes),
    sleep_start_local: summary.sleepStartLocal || null,
    sleep_end_local: summary.sleepEndLocal || null,
    sleep_consistency_score: Math.round(summary.sleepConsistencyScore),
    resting_hr: summary.restingHR,
    hrv: summary.hrv,
    vo2_max: summary.vo2Max,
    move_score: roundedScores.moveScore,
    train_score: roundedScores.trainScore,
    recover_score: roundedScores.recoverScore,
    vitals_bonus: roundedScores.vitalsBonus,
    total_score: roundedScores.totalScore,
    payload_json: summary,
    source: summary.source || 'healthkit',
    device_type: summary.deviceType || null,
  };

  let existingQuery = supabase
    .from('daily_metrics')
    .select('id')
    .eq('user_id', summary.userId)
    .eq('date_local', summary.date);

  if (summary.duelId) {
    existingQuery = existingQuery.eq('duel_id', summary.duelId);
  } else {
    existingQuery = existingQuery.is('duel_id', null);
  }

  const { data: existing } = await existingQuery.single();

  let data, error;

  if (existing) {
    const result = await supabase
      .from('daily_metrics')
      .update(payload)
      .eq('id', existing.id)
      .select('id')
      .single();
    data = result.data;
    error = result.error;
  } else {
    const result = await supabase
      .from('daily_metrics')
      .insert(payload)
      .select('id')
      .single();
    data = result.data;
    error = result.error;
  }

  if (error) {
    throw new Error(`Failed to upload daily summary: ${error.message}`);
  }

  return data?.id || null;
}

async function uploadWorkout(
  workout: any,
  dailyMetricId: string
): Promise<void> {
  const startTime = workout.startTime || workout.startDate;
  const endTime = workout.endTime || workout.endDate;
  const activeCalories = workout.activeCalories || workout.caloriesKcal || 0;

  const { error } = await supabase.from('workouts').insert({
    daily_metric_id: dailyMetricId,
    user_id: workout.userId,
    workout_type: workout.type,
    start_time: startTime,
    end_time: endTime,
    duration_minutes: workout.durationMinutes,
    active_calories: activeCalories,
    total_calories: workout.totalCalories || activeCalories,
    distance_meters: workout.distance || null,
    avg_heart_rate: workout.averageHeartRate || null,
    max_heart_rate: workout.maxHeartRate || null,
    metadata: workout.metadata || null,
  });

  if (error) {
    throw new Error(`Failed to upload workout: ${error.message}`);
  }
}

export async function requestBaselineCalculation(userId: string): Promise<void> {
  try {
    const { error } = await supabase.functions.invoke('calculateBaseline', {
      body: { userId },
    });

    if (error) {
      throw error;
    }

    console.log('[requestBaselineCalculation] Baseline calculation requested');
  } catch (error) {
    console.error('[requestBaselineCalculation] Error:', error);
    throw error;
  }
}

export async function getSyncStatus(): Promise<{
  lastSync: Date | null;
  pendingItems: number;
  syncEnabled: boolean;
}> {
  const db = getDatabase();

  const lastSyncStr = await db.getMetadata('last_sync');
  const syncEnabledStr = await db.getMetadata('sync_enabled');
  const queue = await db.getSyncQueue(1000);

  return {
    lastSync: lastSyncStr ? new Date(lastSyncStr) : null,
    pendingItems: queue.length,
    syncEnabled: syncEnabledStr === 'true',
  };
}

export async function setSyncEnabled(enabled: boolean): Promise<void> {
  const db = getDatabase();
  await db.setMetadata('sync_enabled', enabled.toString());
}

export async function updateLastSyncTimestamp(): Promise<void> {
  const db = getDatabase();
  await db.setMetadata('last_sync', new Date().toISOString());
}
