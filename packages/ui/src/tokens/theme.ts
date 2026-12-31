/**
 * Squirrel — Mobile & Cross-Platform Design Tokens
 *
 * Mirror of `tokens.css` for React Native / mobile clients.
 * UX designers can update these token values without touching app logic.
 */

export const theme = {
  colors: {
    bg: '#0f1115',
    surface: '#171a21',
    surfaceElevated: '#20242e',
    border: '#2c3240',
    textPrimary: '#f5f7fa',
    textSecondary: '#a3adbf',
    accent: '#6c8cff',
    accentHover: '#839eff',
    danger: '#ff6b6b',
    success: '#38c172',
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
    md: 10,
    lg: 16,
    full: 9999,
  },
  typography: {
    fontFamily: {
      sans: 'System',
      mono: 'monospace',
    },
    size: {
      xs: 12,
      sm: 14,
      md: 16,
      lg: 20,
    },
    lineHeight: {
      base: 24,
    },
  },
} as const;

export type SquirrelTheme = typeof theme;
