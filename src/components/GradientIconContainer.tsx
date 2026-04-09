/**
 * GradientIconContainer - Premium gradient background for icons
 * Used in stat cards, feature cards, and action buttons
 */
import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Colors } from '../theme';

type GradientType = 'primary' | 'success' | 'warning' | 'error' | 'brand' | 'sunset' | 'ocean';

interface GradientIconContainerProps {
  children: React.ReactNode;
  gradient?: GradientType;
  size?: 'sm' | 'md' | 'lg';
  style?: any;
}

const SIZE_CONFIG = {
  sm: { size: 36, iconSize: 18 },
  md: { size: 48, iconSize: 24 },
  lg: { size: 56, iconSize: 28 },
};

const GRADIENT_COLORS: Record<GradientType, string[]> = {
  primary: Colors.gradients.primary,
  success: Colors.gradients.success,
  warning: Colors.gradients.warning,
  error: Colors.gradients.error,
  brand: Colors.gradients.brand,
  sunset: Colors.gradients.sunset,
  ocean: Colors.gradients.ocean,
};

export default function GradientIconContainer({
  children,
  gradient = 'primary',
  size = 'md',
  style,
}: GradientIconContainerProps) {
  const config = SIZE_CONFIG[size];
  const gradientColors = GRADIENT_COLORS[gradient];

  return (
    <View
      style={[
        styles.container,
        {
          width: config.size,
          height: config.size,
          borderRadius: config.size / 2,
        },
        // Simulate gradient with background color (first color)
        // For real gradients, use expo-linear-gradient
        { backgroundColor: gradientColors[0] },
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
    // Shadow for depth
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
});
