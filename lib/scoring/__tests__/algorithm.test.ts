import {
  calculatePercentile,
  calculateMoveScore,
  calculateTrainScore,
  calculateRecoverScore,
  calculateSleepConsistency,
  calculateVitalsBonus,
  calculateDailyScores,
  compareScores,
  calculateDistributionStats,
} from '../algorithm';
import type { DistributionStats, UserBaseline, DailySummary } from '@/types/health';

describe('Scoring Algorithm', () => {
  const mockDistribution: DistributionStats = {
    mean: 8000,
    median: 8000,
    stdDev: 2000,
    p10: 5000,
    p25: 6500,
    p50: 8000,
    p75: 9500,
    p90: 11000,
    sampleCount: 28,
  };

  describe('calculatePercentile', () => {
    it('should return neutral score for insufficient data', () => {
      const distribution: DistributionStats = {
        ...mockDistribution,
        sampleCount: 2,
      };
      expect(calculatePercentile(10000, distribution)).toBe(50);
    });

    it('should return low score for values at p10', () => {
      const score = calculatePercentile(5000, mockDistribution);
      expect(score).toBeLessThan(15);
      expect(score).toBeGreaterThanOrEqual(0);
    });

    it('should return median score for values at p50', () => {
      const score = calculatePercentile(8000, mockDistribution);
      expect(score).toBeGreaterThan(45);
      expect(score).toBeLessThan(55);
    });

    it('should return high score for values at p90', () => {
      const score = calculatePercentile(11000, mockDistribution);
      expect(score).toBeGreaterThan(85);
      expect(score).toBeLessThanOrEqual(100);
    });

    it('should cap score at 100', () => {
      const score = calculatePercentile(20000, mockDistribution);
      expect(score).toBeLessThanOrEqual(100);
    });
  });

  describe('calculateMoveScore', () => {
    const mockBaseline: UserBaseline = {
      userId: 'test-user',
      calculatedAt: new Date().toISOString(),
      stepsDistribution: mockDistribution,
      caloriesDistribution: {
        ...mockDistribution,
        mean: 400,
        p10: 200,
        p25: 300,
        p50: 400,
        p75: 500,
        p90: 600,
      },
      workoutMinutesDistribution: mockDistribution,
      sleepDurationDistribution: mockDistribution,
      sleepConsistencyDistribution: mockDistribution,
      restingHRBaseline: 60,
      hrvBaseline: 50,
      vo2MaxBaseline: 40,
    };

    it('should calculate weighted average of steps and calories', () => {
      const score = calculateMoveScore(8000, 400, mockBaseline);
      expect(score).toBeGreaterThan(40);
      expect(score).toBeLessThan(60);
    });

    it('should weight steps more heavily (60%) than calories (40%)', () => {
      const highStepsLowCals = calculateMoveScore(11000, 200, mockBaseline);
      const lowStepsHighCals = calculateMoveScore(5000, 600, mockBaseline);

      expect(highStepsLowCals).toBeGreaterThan(lowStepsHighCals);
    });

    it('should return value between 0 and 100', () => {
      const score = calculateMoveScore(15000, 800, mockBaseline);
      expect(score).toBeGreaterThanOrEqual(0);
      expect(score).toBeLessThanOrEqual(100);
    });
  });

  describe('calculateTrainScore', () => {
    const mockBaseline: UserBaseline = {
      userId: 'test-user',
      calculatedAt: new Date().toISOString(),
      stepsDistribution: mockDistribution,
      caloriesDistribution: mockDistribution,
      workoutMinutesDistribution: {
        ...mockDistribution,
        mean: 45,
        p10: 20,
        p25: 30,
        p50: 45,
        p75: 60,
        p90: 75,
      },
      sleepDurationDistribution: mockDistribution,
      sleepConsistencyDistribution: mockDistribution,
      restingHRBaseline: null,
      hrvBaseline: null,
      vo2MaxBaseline: null,
    };

    it('should calculate weighted average of workout minutes and intensity', () => {
      const score = calculateTrainScore(45, 30, mockBaseline);
      expect(score).toBeGreaterThan(0);
      expect(score).toBeLessThanOrEqual(100);
    });

    it('should weight workout minutes (70%) more than intensity (30%)', () => {
      const highMinutesLowIntensity = calculateTrainScore(75, 30, mockBaseline);
      const lowMinutesHighIntensity = calculateTrainScore(20, 70, mockBaseline);

      expect(highMinutesLowIntensity).toBeGreaterThan(lowMinutesHighIntensity);
    });

    it('should handle zero workout minutes', () => {
      const score = calculateTrainScore(0, 0, mockBaseline);
      expect(score).toBeGreaterThanOrEqual(0);
    });
  });

  describe('calculateSleepConsistency', () => {
    it('should return neutral score for insufficient data', () => {
      const sessions = [
        { start: new Date('2024-01-01T23:00:00'), end: new Date('2024-01-02T07:00:00') },
      ];
      expect(calculateSleepConsistency(sessions)).toBe(50);
    });

    it('should return high score for consistent sleep schedule', () => {
      const sessions = Array.from({ length: 7 }, (_, i) => ({
        start: new Date(`2024-01-0${i + 1}T23:00:00`),
        end: new Date(`2024-01-0${i + 2}T07:00:00`),
      }));

      const score = calculateSleepConsistency(sessions);
      expect(score).toBeGreaterThan(90);
    });

    it('should return low score for inconsistent sleep schedule', () => {
      const sessions = [
        { start: new Date('2024-01-01T23:00:00'), end: new Date('2024-01-02T07:00:00') },
        { start: new Date('2024-01-02T01:00:00'), end: new Date('2024-01-02T09:00:00') },
        { start: new Date('2024-01-03T03:00:00'), end: new Date('2024-01-03T11:00:00') },
        { start: new Date('2024-01-04T22:00:00'), end: new Date('2024-01-05T06:00:00') },
      ];

      const score = calculateSleepConsistency(sessions);
      expect(score).toBeLessThan(70);
    });
  });

  describe('calculateVitalsBonus', () => {
    const mockBaseline: UserBaseline = {
      userId: 'test-user',
      calculatedAt: new Date().toISOString(),
      stepsDistribution: mockDistribution,
      caloriesDistribution: mockDistribution,
      workoutMinutesDistribution: mockDistribution,
      sleepDurationDistribution: mockDistribution,
      sleepConsistencyDistribution: mockDistribution,
      restingHRBaseline: 65,
      hrvBaseline: 50,
      vo2MaxBaseline: 40,
    };

    it('should award bonus for improved resting HR', () => {
      const current = { restingHR: 63, hrv: 50, vo2Max: 40 };
      const trend = { restingHR: 62, hrv: 50, vo2Max: 40 };

      const bonus = calculateVitalsBonus(current, mockBaseline, trend);
      expect(bonus).toBeGreaterThanOrEqual(5);
    });

    it('should award bonus for improved HRV', () => {
      const current = { restingHR: 65, hrv: 55, vo2Max: 40 };
      const trend = { restingHR: 65, hrv: 55, vo2Max: 40 };

      const bonus = calculateVitalsBonus(current, mockBaseline, trend);
      expect(bonus).toBeGreaterThanOrEqual(5);
    });

    it('should award bonus for improved VO2 max', () => {
      const current = { restingHR: 65, hrv: 50, vo2Max: 42 };
      const trend = { restingHR: 65, hrv: 50, vo2Max: 42 };

      const bonus = calculateVitalsBonus(current, mockBaseline, trend);
      expect(bonus).toBeGreaterThanOrEqual(5);
    });

    it('should award max bonus of 15 for all improvements', () => {
      const current = { restingHR: 60, hrv: 55, vo2Max: 45 };
      const trend = { restingHR: 60, hrv: 55, vo2Max: 45 };

      const bonus = calculateVitalsBonus(current, mockBaseline, trend);
      expect(bonus).toBe(15);
    });

    it('should award no bonus for no improvement', () => {
      const current = { restingHR: 70, hrv: 45, vo2Max: 38 };
      const trend = { restingHR: 70, hrv: 45, vo2Max: 38 };

      const bonus = calculateVitalsBonus(current, mockBaseline, trend);
      expect(bonus).toBe(0);
    });
  });

  describe('compareScores', () => {
    it('should declare userA as winner when scoreA is higher', () => {
      const scoreA = { moveScore: 80, trainScore: 70, recoverScore: 60, vitalsBonus: 10, totalScore: 220 };
      const scoreB = { moveScore: 70, trainScore: 60, recoverScore: 50, vitalsBonus: 5, totalScore: 185 };

      expect(compareScores(scoreA, scoreB)).toBe('userA');
    });

    it('should declare userB as winner when scoreB is higher', () => {
      const scoreA = { moveScore: 60, trainScore: 50, recoverScore: 40, vitalsBonus: 0, totalScore: 150 };
      const scoreB = { moveScore: 80, trainScore: 70, recoverScore: 60, vitalsBonus: 10, totalScore: 220 };

      expect(compareScores(scoreA, scoreB)).toBe('userB');
    });

    it('should declare tie when scores are within 0.5 points', () => {
      const scoreA = { moveScore: 70, trainScore: 60, recoverScore: 50, vitalsBonus: 5, totalScore: 185.2 };
      const scoreB = { moveScore: 70, trainScore: 60, recoverScore: 50, vitalsBonus: 5, totalScore: 185.0 };

      expect(compareScores(scoreA, scoreB)).toBe('tie');
    });
  });

  describe('calculateDistributionStats', () => {
    it('should return zeros for empty array', () => {
      const stats = calculateDistributionStats([]);
      expect(stats.sampleCount).toBe(0);
      expect(stats.mean).toBe(0);
      expect(stats.median).toBe(0);
    });

    it('should calculate correct statistics for simple dataset', () => {
      const values = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
      const stats = calculateDistributionStats(values);

      expect(stats.mean).toBe(5.5);
      expect(stats.median).toBe(5);
      expect(stats.sampleCount).toBe(10);
      expect(stats.p25).toBeLessThanOrEqual(4);
      expect(stats.p75).toBeGreaterThanOrEqual(7);
    });

    it('should handle single value', () => {
      const stats = calculateDistributionStats([100]);
      expect(stats.mean).toBe(100);
      expect(stats.median).toBe(100);
      expect(stats.sampleCount).toBe(1);
    });

    it('should calculate std dev correctly', () => {
      const values = [10, 10, 10, 10, 10]; // No variation
      const stats = calculateDistributionStats(values);

      expect(stats.stdDev).toBe(0);
    });
  });
});
