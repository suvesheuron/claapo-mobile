import React from 'react';
import { View, TouchableOpacity, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import { Colors, Spacing, Shadows } from '../../theme';

interface CardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  /** Use glass (frosted) style; default true for modern look */
  glass?: boolean;
}

const Card: React.FC<CardProps> = ({ children, style, onPress, glass = true }) => {
  const containerStyle = [
    styles.container,
    glass ? styles.glass : styles.solid,
    style,
  ];

  if (onPress) {
    return (
      <TouchableOpacity
        style={containerStyle}
        onPress={onPress}
        activeOpacity={0.8}
      >
        {children}
      </TouchableOpacity>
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
});

export default Card;
