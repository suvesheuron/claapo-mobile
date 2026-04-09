/**
 * TouchableScale - Animated touchable with scale effect
 * Provides premium feel on press interactions
 */
import React, { useRef } from 'react';
import { TouchableOpacity, Animated, StyleSheet } from 'react-native';

interface TouchableScaleProps {
  children: React.ReactNode;
  onPress?: () => void;
  activeScale?: number;
  duration?: number;
  useNativeDriver?: boolean;
  style?: any;
  disabled?: boolean;
}

export default function TouchableScale({
  children,
  onPress,
  activeScale = 0.95,
  duration = 150,
  useNativeDriver = true,
  style,
  disabled = false,
}: TouchableScaleProps) {
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    if (disabled) return;
    Animated.timing(scaleAnim, {
      toValue: activeScale,
      duration,
      useNativeDriver,
    }).start();
  };

  const handlePressOut = () => {
    if (disabled) return;
    Animated.timing(scaleAnim, {
      toValue: 1,
      duration,
      useNativeDriver,
    }).start();
  };

  return (
    <TouchableOpacity
      activeOpacity={1}
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={disabled}
      style={style}
    >
      <Animated.View style={[{ transform: [{ scale: scaleAnim }] }]}>
        {children}
      </Animated.View>
    </TouchableOpacity>
  );
}
