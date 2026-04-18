/**
 * Enhanced shadows for visual hierarchy and depth.
 * Premium feel with subtle color tinting.
 */
export const Shadows = {
  // Subtle - for cards on same elevation
  sm: {
    shadowColor: 'rgba(0, 0, 0, 0.04)',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 1,
    shadowRadius: 3,
    elevation: 1,
  },
  // Default - for interactive elements and cards
  md: {
    shadowColor: 'rgba(0, 0, 0, 0.07)',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 3,
  },
  // Elevated - for floating elements, modals
  lg: {
    shadowColor: 'rgba(0, 0, 0, 0.1)',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 1,
    shadowRadius: 16,
    elevation: 6,
  },
  // Floating - for FABs, dropdowns
  xl: {
    shadowColor: 'rgba(59, 91, 219, 0.15)',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 1,
    shadowRadius: 20,
    elevation: 10,
  },
  // Prominent - for emphasized elements
  xxl: {
    shadowColor: 'rgba(59, 91, 219, 0.2)',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 1,
    shadowRadius: 32,
    elevation: 14,
  },
  // Glass effect - subtle brand tint
  glass: {
    shadowColor: 'rgba(59, 91, 219, 0.06)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 2,
  },
  // Inner - for pressed states
  inner: {
    shadowColor: 'rgba(0, 0, 0, 0.06)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 1,
  },
} as const;
