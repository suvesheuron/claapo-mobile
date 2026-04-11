import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Alert,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, Shadows } from '../../theme';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import { api } from '../../api/client';

interface Props {
  navigation: any;
  route: any;
}

export default function ReviewScreen({ navigation, route }: Props) {
  const bookingId = route.params?.bookingId as string;
  const bookingInfo = route.params?.bookingInfo as any;

  const [rating, setRating] = useState(0);
  const [hoveredRating, setHoveredRating] = useState(0);
  const [reviewText, setReviewText] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (rating === 0) {
      Alert.alert('Validation Error', 'Please select a rating');
      return;
    }
    if (!reviewText.trim()) {
      Alert.alert('Validation Error', 'Please write a review');
      return;
    }

    setLoading(true);
    try {
      await api.post('/reviews', {
        bookingId,
        rating,
        text: reviewText.trim(),
      });

      Alert.alert('Success', 'Review submitted successfully!', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (error: any) {
      Alert.alert('Error', error?.message || 'Failed to submit review');
    } finally {
      setLoading(false);
    }
  };

  const renderStars = () => {
    const stars = [];
    for (let i = 1; i <= 5; i++) {
      const isActive = i <= (hoveredRating || rating);
      stars.push(
        <TouchableOpacity
          key={i}
          onPress={() => setRating(i)}
          onHoverIn={() => setHoveredRating(i)}
          onHoverOut={() => setHoveredRating(0)}
          style={styles.starButton}
        >
          <Ionicons
            name={isActive ? 'star' : 'star-outline'}
            size={40}
            color={isActive ? Colors.warning : Colors.textTertiary}
          />
        </TouchableOpacity>
      );
    }
    return stars;
  };

  const getRatingLabel = () => {
    if (rating === 0) return 'Tap to rate';
    if (rating === 1) return 'Poor';
    if (rating === 2) return 'Fair';
    if (rating === 3) return 'Good';
    if (rating === 4) return 'Very Good';
    return 'Excellent';
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} activeOpacity={0.7}>
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Leave a Review</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Booking Info Card */}
        {bookingInfo && (
          <View style={styles.bookingCard}>
            <View style={styles.bookingHeader}>
              <Ionicons name="briefcase-outline" size={20} color={Colors.primary} />
              <Text style={styles.bookingTitle}>{bookingInfo.projectTitle}</Text>
            </View>
            {bookingInfo.personName && (
              <Text style={styles.bookingPerson}>{bookingInfo.personName}</Text>
            )}
            {bookingInfo.role && (
              <Text style={styles.bookingRole}>{bookingInfo.role}</Text>
            )}
          </View>
        )}

        {/* Rating Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Rating</Text>
          <View style={styles.starsContainer}>
            {renderStars()}
          </View>
          <Text style={styles.ratingLabel}>{getRatingLabel()}</Text>
        </View>

        {/* Review Text */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Your Review</Text>
          <Input
            label="Write your review"
            value={reviewText}
            onChangeText={setReviewText}
            placeholder="Share your experience working with this person/company..."
            multiline
            numberOfLines={6}
          />
          <Text style={styles.charCount}>{reviewText.length}/500</Text>
        </View>

        {/* Tips */}
        <View style={styles.tipsCard}>
          <View style={styles.tipsHeader}>
            <Ionicons name="information-circle-outline" size={20} color={Colors.primary} />
            <Text style={styles.tipsTitle}>Tips for writing a helpful review</Text>
          </View>
          <Text style={styles.tipText}>• Be specific about your experience</Text>
          <Text style={styles.tipText}>• Mention strengths and areas for improvement</Text>
          <Text style={styles.tipText}>• Keep it professional and constructive</Text>
          <Text style={styles.tipText}>• Focus on work quality and reliability</Text>
        </View>
      </ScrollView>

      {/* Submit Button */}
      <View style={styles.footer}>
        <Button
          title="Submit Review"
          onPress={handleSubmit}
          loading={loading}
          fullWidth
          size="lg"
          icon="star-outline"
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.screenPadding,
    paddingVertical: Spacing.md,
  },
  headerTitle: {
    ...Typography.h3,
    color: Colors.text,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.screenPadding,
    paddingBottom: Spacing.xxxl,
  },
  bookingCard: {
    backgroundColor: Colors.surface,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
    ...Shadows.sm,
  },
  bookingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  bookingTitle: {
    ...Typography.bodyBold,
    color: Colors.text,
    flex: 1,
  },
  bookingPerson: {
    ...Typography.body,
    color: Colors.textSecondary,
    marginBottom: 2,
  },
  bookingRole: {
    ...Typography.small,
    color: Colors.textTertiary,
  },
  section: {
    marginBottom: Spacing.lg,
  },
  sectionTitle: {
    ...Typography.bodyBold,
    color: Colors.text,
    marginBottom: Spacing.md,
  },
  starsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: Spacing.md,
    gap: Spacing.sm,
  },
  starButton: {
    padding: Spacing.xs,
  },
  ratingLabel: {
    ...Typography.bodyBold,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  charCount: {
    ...Typography.small,
    color: Colors.textTertiary,
    textAlign: 'right',
    marginTop: Spacing.xs,
  },
  tipsCard: {
    backgroundColor: Colors.primaryLight,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  tipsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  tipsTitle: {
    ...Typography.bodyBold,
    color: Colors.text,
    flex: 1,
  },
  tipText: {
    ...Typography.small,
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
    lineHeight: 20,
  },
  footer: {
    padding: Spacing.screenPadding,
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
});
