import type { DailySummary, UserBaseline, DailyScores, DistributionStats } from '@/types/health';

/**
 * Default baseline for new users
 * Based on population averages - will be replaced by user's own data after 7+ days
 */
export const DEFAULT_BASELINE: UserBaseline = {
  userId: 'default',
  calculatedAt: new Date().toISOString(),

  // Steps: Average adult gets 5000-8000 steps/day
  stepsDistribution: {
    mean: 7000,
    median: 6500,
    stdDev: 3000,
    p10: 2000,
    p25: 4000,
    p50: 6500,
    p75: 9000,
    p90: 12000,
    sampleCount: 28,
  },

  // Active calories: Average 200-400 kcal/day
  caloriesDistribution: {
    mean: 300,
    median: 280,
    stdDev: 150,
    p10: 100,
    p25: 180,
    p50: 280,
    p75: 400,
    p90: 550,
    sampleCount: 28,
  },

  // Workout minutes: Average 20-40 min/day for active people
  workoutMinutesDistribution: {
    mean: 30,
    median: 25,
    stdDev: 25,
    p10: 0,
    p25: 10,
    p50: 25,
    p75: 45,
    p90: 60,
    sampleCount: 28,
  },

  // Sleep duration: Target 7-9 hours (420-540 minutes)
  sleepDurationDistribution: {
    mean: 420,
    median: 420,
    stdDev: 60,
    p10: 300,
    p25: 360,
    p50: 420,
    p75: 480,
    p90: 540,
    sampleCount: 28,
  },

  // Sleep consistency: Default scores (already 0-100)
  sleepConsistencyDistribution: {
    mean: 70,
    median: 70,
    stdDev: 15,
    p10: 40,
    p25: 55,
    p50: 70,
    p75: 85,
    p90: 95,
    sampleCount: 28,
  },

  // Vitals baselines (typical healthy adult)
  restingHRBaseline: 65,
  hrvBaseline: 45,
  vo2MaxBaseline: 35,
};

/**
 * Safe division that returns 0 if divisor is 0
 */
function safeDivide(numerator: number, denominator: number): number {
  if (denominator === 0) return 0;
  return numerator / denominator;
}

/**
 * Calculate percentile rank for a value within a distribution
 * Returns 0-100 based on where the value falls in the distribution
 */
export function calculatePercentile(
  value: number,
  distribution: DistributionStats
): number {
  if (distribution.sampleCount < 3) {
    // Not enough data for meaningful percentile
    return 50; // Return neutral score
  }

  // Use linear interpolation between percentile points
  // Handle edge cases where percentile values might be equal (division by zero)
  if (value <= distribution.p10) {
    return Math.max(0, safeDivide(value, distribution.p10) * 10);
  }
  if (value <= distribution.p25) {
    const range = distribution.p25 - distribution.p10;
    return 10 + safeDivide(value - distribution.p10, range) * 15;
  }
  if (value <= distribution.p50) {
    const range = distribution.p50 - distribution.p25;
    return 25 + safeDivide(value - distribution.p25, range) * 25;
  }
  if (value <= distribution.p75) {
    const range = distribution.p75 - distribution.p50;
    return 50 + safeDivide(value - distribution.p50, range) * 25;
  }
  if (value <= distribution.p90) {
    const range = distribution.p90 - distribution.p75;
    return 75 + safeDivide(value - distribution.p75, range) * 15;
  }

  // Above p90 - cap at 100
  const extraRange = distribution.p90 * 0.1;
  return Math.min(100, 90 + safeDivide(value - distribution.p90, extraRange) * 10);
}

/**
 * Calculate Move ring score (0-100)
 * Combines steps (60%) and active calories (40%)
 */
export function calculateMoveScore(
  steps: number,
  activeCaloriesKcal: number,
  baseline: UserBaseline
): number {
  const stepsScore = calculatePercentile(steps, baseline.stepsDistribution);
  const caloriesScore = calculatePercentile(activeCaloriesKcal, baseline.caloriesDistribution);

  return 0.6 * stepsScore + 0.4 * caloriesScore;
}

/**
 * Calculate Train ring score (0-100)
 * Combines workout minutes (70%) and intensity minutes (30%)
 */
export function calculateTrainScore(
  workoutMinutes: number,
  intensityMinutes: number,
  baseline: UserBaseline
): number {
  const workoutScore = calculatePercentile(workoutMinutes, baseline.workoutMinutesDistribution);

  // Intensity is derived from workout type/HR zones
  // For now, use a simple proxy: intensityMinutes should be <= workoutMinutes
  const intensityRatio = workoutMinutes > 0 ? intensityMinutes / workoutMinutes : 0;
  const intensityScore = Math.min(100, intensityRatio * 100);

  return 0.7 * workoutScore + 0.3 * intensityScore;
}

/**
 * Calculate Recover ring score (0-100)
 * Combines sleep duration (70%) and sleep consistency (30%)
 */
