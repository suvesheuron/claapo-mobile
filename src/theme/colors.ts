/**
 * Claapo Design System - Premium polished theme.
 * Primary: #3B5BDB (indigo), Accent: #F59E0B (amber), Success: #10B981, Error: #EF4444
 * Enhanced for visual hierarchy, depth, and premium feel.
 */
export const Colors = {
  // Primary palette - vibrant indigo with depth
  primary: '#3B5BDB',
  primaryDark: '#363FC7',
  primaryDarker: '#2E35A3',
  primaryLight: '#EEF2FF',
  primaryLighter: '#DBEAFE',
  primarySubtle: '#C7D2FE',
  
  // Accent palette - warm amber for highlights and CTAs
  accent: '#F59E0B',
  accentDark: '#D97706',
  accentLight: '#FEF3C7',
  accentSubtle: '#FDE68A',
  
  // Background hierarchy - subtle greys for depth
  background: '#F8FAFC',
  backgroundAlt: '#F1F5F9',
  backgroundElevated: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceMuted: '#F8FAFC',
  surfaceHighlight: '#FEFEFE',
  
  // Text hierarchy - clear contrast
  text: '#1E293B',
  textSecondary: '#475569',
  textTertiary: '#94A3B8',
  textDisabled: '#CBD5E1',
  textInverse: '#FFFFFF',
  
  // Border hierarchy
  border: '#E2E8F0',
  borderLight: '#F1F5F9',
  borderFocus: '#3B5BDB',
  
  // Semantic colors - refined for better recognition
  error: '#EF4444',
  errorDark: '#DC2626',
  errorLight: '#FEE2E2',
  errorSubtle: '#FEF2F2',
  success: '#10B981',
  successDark: '#059669',
  successLight: '#D1FAE5',
  successSubtle: '#ECFDF5',
  warning: '#F59E0B',
  warningDark: '#D97706',
  warningLight: '#FEF3C7',
  warningSubtle: '#FFFBEB',
  info: '#3B5BDB',
  infoDark: '#363FC7',
  infoLight: '#EEF2FF',
  infoSubtle: '#E0E7FF',
  
  // Premium gradient palette - refined for modern look
  gradients: {
    primary: ['#3B5BDB', '#6366F1'] as const,
    primaryVertical: ['#4F7CFF', '#3B5BDB'] as const,
    success: ['#10B981', '#059669'] as const,
    warning: ['#F59E0B', '#D97706'] as const,
    error: ['#EF4444', '#DC2626'] as const,
    brand: ['#6366F1', '#8B5CF6'] as const,
    sunset: ['#F59E0B', '#EF4444'] as const,
    ocean: ['#3B5BDB', '#06B6D4'] as const,
    premium: ['#6366F1', '#A855F7'] as const,
  },
  
  // Status colors - polished with border emphasis
  status: {
    pending: { bg: '#FFFBEB', text: '#B45309', border: '#FDE68A', dot: '#F59E0B' },
    accepted: { bg: '#ECFDF5', text: '#047857', border: '#6EE7B7', dot: '#10B981' },
    locked: { bg: '#EEF2FF', text: '#3730A3', border: '#C7D2FE', dot: '#6366F1' },
    declined: { bg: '#FEF2F2', text: '#B91C1C', border: '#FECACA', dot: '#EF4444' },
    completed: { bg: '#E0E7FF', text: '#3730A3', border: '#C7D2FE', dot: '#6366F1' },
    cancelled: { bg: '#F8FAFC', text: '#64748B', border: '#E2E8F0', dot: '#94A3B8' },
  },
  
  // Glass theme (frosted glass, same brand palette)
  glass: 'rgba(255, 255, 255, 0.85)',
  glassBorder: 'rgba(255, 255, 255, 0.6)',
  glassDark: 'rgba(248, 250, 252, 0.9)',
  glassPrimary: 'rgba(59, 91, 219, 0.08)',
  glassTabBar: 'rgba(255, 255, 255, 0.92)',
  glassCard: 'rgba(255, 255, 255, 0.75)',
  glassOverlay: 'rgba(30, 41, 59, 0.4)',
  overlay: 'rgba(30, 41, 59, 0.5)',
  
  // Chat specific
  chatOutgoing: '#EEF2FF',
  chatIncoming: '#FFFFFF',
  chatBg: '#F1F5F9',
  
  statusPending: '#B45309',
  statusPendingBg: '#FFFBEB',
  statusAccepted: '#10B981',
  statusAcceptedBg: '#ECFDF5',
  statusDeclined: '#EF4444',
  statusDeclinedBg: '#FEF2F2',
  statusCompleted: '#3B5BDB',
  statusCompletedBg: '#EEF2FF',
  statusCancelled: '#64748B',
  statusCancelledBg: '#F8FAFC',
  statusLocked: '#3B5BDB',
  statusLockedBg: '#EEF2FF',

  dashboardGradientStart: '#3B5BDB',
  dashboardGradientEnd: '#6366F1',
  dashboardAccent: '#F59E0B',
  cardGlow: 'rgba(59, 91, 219, 0.08)',
  chipBackground: '#EEF2FF',
  chipText: '#3B5BDB',
  glassOverlayStrong: 'rgba(30, 41, 59, 0.6)',
  shadowPrimary: 'rgba(59, 91, 219, 0.25)',
  accentGradient: ['#F59E0B', '#D97706'] as const,
  successGradient: ['#10B981', '#059669'] as const,
  infoGradient: ['#3B5BDB', '#6366F1'] as const,
};
