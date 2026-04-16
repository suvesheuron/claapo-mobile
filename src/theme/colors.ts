/**
 * Claapo design system.
 * Primary: #3678F1, Accent: #F4C430, Success: #22C55E, Error: #F40F02, Light Grey: #F3F4F6
 * Glass theme: semi-transparent surfaces for Apple-like frosted glass look.
 */
export const Colors = {
  primary: '#3678F1',
  primaryDark: '#2E67CF',
  primaryDarker: '#2655AA',
  primaryLight: '#E8F0FE',
  primaryLighter: '#DCE8FD',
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
    primary: ['#3678F1', '#2E67CF'],
    success: ['#22C55E', '#16A34A'],
    warning: ['#F4C430', '#D97706'],
    error: ['#F40F02', '#DC2626'],
    brand: ['#3678F1', '#7C3AED'],
    sunset: ['#F4C430', '#F40F02'],
    ocean: ['#3678F1', '#06B6D4'],
  },
  
  // ✅ NEW: Semantic status colors with better contrast
  status: {
    pending: { bg: '#FEF3C7', text: '#92400E', border: '#FCD34D' },
    accepted: { bg: '#E8F0FE', text: '#2655AA', border: '#8DB2FA' },
    locked: { bg: '#DCE8FD', text: '#2655AA', border: '#6C9AF6' },
    declined: { bg: '#FEE2E2', text: '#991B1B', border: '#FECACA' },
    completed: { bg: '#D1FAE5', text: '#065F46', border: '#6EE7B7' },
    cancelled: { bg: '#F3F4F6', text: '#374151', border: '#D1D5DB' },
  },
  
  // Glass theme (light frosted glass, same brand palette)
  glass: 'rgba(255, 255, 255, 0.72)',
  glassBorder: 'rgba(255, 255, 255, 0.45)',
  glassDark: 'rgba(243, 244, 246, 0.85)',
  glassPrimary: 'rgba(54, 120, 241, 0.12)',
  glassTabBar: 'rgba(255, 255, 255, 0.82)',
  glassCard: 'rgba(255, 255, 255, 0.65)',
  overlay: 'rgba(0, 0, 0, 0.25)',
  // Chat specific
  chatOutgoing: '#E8F0FE',
  chatIncoming: '#FFFFFF',
  chatBg: '#F3F4F6',
  // Status colors (brand-aligned)
  statusPending: '#92400E',
  statusPendingBg: '#FEF9E6',
  statusAccepted: '#22C55E',
  statusAcceptedBg: '#DCFCE7',
  statusDeclined: '#F40F02',
  statusDeclinedBg: '#FEE2E2',
  statusCompleted: '#3678F1',
  statusCompletedBg: '#E8F0FE',
  statusCancelled: '#6B7280',
  statusCancelledBg: '#F3F4F6',
  statusLocked: '#3678F1',
  statusLockedBg: '#E8F0FE',
};
