/**
 * Squirrel — Mobile & Cross-Platform Design Tokens (Acorn & Paper)
 *
 * Mirror of `tokens.css` for React Native / mobile clients.
 */

export const theme = {
  colors: {
    bgCanvas: '#faf7f2',
    bgSidebar: '#f3ede2',
    bgSurface: '#fdfbf7',
    bgHover: '#eae1d3',
    border: '#e4dac9',
    borderStrong: '#d4c6b0',
    textPrimary: '#2c221e',
    textSecondary: '#7a6b61',
    textMuted: '#9c8c80',
    accent: '#b36234',
    accentHover: '#9a5128',
    accentSoft: '#f3e4d8',
    danger: '#a63d2f',
    dangerSoft: '#f7e6e3',
    success: '#4a6b52',
    successSoft: '#e6eee7',
    warning: '#9c6b1f',
    warningSoft: '#f8eed9',
    reel: '#8f3f4e',
    reelSoft: '#f4e5e8',
    web: '#4d6473',
    webSoft: '#e6edf2',
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    xxl: 32,
  },
  radii: {
    sm: 6,
    md: 8,
    lg: 10,
    full: 9999,
  },
  typography: {
    fontFamily: {
      serif: 'Georgia',
      sans: 'System',
      mono: 'monospace',
    },
    size: {
      xs: 12,
      sm: 14,
      md: 15,
      lg: 20,
      xl: 28,
    },
    lineHeight: {
      base: 24,
    },
  },
} as const;

export type SquirrelTheme = typeof theme;
