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
        // GetFit - light: green, dark: lime (#d6fe51)
        primary: {
          DEFAULT: '#16a34a',
          light: '#22c55e',
          dark: '#d6fe51',
        },
        secondary: {
          DEFAULT: '#0d9488',
          light: '#14b8a6',
          dark: '#d6fe51',
        },
        accent: {
          DEFAULT: '#16a34a',
          dark: '#d6fe51',
        },
        // Status colors
        success: {
          DEFAULT: '#16a34a',
          light: '#22c55e',
          dark: '#15803d',
        },
        danger: {
          DEFAULT: '#ef4444',
          light: '#f87171',
          dark: '#dc2626',
        },
        warning: {
          DEFAULT: '#f59e0b',
          light: '#fbbf24',
          dark: '#d97706',
        },
        info: {
          DEFAULT: '#0ea5e9',
        },
        // Health ring colors
        move: {
          DEFAULT: '#ef4444',
          light: '#f87171',
          dark: '#dc2626',
        },
        train: {
          DEFAULT: '#16a34a',
          light: '#22c55e',
          dark: '#15803d',
        },
        recover: {
          DEFAULT: '#0ea5e9',
          light: '#38bdf8',
          dark: '#0284c7',
        },
        // Text colors
        text: '#0f172a',
        textSecondary: 'rgba(15, 23, 42, 0.7)',
        textMuted: 'rgba(15, 23, 42, 0.5)',
        // Backgrounds
        background: '#FFFFFF',
        surface: '#F5F7F4',
        surfaceSecondary: '#e5e7eb',
        border: '#d1d5db',
        borderLight: '#e5e7eb',
        grouped: '#F5F7F4',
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
        '2xl': '16px',
        '3xl': '24px',
        'pill': '9999px',
      },
      boxShadow: {
        'ios-sm': '0 1px 3px rgba(0, 0, 0, 0.04)',
        'ios': '0 2px 8px rgba(0, 0, 0, 0.08)',
        'ios-lg': '0 4px 16px rgba(0, 0, 0, 0.12)',
        'glow': '0 0 20px rgba(214, 254, 81, 0.3)',
        'glow-green': '0 0 20px rgba(22, 163, 74, 0.25)',
      },
    },
  },
  plugins: [],
};
