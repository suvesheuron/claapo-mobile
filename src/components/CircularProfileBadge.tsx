/**
 * CircularProfileBadge - Circular progress ring for profile completion
 * Aligned with web frontend's ProfileCompletionBadge
 * Note: Uses View-based implementation to avoid react-native-svg dependency
 */
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors, Typography, Spacing } from '../theme';

interface CircularProfileBadgeProps {
  percentage: number;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CONFIG = {
  sm: { size: 60, strokeWidth: 6, fontSize: 14 },
  md: { size: 80, strokeWidth: 8, fontSize: 18 },
  lg: { size: 100, strokeWidth: 10, fontSize: 22 },
};

const STATUS_CONFIG = {
  excellent: { color: '#15803D', bg: '#DCFCE7', label: 'Excellent' },
  good: { color: '#166534', bg: '#D1FAE5', label: 'Good' },
  fair: { color: '#A16207', bg: '#FEF9C3', label: 'Fair' },
  incomplete: { color: '#991B1B', bg: '#FEE2E2', label: 'Incomplete' },
};

function getStatus(percentage: number) {
  if (percentage >= 90) return STATUS_CONFIG.excellent;
  if (percentage >= 70) return STATUS_CONFIG.good;
  if (percentage >= 50) return STATUS_CONFIG.fair;
  return STATUS_CONFIG.incomplete;
}

export default function CircularProfileBadge({
  percentage,
  size = 'md',
}: CircularProfileBadgeProps) {
  const config = SIZE_CONFIG[size];
  const status = getStatus(percentage);
  
  const radius = (config.size - config.strokeWidth * 2) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;

  return (
    <View style={[styles.container, { width: config.size, height: config.size }]}>
      {/* Circular Progress Ring using SVG-like approach with border */}
      <View style={styles.ringContainer}>
        {/* Background ring */}
        <View
          style={[
            styles.ring,
            {
              width: config.size,
              height: config.size,
              borderRadius: config.size / 2,
              borderWidth: config.strokeWidth,
              borderColor: Colors.borderLight,
            },
          ]}
        />
        {/* Progress ring - using rotation to simulate progress */}
        <View
          style={[
            styles.progressRing,
            {
              width: config.size,
              height: config.size,
              borderRadius: config.size / 2,
              borderWidth: config.strokeWidth,
              borderColor: 'transparent',
              borderTopColor: status.color,
              borderRightColor: percentage > 50 ? status.color : 'transparent',
              borderBottomColor: percentage > 75 ? status.color : 'transparent',
              borderLeftColor: percentage > 25 ? status.color : 'transparent',
              transform: [{ rotate: '-45deg' }],
            },
          ]}
        />
      </View>
      
      {/* Center Content */}
      <View style={styles.centerContent}>
        <Text style={[styles.percentageText, { fontSize: config.fontSize, color: status.color }]}>
          {percentage}%
        </Text>
      </View>
      
      {/* Status Label */}
      <View style={[styles.labelContainer, { backgroundColor: status.bg }]}>
        <Text style={[styles.labelText, { color: status.color }]}>
          {status.label}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringContainer: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
  },
  progressRing: {
    position: 'absolute',
  },
  centerContent: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  percentageText: {
    fontWeight: '700',
  },
  labelContainer: {
    position: 'absolute',
    bottom: -24,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: Spacing.borderRadiusFull,
  },
  labelText: {
    fontSize: 11,
    fontWeight: '600',
  },
});
