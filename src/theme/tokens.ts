// Sleek monochrome black & grey design tokens for AttendIt (Dark & Light themes).

export interface ThemeColors {
  bg: string;
  bgSubtle: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  borderStrong: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  primary: string;
  primarySoft: string;
  primaryText: string;
  present: string;
  presentSoft: string;
  absent: string;
  absentSoft: string;
  leave: string;
  leaveSoft: string;
  cancelled: string;
  cancelledSoft: string;
  warning: string;
  warningSoft: string;
  info: string;
  infoSoft: string;
  heatmapEmpty: string;
}

export const DARK_COLORS: ThemeColors = {
  bg: '#09090B',
  bgSubtle: '#141417',
  surface: '#111114',
  surfaceElevated: '#18181B',
  border: '#27272A',
  borderStrong: '#3F3F46',
  text: '#FAFAFA',
  textSecondary: '#D4D4D8',
  textMuted: '#A1A1AA',
  primary: '#FAFAFA',
  primarySoft: '#27272A',
  primaryText: '#09090B',
  present: '#E4E4E7',
  presentSoft: '#222226',
  absent: '#71717A',
  absentSoft: '#1B1B1F',
  leave: '#A1A1AA',
  leaveSoft: '#202024',
  cancelled: '#52525B',
  cancelledSoft: '#18181B',
  warning: '#D4D4D8',
  warningSoft: '#242429',
  info: '#A1A1AA',
  infoSoft: '#1F1F23',
  heatmapEmpty: '#18181B',
};

export const LIGHT_COLORS: ThemeColors = {
  bg: '#F4F4F5',
  bgSubtle: '#E4E4E7',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  border: '#E4E4E7',
  borderStrong: '#D4D4D8',
  text: '#09090B',
  textSecondary: '#3F3F46',
  textMuted: '#71717A',
  primary: '#18181B',
  primarySoft: '#E4E4E7',
  primaryText: '#FAFAFA',
  present: '#18181B',
  presentSoft: '#E4E4E7',
  absent: '#52525B',
  absentSoft: '#F4F4F5',
  leave: '#71717A',
  leaveSoft: '#F4F4F5',
  cancelled: '#A1A1AA',
  cancelledSoft: '#F4F4F5',
  warning: '#3F3F46',
  warningSoft: '#E4E4E7',
  info: '#52525B',
  infoSoft: '#F4F4F5',
  heatmapEmpty: '#E4E4E7',
};

export const SUBJECT_PALETTE = [
  '#FAFAFA',
  '#D4D4D8',
  '#A1A1AA',
  '#71717A',
  '#52525B',
  '#E4E4E7',
  '#B4B4BC',
  '#8E8E98',
];

export const RADIUS = {
  sm: 6,
  md: 10,
  lg: 14,
  xl: 18,
  full: 999,
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
};
