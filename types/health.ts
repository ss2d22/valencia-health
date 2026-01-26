export interface DailySummary {
  date: string;
  userId: string;
  duelId: string | null;

  steps: number;
  activeCaloriesKcal: number;

  totalWorkoutMinutes: number;
  intensityMinutes: number;
  workouts: WorkoutSummary[];

  totalSleepMinutes: number;
  sleepStartLocal?: string | null;
  sleepEndLocal?: string | null;
  sleepConsistencyScore: number;

  restingHR: number | null;
  hrv: number | null;
  vo2Max: number | null;

  scores: DailyScores;

  timezone: string;
  source?: 'healthkit' | 'healthconnect';
  deviceType?: string;
  lastSyncAt?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface WorkoutSummary {
  id?: string;
  type: string;
  startTime?: string;
  endTime?: string;
  startDate?: Date | string;
  endDate?: Date | string;
  durationMinutes: number;
  activeCalories?: number;
  totalCalories?: number;
  caloriesKcal?: number;
  distance?: number;
  averageHeartRate?: number;
  maxHeartRate?: number;
  metadata?: Record<string, any>;
}

export interface DailyScores {
  moveScore: number;
  trainScore: number;
  recoverScore: number;
  vitalsBonus: number;
  totalScore: number;
}

export interface UserBaseline {
  userId: string;
  calculatedAt: string;

  stepsDistribution: DistributionStats;
  caloriesDistribution: DistributionStats;
  workoutMinutesDistribution: DistributionStats;
  sleepDurationDistribution: DistributionStats;
  sleepConsistencyDistribution: DistributionStats;

  restingHRBaseline: number | null;
  hrvBaseline: number | null;
  vo2MaxBaseline: number | null;
}

export interface DistributionStats {
  mean: number;
  median: number;
  stdDev: number;
  p10: number;
  p25: number;
  p50: number;
  p75: number;
  p90: number;
  sampleCount: number;
}

export interface ComparisonResult {
  date: string;
  userA: {
    userId: string;
    scores: DailyScores;
    summary: DailySummary;
  };
  userB: {
    userId: string;
    scores: DailyScores;
    summary: DailySummary;
  };
  winner: 'userA' | 'userB' | 'tie';
  scoreMargin: number;
}

export interface Ticket {
  id: string;
  duelId: string;
  ownerUserId: string;
  awardedFor: 'daily_win' | 'weekly_win' | 'streak_bonus';
  awardedAt: string;
  expiresAt: string;
  redeemedAt: string | null;
  redemptionNote: string | null;
}

export interface TicketWithDuel extends Ticket {
  opponentName: string;
  opponentId: string;
}

export interface TicketStats {
  totalTickets: number;
  availableTickets: number;
  redeemedTickets: number;
  earnedThisWeek: number;
  earnedThisMonth: number;
  dailyWins: number;
  weeklyWins: number;
  streakBonuses: number;
  currentStreak: number;
  longestStreak: number;
  currentDuelTickets: number;
  currentDuelRedeemed: number;
}

export interface DailyRecap {
  id: string;
  duelId: string;
  dateLocal: string;
  recapText: string;
  modelVersion: string;
  safetyFlags: string[];
  userRating: number | null;
  createdAt: string;
}
