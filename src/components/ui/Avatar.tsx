import React from 'react';
import { View, Text, StyleSheet, ImageStyle, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { Colors } from '../../theme';

type AvatarSize = 'sm' | 'md' | 'lg';

interface AvatarProps {
  src?: string;
  name?: string;
  size?: AvatarSize;
  style?: ViewStyle | ImageStyle;
}

const sizeMap: Record<AvatarSize, number> = {
  sm: 32,
  md: 44,
  lg: 64,
};

const fontSizeMap: Record<AvatarSize, number> = {
  sm: 12,
  md: 16,
  lg: 24,
};

const avatarColors = [
  '#3B5BDB',
  '#E64980',
  '#0CA678',
  '#F76707',
  '#7048E8',
  '#1098AD',
  '#D6336C',
  '#37B24D',
  '#F59F00',
  '#4263EB',
];

function getColorFromName(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return avatarColors[Math.abs(hash) % avatarColors.length];
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) {
    return parts[0].charAt(0).toUpperCase();
  }
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
}

const Avatar: React.FC<AvatarProps> = ({
  src,
  name = '',
  size = 'md',
  style,
}) => {
  const dimension = sizeMap[size];
  const fontSize = fontSizeMap[size];

  if (src) {
    return (
      <Image
        source={{ uri: src }}
        style={[
          {
            width: dimension,
            height: dimension,
            borderRadius: dimension / 2,
          },
          style as ImageStyle,
        ]}
        contentFit="cover"
        transition={200}
      />
    );
  }

  const bgColor = name ? getColorFromName(name) : Colors.textTertiary;
  const initials = name ? getInitials(name) : '?';

  return (
    <View
      style={[
        styles.initialsContainer,
        {
          width: dimension,
          height: dimension,
          borderRadius: dimension / 2,
          backgroundColor: bgColor,
        },
        style,
      ]}
    >
      <Text style={[styles.initialsText, { fontSize }]}>{initials}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  initialsContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initialsText: {
    color: Colors.surface,
    fontWeight: '600',
  },
});

export default Avatar;
