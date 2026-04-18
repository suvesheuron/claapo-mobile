import React from 'react';
import {
  Text,
  ActivityIndicator,
  StyleSheet,
  ViewStyle,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, Shadows } from '../../theme';
import TouchableScale from '../TouchableScale';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  loading?: boolean;
  disabled?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  size?: ButtonSize;
  fullWidth?: boolean;
  style?: ViewStyle;
}

const variantTextColors: Record<ButtonVariant, string> = {
  primary: Colors.textInverse,
  secondary: Colors.primary,
  outline: Colors.primary,
  danger: Colors.textInverse,
  ghost: Colors.primary,
};

const Button: React.FC<ButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  icon,
  size = 'md',
  fullWidth = false,
  style,
}) => {
  const isDisabled = disabled || loading;

  const containerStyle: ViewStyle[] = [
    styles.base,
    variantContainerStyles[variant],
    sizeStyles[size],
    fullWidth ? styles.fullWidth : undefined,
    isDisabled ? styles.disabled : undefined,
    style,
  ].filter(Boolean) as ViewStyle[];

  const iconColor = variantTextColors[variant];
  const indicatorColor =
    variant === 'primary' || variant === 'danger' ? Colors.textInverse : Colors.primary;

  return (
    <TouchableScale
      activeScale={0.96}
      duration={100}
      style={containerStyle}
      onPress={onPress}
      disabled={isDisabled}
    >
      {loading ? (
        <ActivityIndicator color={indicatorColor} size="small" />
      ) : (
        <>
          {icon && (
            <Ionicons
              name={icon}
              size={size === 'sm' ? 14 : size === 'lg' ? 20 : 16}
              color={isDisabled ? Colors.textTertiary : iconColor}
              style={styles.icon}
            />
          )}
          <Text
            style={[
              styles.text,
              variantTextStyles[variant],
              sizeTextStyles[size],
              isDisabled ? styles.textDisabled : undefined,
            ]}
          >
            {title}
          </Text>
        </>
      )}
    </TouchableScale>
  );
};

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Spacing.borderRadius,
    ...Shadows.sm,
  },
  fullWidth: {
    width: '100%',
  },
  disabled: {
    opacity: 0.5,
  },
  text: {
    fontWeight: '600',
  },
  textDisabled: {
    color: Colors.textTertiary,
  },
  icon: {
    marginRight: Spacing.xs,
  },
});

const variantContainerStyles = StyleSheet.create({
  primary: {
    backgroundColor: Colors.primary,
  },
  secondary: {
    backgroundColor: Colors.primarySubtle,
  },
  outline: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: Colors.primary,
  },
  danger: {
    backgroundColor: Colors.error,
  },
  ghost: {
    backgroundColor: 'transparent',
    shadowColor: 'transparent',
    elevation: 0,
  },
});

const variantTextStyles = StyleSheet.create({
  primary: {
    color: Colors.textInverse,
  },
  secondary: {
    color: Colors.primary,
  },
  outline: {
    color: Colors.primary,
  },
  danger: {
    color: Colors.textInverse,
  },
  ghost: {
    color: Colors.primary,
  },
});

const sizeStyles = StyleSheet.create({
  sm: {
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    minHeight: 34,
  },
  md: {
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    minHeight: 42,
  },
  lg: {
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.xl,
    minHeight: 48,
  },
});

const sizeTextStyles = StyleSheet.create({
  sm: {
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  md: {
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
  },
  lg: {
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 22,
  },
});

export default Button;
