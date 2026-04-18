import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors, Spacing } from '../../theme';

type BadgeVariant = 'primary' | 'success' | 'warning' | 'error' | 'neutral' | 'info';
type BadgeSize = 'sm' | 'md';

interface BadgeProps {
  text: string;
  variant?: BadgeVariant;
  size?: BadgeSize;
}

const variantColors: Record<BadgeVariant, { bg: string; text: string; border: string }> = {
  primary: { bg: Colors.primaryLight, text: Colors.primary, border: Colors.primarySubtle },
  success: { bg: Colors.successLight, text: Colors.success, border: Colors.success },
  warning: { bg: Colors.warningLight, text: Colors.warning, border: Colors.warning },
  error: { bg: Colors.errorLight, text: Colors.error, border: Colors.error },
  neutral: { bg: Colors.borderLight, text: Colors.textSecondary, border: Colors.border },
  info: { bg: Colors.infoLight, text: Colors.info, border: Colors.info },
};

const Badge: React.FC<BadgeProps> = ({
  text,
  variant = 'primary',
  size = 'md',
}) => {
  const colors = variantColors[variant];

  return (
    <View
      style={[
        styles.container,
        size === 'sm' ? styles.sm : styles.md,
        { backgroundColor: colors.bg, borderColor: colors.border, borderWidth: 0.5 },
      ]}
    >
      <Text
        style={[
          styles.text,
          size === 'sm' ? styles.textSm : styles.textMd,
          { color: colors.text },
        ]}
      >
        {text}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignSelf: 'flex-start',
    borderRadius: Spacing.borderRadiusFull,
  },
  sm: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
  },
  md: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  text: {
    fontWeight: '600',
  },
  textSm: {
    fontSize: 10,
    lineHeight: 14,
  },
  textMd: {
    fontSize: 12,
    lineHeight: 16,
  },
});

export default Badge;
