import React from 'react';
import { View, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import { Colors, Spacing, Shadows } from '../../theme';
import TouchableScale from '../TouchableScale';

interface CardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  /** Use glass (frosted) style; default true for modern look */
  glass?: boolean;
  /** Elevated variant with stronger shadow */
  elevated?: boolean;
}

const Card: React.FC<CardProps> = ({ children, style, onPress, glass = true, elevated = false }) => {
  const containerStyle = [
    styles.container,
    glass ? styles.glass : styles.solid,
    elevated && styles.elevated,
    elevated && styles.shadowElevated,
    style,
  ];

  if (onPress) {
    return (
      <TouchableScale activeScale={0.97} duration={100} onPress={onPress}>
        <View style={containerStyle}>
          {children}
        </View>
      </TouchableScale>
    );
  }

  return <View style={containerStyle}>{children}</View>;
};

const styles = StyleSheet.create({
  container: {
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.cardPadding,
  },
  glass: {
    backgroundColor: Colors.glassCard,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    ...Shadows.glass,
  },
  solid: {
    backgroundColor: Colors.surface,
    ...Shadows.md,
  },
  elevated: {
    borderRadius: Spacing.borderRadiusLg + 4,
    padding: Spacing.lg,
  },
  shadowElevated: {
    ...Shadows.lg,
  },
});

export default Card;
