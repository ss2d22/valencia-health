import React, { useEffect } from 'react';
import { View, Text } from 'react-native';
import {
  Canvas,
  Path,
  Skia,
  LinearGradient,
  vec,
} from '@shopify/react-native-skia';
import {
  useSharedValue,
  useDerivedValue,
  withTiming,
  withDelay,
  Easing,
} from 'react-native-reanimated';
import { useTheme } from '@/lib/theme/ThemeProvider';

interface HealthRingProps {
  size: number;
  strokeWidth: number;
  progress: number;
  color: string;
  gradientColors?: [string, string];
  label: string;
  value?: string;
  animationDelay?: number;
}

export function HealthRing({
  size,
  strokeWidth,
  progress,
  color,
  gradientColors,
  label,
  animationDelay = 0,
}: HealthRingProps) {
  const { isDark } = useTheme();
  const animatedProgress = useSharedValue(0);

  const radius = (size - strokeWidth) / 2;
  const center = size / 2;

  useEffect(() => {
    animatedProgress.value = withDelay(
      animationDelay,
      withTiming(Math.min(progress, 100) / 100, {
        duration: 1500,
        easing: Easing.bezier(0.25, 0.1, 0.25, 1),
      })
    );
  }, [progress, animationDelay]);

  const backgroundPath = React.useMemo(() => {
    const path = Skia.Path.Make();
    path.addArc(
      {
        x: center - radius,
        y: center - radius,
        width: radius * 2,
        height: radius * 2,
      },
      -90,
      360
    );
    return path;
  }, [center, radius]);

  const progressPath = useDerivedValue(() => {
    const path = Skia.Path.Make();
    const sweepAngle = 360 * animatedProgress.value;

    if (sweepAngle > 0) {
      path.addArc(
        {
          x: center - radius,
          y: center - radius,
          width: radius * 2,
          height: radius * 2,
        },
        -90,
        sweepAngle
      );
    }
    return path;
  }, [animatedProgress, center, radius]);

  return (
    <View className="items-center">
      <View style={{ width: size, height: size }}>
        <Canvas style={{ flex: 1 }}>
          <Path
            path={backgroundPath}
            style="stroke"
            strokeWidth={strokeWidth}
            color={isDark ? '#334155' : '#e5e7eb'}
            strokeCap="round"
          />

          <Path
            path={progressPath}
            style="stroke"
            strokeWidth={strokeWidth}
            strokeCap="round"
            color={color}
          >
            {gradientColors && (
              <LinearGradient
                start={vec(0, 0)}
                end={vec(size, size)}
                colors={gradientColors}
              />
            )}
          </Path>
        </Canvas>

        <View
          className="absolute inset-0 items-center justify-center"
          pointerEvents="none"
        >
          <Text
            className="font-bold text-text dark:text-white"
            style={{ fontSize: size * 0.2 }}
          >
            {Math.round(progress)}
          </Text>
          <Text
            className="text-textSecondary dark:text-slate-400"
            style={{ fontSize: size * 0.1 }}
          >
            pts
          </Text>
        </View>
      </View>

      <Text
        className="font-semibold text-text dark:text-white mt-1"
        style={{ fontSize: size * 0.12 }}
      >
        {label}
      </Text>
    </View>
  );
}
