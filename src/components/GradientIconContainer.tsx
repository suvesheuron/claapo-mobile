/**
 * GradientIconContainer - Premium gradient background for icons.
 * Used in stat cards, feature cards, and action buttons.
 */
import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Colors, Shadows } from '../theme';

type GradientType = 'primary' | 'success' | 'warning' | 'error' | 'brand' | 'sunset' | 'ocean' | 'premium';

interface GradientIconContainerProps {
  children: React.ReactNode;
  gradient?: GradientType;
  size?: 'sm' | 'md' | 'lg';
  style?: any;
}

const SIZE_CONFIG = {
  sm: { size: 28, iconSize: 14 },
  md: { size: 36, iconSize: 18 },
  lg: { size: 44, iconSize: 22 },
};

const GRADIENT_STYLES: Record<GradientType, any> = {
  primary: { backgroundColor: Colors.gradients.primary[0], ...Shadows.md, shadowColor: Colors.primary },
  success: { backgroundColor: Colors.gradients.success[0], ...Shadows.md, shadowColor: Colors.success },
  warning: { backgroundColor: Colors.gradients.warning[0], ...Shadows.md, shadowColor: Colors.warning },
  error: { backgroundColor: Colors.gradients.error[0], ...Shadows.md, shadowColor: Colors.error },
  brand: { backgroundColor: Colors.gradients.brand[0], ...Shadows.md, shadowColor: Colors.gradients.brand[0] },
  sunset: { backgroundColor: Colors.gradients.sunset[0], ...Shadows.md, shadowColor: Colors.warning },
  ocean: { backgroundColor: Colors.gradients.ocean[0], ...Shadows.md, shadowColor: Colors.primary },
  premium: { backgroundColor: Colors.gradients.premium[0], ...Shadows.md, shadowColor: Colors.gradients.premium[0] },
};

export default function GradientIconContainer({
  children,
  gradient = 'primary',
  size = 'md',
  style,
}: GradientIconContainerProps) {
  const config = SIZE_CONFIG[size];
  const gradientStyle = GRADIENT_STYLES[gradient];

  return (
    <View
      style={[
        styles.container,
        {
          width: config.size,
          height: config.size,
          borderRadius: Math.round(config.size / 2),
        },
        gradientStyle,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
