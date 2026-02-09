import React from 'react';
import { View, Dimensions } from 'react-native';
import { HealthRing } from './HealthRing';
import type { DailyScores } from '@/types/health';

interface RingsDisplayProps {
  scores: DailyScores;
  size?: 'sm' | 'md' | 'lg';
  layout?: 'horizontal' | 'vertical';
}

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const AVAILABLE_WIDTH = SCREEN_WIDTH - 32 - 32;
const RING_GAP = 24;
const RING_SIZE_MD = Math.floor((AVAILABLE_WIDTH - RING_GAP * 2) / 3);

const sizeConfig = {
  sm: { ringSize: 56, strokeWidth: 5 },
  md: { ringSize: Math.min(72, RING_SIZE_MD), strokeWidth: 6 },
  lg: { ringSize: 100, strokeWidth: 8 },
};

export function RingsDisplay({
  scores,
  size = 'md',
  layout = 'horizontal',
}: RingsDisplayProps) {
  const { ringSize, strokeWidth } = sizeConfig[size];

  const rings = [
    {
      label: 'Move',
      progress: scores.moveScore,
      color: '#ef4444',
      gradientColors: ['#f87171', '#ef4444'] as [string, string],
      delay: 0,
    },
    {
      label: 'Train',
      progress: scores.trainScore,
      color: '#16a34a',
      gradientColors: ['#22c55e', '#16a34a'] as [string, string],
      delay: 200,
    },
    {
      label: 'Recover',
      progress: scores.recoverScore,
      color: '#0ea5e9',
      gradientColors: ['#38bdf8', '#0ea5e9'] as [string, string],
      delay: 400,
    },
  ];

  return (
    <View
      style={
        layout === 'horizontal'
          ? {
              flexDirection: 'row',
              justifyContent: 'space-evenly',
              alignItems: 'center',
              width: '100%',
            }
          : { flexDirection: 'column', alignItems: 'center', gap: 24 }
      }
    >
      {rings.map((ring) => (
        <HealthRing
          key={ring.label}
          size={ringSize}
          strokeWidth={strokeWidth}
          progress={ring.progress}
          color={ring.color}
          gradientColors={ring.gradientColors}
          label={ring.label}
          animationDelay={ring.delay}
        />
      ))}
    </View>
  );
}
