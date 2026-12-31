/**
 * Squirrel — Mobile & Cross-Platform Design Tokens
 *
 * Mirror of `tokens.css` for React Native / mobile clients.
 * UX designers can update these token values without touching app logic.
 */

export const theme = {
  colors: {
    bg: '#ffffff',
    sidebarBg: '#f7f7f5',
    surface: '#ffffff',
    surfaceSubtle: '#fbfbfa',
    surfaceHover: '#efefec',
    surfaceActive: '#e8e8e4',
    border: '#e6e6e2',
    borderStrong: '#d3d3cd',
    textPrimary: '#37352f',
    textSecondary: '#6b6a65',
    textMuted: '#9b9a95',
    accent: '#2383e2',
    accentHover: '#1a6ec4',
    accentSoft: '#e7f3fe',
    danger: '#eb5757',
    dangerSoft: '#fdecec',
    success: '#0f7b6c',
    successSoft: '#e6f4f1',
    reel: '#c4327a',
    reelSoft: '#fcebf3',
    web: '#2383e2',
    webSoft: '#e7f3fe',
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
    sm: 4,
    md: 6,
    lg: 10,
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
      md: 15,
      lg: 20,
      xl: 26,
    },
    lineHeight: {
      base: 22,
    },
  },
} as const;

export type SquirrelTheme = typeof theme;
