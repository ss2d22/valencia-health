export interface Theme {
  colors: {
    // Brand colors
    primary: string;
    primaryLight: string;
    primaryDark: string;
    secondary: string;
    accent: string;

    // Health ring colors
    move: string;
    moveLight: string;
    moveDark: string;
    train: string;
    trainLight: string;
    trainDark: string;
    recover: string;
    recoverLight: string;
    recoverDark: string;

    // UI colors
    background: string;
    surface: string;
    surfaceElevated: string;
    border: string;
    borderLight: string;

    // Text colors
    text: string;
    textSecondary: string;
    textMuted: string;
    textInverse: string;

    // Status colors
    success: string;
    danger: string;
    warning: string;
    info: string;
  };

  spacing: {
    xs: number;
    sm: number;
    md: number;
    lg: number;
    xl: number;
    '2xl': number;
    '3xl': number;
  };

  borderRadius: {
    sm: number;
    md: number;
    lg: number;
    xl: number;
    '2xl': number;
    '3xl': number;
    full: number;
  };

  typography: {
    largeTitle: { fontSize: number; fontWeight: string; lineHeight: number };
    title1: { fontSize: number; fontWeight: string; lineHeight: number };
    title2: { fontSize: number; fontWeight: string; lineHeight: number };
    title3: { fontSize: number; fontWeight: string; lineHeight: number };
    headline: { fontSize: number; fontWeight: string; lineHeight: number };
    body: { fontSize: number; fontWeight: string; lineHeight: number };
    callout: { fontSize: number; fontWeight: string; lineHeight: number };
    subhead: { fontSize: number; fontWeight: string; lineHeight: number };
    footnote: { fontSize: number; fontWeight: string; lineHeight: number };
    caption: { fontSize: number; fontWeight: string; lineHeight: number };
  };

  shadows: {
    sm: { shadowColor: string; shadowOffset: { width: number; height: number }; shadowOpacity: number; shadowRadius: number; elevation: number };
    md: { shadowColor: string; shadowOffset: { width: number; height: number }; shadowOpacity: number; shadowRadius: number; elevation: number };
    lg: { shadowColor: string; shadowOffset: { width: number; height: number }; shadowOpacity: number; shadowRadius: number; elevation: number };
  };
}

// GetFit Light Theme - fresh, energetic fitness aesthetic
export const lightTheme: Theme = {
  colors: {
    // Primary - vibrant fitness green
    primary: '#16a34a',
    primaryLight: '#22c55e',
    primaryDark: '#15803d',
    secondary: '#0d9488',
    accent: '#16a34a',

    // Health ring colors
    move: '#ef4444',
    moveLight: '#f87171',
    moveDark: '#dc2626',
    train: '#16a34a',
    trainLight: '#22c55e',
    trainDark: '#15803d',
    recover: '#0ea5e9',
    recoverLight: '#38bdf8',
    recoverDark: '#0284c7',

    // Light backgrounds
    background: '#FFFFFF',
    surface: '#F5F7F4',
    surfaceElevated: '#FFFFFF',
    border: '#d1d5db',
    borderLight: '#e5e7eb',

    // Text colors
    text: '#0f172a',
    textSecondary: 'rgba(15, 23, 42, 0.7)',
    textMuted: 'rgba(15, 23, 42, 0.5)',
    textInverse: '#FFFFFF',

    // Status colors
    success: '#16a34a',
    danger: '#ef4444',
    warning: '#f59e0b',
    info: '#0ea5e9',
  },

  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 20,
    xl: 24,
    '2xl': 32,
    '3xl': 48,
  },

  borderRadius: {
    sm: 6,
    md: 10,
    lg: 12,
    xl: 16,
    '2xl': 20,
    '3xl': 24,
    full: 9999,
  },

  // iOS Typography Scale
  typography: {
    largeTitle: { fontSize: 34, fontWeight: '700', lineHeight: 41 },
    title1: { fontSize: 28, fontWeight: '700', lineHeight: 34 },
    title2: { fontSize: 22, fontWeight: '700', lineHeight: 28 },
    title3: { fontSize: 20, fontWeight: '600', lineHeight: 25 },
    headline: { fontSize: 17, fontWeight: '600', lineHeight: 22 },
    body: { fontSize: 17, fontWeight: '400', lineHeight: 22 },
    callout: { fontSize: 16, fontWeight: '400', lineHeight: 21 },
    subhead: { fontSize: 15, fontWeight: '400', lineHeight: 20 },
    footnote: { fontSize: 13, fontWeight: '400', lineHeight: 18 },
    caption: { fontSize: 12, fontWeight: '400', lineHeight: 16 },
  },

  // Subtle iOS-like shadows
  shadows: {
    sm: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.04,
      shadowRadius: 3,
      elevation: 2,
    },
    md: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.08,
      shadowRadius: 8,
      elevation: 4,
    },
    lg: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.12,
      shadowRadius: 16,
      elevation: 8,
    },
  },
};

// GetFit Dark Theme - black, white, #d6fe51 (lime accent)
export const darkTheme: Theme = {
  ...lightTheme,
  colors: {
    ...lightTheme.colors,
    // Lime accent for dark mode
    primary: '#d6fe51',
    primaryLight: '#e8ff8a',
    primaryDark: '#b8e03d',
    secondary: '#d6fe51',
    accent: '#d6fe51',

    // Dark backgrounds
    background: '#000000',
    surface: '#0a0a0a',
    surfaceElevated: '#141414',
    border: '#262626',
    borderLight: '#333333',

    // Dark text colors
    text: '#FFFFFF',
    textSecondary: 'rgba(255, 255, 255, 0.7)',
    textMuted: 'rgba(255, 255, 255, 0.5)',
    textInverse: '#000000',
  },
};
