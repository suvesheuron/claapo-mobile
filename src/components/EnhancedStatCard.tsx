/**
 * EnhancedStatCard - Premium stat card with gradient icon
 * Aligned with modern design systems
 */
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, Shadows } from '../theme';
import Card from './ui/Card';
import GradientIconContainer from './GradientIconContainer';

type StatCardVariant = 'default' | 'trend' | 'compact';

interface EnhancedStatCardProps {
  label: string;
  value: string | number;
  icon: keyof typeof Ionicons.glyphMap;
  gradient?: 'primary' | 'success' | 'warning' | 'error' | 'brand' | 'sunset' | 'ocean';
  trend?: {
    value: number;
    label?: string;
  };
  variant?: StatCardVariant;
  onPress?: () => void;
}

export default function EnhancedStatCard({
  label,
  value,
  icon,
  gradient = 'primary',
  trend,
  variant = 'default',
  onPress,
}: EnhancedStatCardProps) {
  if (variant === 'compact') {
    return (
      <Card style={styles.compactCard} onPress={onPress}>
        <View style={styles.compactContent}>
          <GradientIconContainer gradient={gradient} size="sm">
            <Ionicons name={icon} size={18} color={Colors.surface} />
          </GradientIconContainer>
          <View style={styles.compactText}>
            <Text style={styles.compactValue}>{value}</Text>
            <Text style={styles.compactLabel}>{label}</Text>
          </View>
        </View>
      </Card>
    );
  }

  return (
    <Card style={styles.card} onPress={onPress}>
      <View style={styles.header}>
        <GradientIconContainer gradient={gradient} size="md">
          <Ionicons name={icon} size={24} color={Colors.surface} />
        </GradientIconContainer>
        {trend && (
          <View style={[styles.trendBadge, trend.value >= 0 ? styles.trendPositive : styles.trendNegative]}>
            <Ionicons
              name={trend.value >= 0 ? 'trending-up' : 'trending-down'}
              size={14}
              color={trend.value >= 0 ? Colors.success : Colors.error}
            />
            <Text style={[styles.trendText, trend.value >= 0 ? styles.trendTextPositive : styles.trendTextNegative]}>
              {Math.abs(trend.value)}%
            </Text>
          </View>
        )}
      </View>
      
      <Text style={styles.value}>{value}</Text>
      {trend?.label && <Text style={styles.trendLabel}>{trend.label}</Text>}
      <Text style={styles.label}>{label}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.lg,
    ...Shadows.md,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  trendBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: Spacing.borderRadiusFull,
    gap: 2,
  },
  trendPositive: {
    backgroundColor: Colors.successLight,
  },
  trendNegative: {
    backgroundColor: Colors.errorLight,
  },
  trendText: {
    fontSize: 11,
    fontWeight: '600',
  },
  trendTextPositive: {
    color: Colors.success,
  },
  trendTextNegative: {
    color: Colors.error,
  },
  value: {
    ...Typography.h1,
    color: Colors.text,
    fontSize: 28,
    fontWeight: '700',
    marginBottom: 2,
  },
  trendLabel: {
    ...Typography.small,
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
  },
  label: {
    ...Typography.caption,
    color: Colors.textTertiary,
    fontWeight: '500',
  },
  compactCard: {
    padding: Spacing.sm,
    flex: 1,
    minWidth: 0,
  },
  compactContent: {
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    flex: 1,
  },
  compactText: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactValue: {
    ...Typography.h2,
    color: Colors.text,
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 26,
  },
  compactLabel: {
    ...Typography.small,
    color: Colors.textTertiary,
    textAlign: 'center',
    fontSize: 10,
    lineHeight: 13,
    fontWeight: '500',
  },
});
