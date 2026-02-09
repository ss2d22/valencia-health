import React from 'react';
import { View, Text, StyleSheet, Dimensions, useColorScheme } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const ACCENT = '#d6fe51';

interface SportyScreenHeaderProps {
  title: string;
  subtitle?: string;
  showAccentBars?: boolean;
}

export function SportyScreenHeader({
  title,
  subtitle,
  showAccentBars = true,
}: SportyScreenHeaderProps) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const accentColor = isDark ? ACCENT : '#16a34a';

  return (
    <Animated.View
      entering={FadeIn.duration(300)}
      style={[styles.wrapper, styles.wrapperDark]}
    >
      {showAccentBars && (
        <>
          <View
            style={[styles.accentBar, { backgroundColor: accentColor }]}
          />
          <View
            style={[styles.accentBarSmall, { backgroundColor: accentColor }]}
          />
        </>
      )}
      <View style={styles.content}>
        <View className="flex-row items-baseline">
          <Text
            style={[styles.title, styles.textLight]}
          >
            {title}
          </Text>
          <View
            style={[styles.titleBar, { backgroundColor: accentColor }]}
          />
        </View>
        {subtitle && (
          <Text
            style={[styles.subtitle, styles.subtitleDark]}
          >
            {subtitle}
          </Text>
        )}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    paddingTop: 16,
    paddingHorizontal: 20,
    paddingBottom: 20,
    position: 'relative',
  },
  wrapperDark: {
    backgroundColor: '#000000',
  },
  accentBar: {
    position: 'absolute',
    top: 0,
    left: -SCREEN_WIDTH * 0.2,
    width: SCREEN_WIDTH * 0.6,
    height: 5,
    transform: [{ rotate: '-12deg' }],
    opacity: 0.9,
  },
  accentBarSmall: {
    position: 'absolute',
    top: 20,
    right: 8,
    width: 60,
    height: 3,
    transform: [{ rotate: '8deg' }],
    opacity: 0.6,
  },
  content: {},
  title: {
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  textLight: {
    color: '#ffffff',
  },
  textDark: {
    color: '#ffffff',
  },
  titleBar: {
    width: 6,
    height: 24,
    borderRadius: 3,
    marginLeft: 10,
  },
  subtitle: {
    fontSize: 14,
    marginTop: 4,
  },
  subtitleDark: {
    color: 'rgba(255, 255, 255, 0.6)',
  },
  subtitleLight: {
    color: 'rgba(0, 0, 0, 0.6)',
  },
});