export function calculateRecoverScore(
  sleepMinutes: number,
  sleepConsistency: number,
  baseline: UserBaseline
): number {
  const durationScore = calculatePercentile(sleepMinutes, baseline.sleepDurationDistribution);
  const consistencyScore = sleepConsistency; // Already 0-100

  return 0.7 * durationScore + 0.3 * consistencyScore;
}

/**
 * Calculate sleep consistency score based on rolling 7-day std dev of sleep midpoint
 * Lower std dev = more consistent = higher score
 */
export function calculateSleepConsistency(
  recentSleepSessions: Array<{ start: Date; end: Date }>
): number {
  if (recentSleepSessions.length < 3) {
    return 50; // Neutral score if insufficient data
  }

  // Calculate sleep midpoint for each session
  const midpoints = recentSleepSessions.map((session) => {
    const start = session.start.getTime();
    const end = session.end.getTime();
    return (start + end) / 2;
  });

  // Calculate std dev in hours
  const mean = midpoints.reduce((sum, val) => sum + val, 0) / midpoints.length;
  const variance = midpoints.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / midpoints.length;
  const stdDevHours = Math.sqrt(variance) / (1000 * 60 * 60);

  // Score: penalize high std dev
  // 0 hours stdDev = 100, 2+ hours = 0
  const score = Math.max(0, 100 - (stdDevHours * 50));

  return score;
}

/**
 * Calculate vitals bonus (0-15)
 * +5 for each improving vital trend (resting HR, HRV, VO2 max)
 */
export function calculateVitalsBonus(
  current: { restingHR: number | null; hrv: number | null; vo2Max: number | null },
  baseline: UserBaseline,
  recentTrend: { restingHR: number | null; hrv: number | null; vo2Max: number | null }
): number {
  let bonus = 0;

  // Resting HR: lower is better (improvement = negative delta)
  if (current.restingHR && baseline.restingHRBaseline && recentTrend.restingHR) {
    const improvement = baseline.restingHRBaseline - recentTrend.restingHR;
    if (improvement > 0) bonus += 5;
  }

  // HRV: higher is better (improvement = positive delta)
  if (current.hrv && baseline.hrvBaseline && recentTrend.hrv) {
    const improvement = recentTrend.hrv - baseline.hrvBaseline;
    if (improvement > 0) bonus += 5;
  }

  // VO2 Max: higher is better (improvement = positive delta)
  if (current.vo2Max && baseline.vo2MaxBaseline && recentTrend.vo2Max) {
    const improvement = recentTrend.vo2Max - baseline.vo2MaxBaseline;
    if (improvement > 0) bonus += 5;
  }

  return bonus;
}

/**
 * Calculate all daily scores for a user
 */
export function calculateDailyScores(
  summary: DailySummary,
  baseline: UserBaseline,
  sleepConsistency: number,
  vitalsBonus: number
): DailyScores {
  const moveScore = calculateMoveScore(
    summary.steps,
    summary.activeCaloriesKcal,
    baseline
  );

  const trainScore = calculateTrainScore(
    summary.totalWorkoutMinutes,
    summary.intensityMinutes,
    baseline
  );

  const recoverScore = calculateRecoverScore(
    summary.totalSleepMinutes,
    sleepConsistency,
    baseline
  );

  const totalScore = moveScore + trainScore + recoverScore + vitalsBonus;

  return {
    moveScore,
    trainScore,
    recoverScore,
    vitalsBonus,
    totalScore,
  };
}

/**
 * Compare two users' daily scores and determine winner
 */
export function compareScores(
  scoreA: DailyScores,
  scoreB: DailyScores
): 'userA' | 'userB' | 'tie' {
  const diff = scoreA.totalScore - scoreB.totalScore;

  if (Math.abs(diff) < 0.5) {
    return 'tie'; // Scores within 0.5 points are considered a tie
  }

  return diff > 0 ? 'userA' : 'userB';
}

/**
 * Calculate distribution statistics from a sample
 */
export function calculateDistributionStats(values: number[]): DistributionStats {
  if (values.length === 0) {
    return {
      mean: 0,
      median: 0,
      stdDev: 0,
      p10: 0,
      p25: 0,
      p50: 0,
      p75: 0,
      p90: 0,
      sampleCount: 0,
    };
  }

  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;

  const mean = values.reduce((sum, val) => sum + val, 0) / n;
  const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / n;
  const stdDev = Math.sqrt(variance);

  const percentile = (p: number) => {
    const index = Math.ceil(n * p) - 1;
    return sorted[Math.max(0, index)];
  };

  return {
    mean,
    median: percentile(0.5),
    stdDev,
    p10: percentile(0.1),
    p25: percentile(0.25),
    p50: percentile(0.5),
    p75: percentile(0.75),
    p90: percentile(0.9),
    sampleCount: n,
  };
}
