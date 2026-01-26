/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,jsx,ts,tsx}',
    './components/**/*.{js,jsx,ts,tsx}',
  ],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        // iOS System Blue as primary
        primary: {
          DEFAULT: '#007AFF',
          light: '#5AC8FA',
          dark: '#0051A8',
        },
        secondary: {
          DEFAULT: '#5856D6',
        },
        accent: {
          DEFAULT: '#FF9500',
        },
        // iOS System Colors for status
        success: {
          DEFAULT: '#34C759',
          light: '#6DD58C',
          dark: '#248A3D',
        },
        danger: {
          DEFAULT: '#FF3B30',
          light: '#FF6961',
          dark: '#C41E1E',
        },
        warning: {
          DEFAULT: '#FF9500',
          light: '#FFB340',
          dark: '#C77700',
        },
        info: {
          DEFAULT: '#007AFF',
        },
        // Health ring colors (iOS system colors)
        move: {
          DEFAULT: '#FF3B30',
          light: '#FF6961',
          dark: '#C41E1E',
        },
        train: {
          DEFAULT: '#34C759',
          light: '#6DD58C',
          dark: '#248A3D',
        },
        recover: {
          DEFAULT: '#007AFF',
          light: '#5AC8FA',
          dark: '#0051A8',
        },
        // iOS Text colors
        text: '#000000',
        textSecondary: 'rgba(60, 60, 67, 0.6)',
        textMuted: 'rgba(60, 60, 67, 0.3)',
        // iOS Backgrounds
        background: '#FFFFFF',
        surface: '#F2F2F7',
        surfaceSecondary: '#E5E5EA',
        border: '#C6C6C8',
        borderLight: '#E5E5EA',
        // Grouped table background
        grouped: '#F2F2F7',
      },
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', 'SF Pro Text', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        'large-title': ['34px', { lineHeight: '41px', fontWeight: '700' }],
        'title-1': ['28px', { lineHeight: '34px', fontWeight: '700' }],
        'title-2': ['22px', { lineHeight: '28px', fontWeight: '700' }],
        'title-3': ['20px', { lineHeight: '25px', fontWeight: '600' }],
        'headline': ['17px', { lineHeight: '22px', fontWeight: '600' }],
        'body': ['17px', { lineHeight: '22px', fontWeight: '400' }],
        'callout': ['16px', { lineHeight: '21px', fontWeight: '400' }],
        'subhead': ['15px', { lineHeight: '20px', fontWeight: '400' }],
        'footnote': ['13px', { lineHeight: '18px', fontWeight: '400' }],
        'caption-1': ['12px', { lineHeight: '16px', fontWeight: '400' }],
        'caption-2': ['11px', { lineHeight: '13px', fontWeight: '400' }],
      },
      borderRadius: {
        'ios': '10px',
        'ios-lg': '12px',
        'ios-xl': '16px',
      },
      boxShadow: {
        'ios-sm': '0 1px 3px rgba(0, 0, 0, 0.04)',
        'ios': '0 2px 8px rgba(0, 0, 0, 0.08)',
        'ios-lg': '0 4px 16px rgba(0, 0, 0, 0.12)',
      },
    },
  },
  plugins: [],
};
