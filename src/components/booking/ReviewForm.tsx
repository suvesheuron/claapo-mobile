import React, { useState } from 'react';
import { View, TextInput, Text, Alert, StyleSheet } from 'react-native';
import { Colors, Typography, Spacing } from '../../theme';
import { createReview } from '../../api/endpoints/reviews';
import Button from '../ui/Button';
import StarRating from './StarRating';

interface ReviewFormProps {
  bookingId: string;
  onSubmitted: () => void;
}

const ReviewForm: React.FC<ReviewFormProps> = ({ bookingId, onSubmitted }) => {
  const [rating, setRating] = useState(0);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (rating === 0) {
      Alert.alert('Rating required', 'Please select a star rating.');
      return;
    }

    setLoading(true);
    try {
      await createReview({
        bookingId,
        rating,
        text: text.trim() || undefined,
      });
      Alert.alert('Success', 'Review submitted successfully.');
      onSubmitted();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to submit review.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Leave a Review</Text>

      <View style={styles.starsRow}>
        <StarRating rating={rating} onChange={setRating} size={36} />
      </View>

      <TextInput
        style={styles.textInput}
        value={text}
        onChangeText={setText}
        placeholder="Write your review (optional)"
        placeholderTextColor={Colors.textTertiary}
        multiline
        textAlignVertical="top"
        maxLength={500}
      />

      <Button
        title="Submit Review"
        onPress={handleSubmit}
        loading={loading}
        disabled={rating === 0}
        fullWidth
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: Spacing.screenPadding,
  },
  title: {
    ...Typography.h3,
    color: Colors.text,
    marginBottom: Spacing.lg,
  },
  starsRow: {
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  textInput: {
    ...Typography.body,
    color: Colors.text,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadius,
    backgroundColor: Colors.surface,
    padding: Spacing.lg,
    minHeight: 100,
    marginBottom: Spacing.xl,
  },
});

export default ReviewForm;
