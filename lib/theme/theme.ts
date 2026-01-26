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

// iOS System Colors - Light Theme
export const lightTheme: Theme = {
  colors: {
    // iOS Blue as primary
    primary: '#007AFF',
    primaryLight: '#5AC8FA',
    primaryDark: '#0051A8',
    secondary: '#5856D6',
    accent: '#FF9500',

    // Health ring colors (iOS system colors)
    move: '#FF3B30',      // System Red
    moveLight: '#FF6961',
    moveDark: '#C41E1E',
    train: '#34C759',     // System Green
    trainLight: '#6DD58C',
    trainDark: '#248A3D',
    recover: '#007AFF',   // System Blue
    recoverLight: '#5AC8FA',
    recoverDark: '#0051A8',

    // iOS backgrounds
    background: '#FFFFFF',
    surface: '#F2F2F7',           // System Gray 6
    surfaceElevated: '#FFFFFF',
    border: '#C6C6C8',            // System Gray 4
    borderLight: '#E5E5EA',       // System Gray 5

    // iOS text colors
    text: '#000000',
    textSecondary: '#3C3C4399',   // Secondary Label (60% opacity)
    textMuted: '#3C3C434D',       // Tertiary Label (30% opacity)
    textInverse: '#FFFFFF',

    // iOS status colors
    success: '#34C759',
    danger: '#FF3B30',
    warning: '#FF9500',
    info: '#007AFF',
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

// iOS System Colors - Dark Theme
export const darkTheme: Theme = {
  ...lightTheme,
  colors: {
    ...lightTheme.colors,
    // Slightly brighter for dark mode
    primary: '#0A84FF',
    primaryLight: '#64D2FF',
    primaryDark: '#0066CC',
    secondary: '#5E5CE6',
    accent: '#FF9F0A',

    // iOS dark backgrounds
    background: '#000000',
    surface: '#1C1C1E',           // Elevated Surface
    surfaceElevated: '#2C2C2E',   // Higher elevation
    border: '#38383A',
    borderLight: '#48484A',

    // iOS dark text colors
    text: '#FFFFFF',
    textSecondary: '#EBEBF599',   // Secondary Label (60% opacity)
    textMuted: '#EBEBF54D',       // Tertiary Label (30% opacity)
    textInverse: '#000000',
  },
};
