import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface StarRatingProps {
  rating: number;
  onChange?: (rating: number) => void;
  size?: number;
}

import { Colors } from '../../theme';

const STAR_COLOR = Colors.warning;
const EMPTY_COLOR = Colors.border;

const StarRating: React.FC<StarRatingProps> = ({
  rating,
  onChange,
  size = 28,
}) => {
  const stars = [1, 2, 3, 4, 5];

  return (
    <View style={styles.container}>
      {stars.map((star) => {
        const filled = star <= rating;
        const icon = filled ? 'star' : 'star-outline';
        const color = filled ? STAR_COLOR : EMPTY_COLOR;

        if (onChange) {
          return (
            <TouchableOpacity
              key={star}
              onPress={() => onChange(star)}
              activeOpacity={0.7}
              style={styles.starButton}
            >
              <Ionicons name={icon} size={size} color={color} />
            </TouchableOpacity>
          );
        }

        return (
          <View key={star} style={styles.starButton}>
            <Ionicons name={icon} size={size} color={color} />
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  starButton: {
    marginHorizontal: 2,
  },
});

export default StarRating;
