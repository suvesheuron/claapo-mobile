/**
 * Claapo design system — aligned with crewcall-frontend (index.css).
 * Primary: #3B5BDB, Accent: #F4C430, Success: #22C55E, Error: #F40F02, Surface: #F3F4F6
 * Glass theme: semi-transparent surfaces for Apple-like frosted glass look.
 */
export const Colors = {
  primary: '#3B5BDB',
  primaryDark: '#2F4AC2',
  primaryDarker: '#253D99',
  primaryLight: '#EEF2FF',
  primaryLighter: '#E0E7FF',
  accent: '#F4C430',
  accentDark: '#D97706',
  accentLight: '#FEF3C7',
  background: '#F3F4F6',
  surface: '#FFFFFF',
  surfaceMuted: '#F9FAFB',
  text: '#171717',
  textSecondary: '#667781',
  textTertiary: '#8696A0',
  border: '#E5E7EB',
  borderLight: '#F3F4F6',
  error: '#F40F02',
  errorLight: '#FEE2E2',
  success: '#22C55E',
  successLight: '#DCFCE7',
  warning: '#D97706',
  warningLight: '#FEF3C7',
  info: '#3B5BDB',
  infoLight: '#EEF2FF',
  
  // ✅ NEW: Gradient colors for premium look
  gradients: {
    primary: ['#3B5BDB', '#2F4AC2'],
    success: ['#22C55E', '#16A34A'],
    warning: ['#F4C430', '#D97706'],
    error: ['#F40F02', '#DC2626'],
    brand: ['#3B5BDB', '#7C3AED'],
    sunset: ['#F4C430', '#F40F02'],
    ocean: ['#3B5BDB', '#06B6D4'],
  },
  
  // ✅ NEW: Semantic status colors with better contrast
  status: {
    pending: { bg: '#FEF3C7', text: '#92400E', border: '#FCD34D' },
    accepted: { bg: '#DBEAFE', text: '#1E40AF', border: '#93C5FD' },
    locked: { bg: '#C7D2FE', text: '#3730A3', border: '#818CF8' },
    declined: { bg: '#FEE2E2', text: '#991B1B', border: '#FECACA' },
    completed: { bg: '#D1FAE5', text: '#065F46', border: '#6EE7B7' },
    cancelled: { bg: '#F3F4F6', text: '#374151', border: '#D1D5DB' },
  },
  
  // Glass theme (light frosted glass, same brand palette)
  glass: 'rgba(255, 255, 255, 0.72)',
  glassBorder: 'rgba(255, 255, 255, 0.45)',
  glassDark: 'rgba(243, 244, 246, 0.85)',
  glassPrimary: 'rgba(59, 91, 219, 0.12)',
  glassTabBar: 'rgba(255, 255, 255, 0.82)',
  glassCard: 'rgba(255, 255, 255, 0.65)',
  overlay: 'rgba(0, 0, 0, 0.25)',
  // Chat specific
  chatOutgoing: '#EEF2FF',
  chatIncoming: '#FFFFFF',
  chatBg: '#F3F4F6',
  // Status colors (brand-aligned)
  statusPending: '#92400E',
  statusPendingBg: '#FEF9E6',
  statusAccepted: '#22C55E',
  statusAcceptedBg: '#DCFCE7',
  statusDeclined: '#F40F02',
  statusDeclinedBg: '#FEE2E2',
  statusCompleted: '#3B5BDB',
  statusCompletedBg: '#EEF2FF',
  statusCancelled: '#6B7280',
  statusCancelledBg: '#F3F4F6',
  statusLocked: '#3B5BDB',
  statusLockedBg: '#EEF2FF',
};
