import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
  Alert,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing } from '../../theme';
import Card from '../../components/ui/Card';
import Avatar from '../../components/ui/Avatar';
import Button from '../../components/ui/Button';
import { getPublicProfile } from '../../api/endpoints/profile';
import { getProjects } from '../../api/endpoints/projects';
import { getReviewsForUser } from '../../api/endpoints/reviews';
import { useAuthStore } from '../../stores/authStore';
import type { User, Review } from '../../types/models';
import type { Project } from '../../types/models';
import BookingRequestModal from '../bookings/BookingRequestModal';

export default function OtherUserProfileScreen({ route, navigation }: any) {
  const userId = route.params?.userId;
  const vendorLocationCityFromSearch = route.params?.vendorLocationCity as string | undefined;
  const vendorEquipmentNamesFromSearch = route.params?.vendorEquipmentNames as string[] | undefined;
  const [user, setUser] = useState<User | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [bookingModalVisible, setBookingModalVisible] = useState(false);
  const authUser = useAuthStore((s) => s.user);

  const fetchProfile = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setError(null);
    try {
      const [userData, reviewsData] = await Promise.all([
        getPublicProfile(userId) as Promise<any>,
        getReviewsForUser(userId).catch(() => [] as Review[]),
      ]);
      setUser(userData);
      setReviews(reviewsData);
    } catch (err: any) {
      setError(err?.message ?? 'Failed to load profile');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  if (!userId) {
    if (navigation.canGoBack()) navigation.goBack();
    return null;
  }

  const openUrl = (url: string) => {
    Linking.openURL(url).catch(() => {
      Alert.alert('Error', 'Could not open link');
    });
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (error || !user) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.center}>
          <Text style={styles.errorText}>{error ?? 'Profile not found'}</Text>
          <Button title="Retry" onPress={fetchProfile} variant="outline" />
        </View>
      </SafeAreaView>
    );
  }

  const ind = user.individualProfile;
  const comp = user.companyProfile;
  const vend = user.vendorProfile;
  const vendorEquipment = Array.isArray((vend as any)?.equipment)
    ? ((vend as any).equipment as Array<{
        id?: string;
        name?: string;
        currentCity?: string | null;
        availabilities?: Array<{ locationCity?: string | null }>;
      }>)
    : [];
  const vendorLocationFromEquipment =
    vendorEquipment.find((eq) => eq.currentCity?.trim())?.currentCity?.trim() ??
    vendorEquipment
      .flatMap((eq) => eq.availabilities ?? [])
      .find((slot) => slot.locationCity?.trim())
      ?.locationCity?.trim() ??
    null;
  const vendorLocationToShow =
    vendorLocationCityFromSearch?.trim() ||
    vendorLocationFromEquipment ||
    vend?.locationCity ||
    null;
  const vendorEquipmentNamesToShow =
    vendorEquipmentNamesFromSearch?.length
      ? vendorEquipmentNamesFromSearch
      : vendorEquipment.map((eq) => eq.name).filter((n): n is string => !!n?.trim());

  const name = ind?.displayName ?? comp?.companyName ?? vend?.companyName ?? user.email;
  const avatarSrc = ind?.avatarKey ?? comp?.logoKey ?? vend?.logoKey ?? undefined;
  const bioText = ind?.bio ?? comp?.bio ?? vend?.bio;

  const avgRating =
    reviews.length > 0
      ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
      : 0;

  const openBookingRequest = async () => {
    if (authUser?.role !== 'company') {
      Alert.alert('Not available', 'Only company accounts can send booking requests.');
      return;
    }
    try {
      setProjectsLoading(true);
      const data = await getProjects();
      setProjects(data);
      setBookingModalVisible(true);
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Failed to load projects.');
    } finally {
      setProjectsLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Back Header */}
      <View style={styles.backHeader}>
        <TouchableOpacity onPress={() => navigation.goBack()} activeOpacity={0.7}>
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.backHeaderTitle}>Profile</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.avatarSection}>
          <Avatar
            src={avatarSrc}
            name={name}
            size="lg"
            style={styles.avatar}
          />
          <Text style={styles.displayName}>{name}</Text>
          {bioText && <Text style={styles.bio}>{bioText}</Text>}
          <View style={styles.ratingRow}>
            <Ionicons name="star" size={16} color={Colors.warning} />
            <Text style={styles.ratingText}>
              {reviews.length > 0
                ? `${avgRating.toFixed(1)} (${reviews.length} reviews)`
                : 'No ratings yet'}
            </Text>
          </View>
        </View>

        {/* Individual Details */}
        {ind && (
          <>
            {ind.skills.length > 0 && (
              <Card style={styles.section}>
                <Text style={styles.sectionLabel}>Skills</Text>
                <View style={styles.chipsRow}>
                  {ind.skills.map((skill, i) => (
                    <View key={i} style={styles.chip}>
                      <Text style={styles.chipText}>{skill}</Text>
                    </View>
                  ))}
                </View>
              </Card>
            )}

            <Card style={styles.section}>
              <Text style={styles.sectionLabel}>Details</Text>
              {(ind.locationCity || ind.locationState) && (
                <View style={styles.detailRow}>
                  <Ionicons name="location-outline" size={18} color={Colors.textTertiary} />
                  <Text style={styles.detailText}>
                    {[ind.locationCity, ind.locationState].filter(Boolean).join(', ')}
                  </Text>
                </View>
              )}
              {ind.dailyBudget && (
                <View style={styles.detailRow}>
                  <Ionicons name="cash-outline" size={18} color={Colors.textTertiary} />
                  <Text style={styles.detailText}>
                    Daily Budget: ₹{(ind.dailyBudget / 100).toLocaleString('en-IN')}/day
                  </Text>
                </View>
              )}
            </Card>

            {(ind.imdbUrl || ind.instagramUrl) && (
              <Card style={styles.section}>
                <Text style={styles.sectionLabel}>Links</Text>
                {ind.imdbUrl && (
                  <TouchableOpacity
                    style={styles.linkRow}
                    onPress={() => openUrl(ind.imdbUrl!)}
                  >
                    <Ionicons name="film-outline" size={18} color={Colors.primary} />
                    <Text style={styles.linkText}>IMDb Profile</Text>
                    <Ionicons name="open-outline" size={14} color={Colors.textTertiary} />
                  </TouchableOpacity>
                )}
                {ind.instagramUrl && (
                  <TouchableOpacity
                    style={styles.linkRow}
                    onPress={() => openUrl(ind.instagramUrl!)}
                  >
                    <Ionicons name="logo-instagram" size={18} color={Colors.primary} />
                    <Text style={styles.linkText}>Instagram</Text>
                    <Ionicons name="open-outline" size={14} color={Colors.textTertiary} />
                  </TouchableOpacity>
                )}
              </Card>
            )}
          </>
        )}

        {/* Vendor Details */}
        {vend && (
          <Card style={styles.section}>
            <Text style={styles.sectionLabel}>Vendor Details</Text>
            <View style={styles.detailRow}>
              <Ionicons name="construct-outline" size={18} color={Colors.textTertiary} />
              <Text style={styles.detailText}>
                {vend.vendorType.charAt(0).toUpperCase() + vend.vendorType.slice(1)}
              </Text>
            </View>
            {!!vendorLocationToShow && (
              <View style={styles.detailRow}>
                <Ionicons name="location-outline" size={18} color={Colors.textTertiary} />
                <Text style={styles.detailText}>
                  {vendorLocationToShow}
                </Text>
              </View>
            )}
            {vendorEquipmentNamesToShow.length > 0 && (
              <View style={styles.detailRow}>
                <Ionicons name="videocam-outline" size={18} color={Colors.textTertiary} />
                <Text style={styles.detailText} numberOfLines={2}>
                  {vendorEquipmentNamesToShow.slice(0, 3).join(', ')}
                  {vendorEquipmentNamesToShow.length > 3
                    ? ` +${vendorEquipmentNamesToShow.length - 3} more`
                    : ''}
                </Text>
              </View>
            )}
            {!!vend.gstNumber && (
              <View style={styles.detailRow}>
                <Ionicons name="document-text-outline" size={18} color={Colors.textTertiary} />
                <Text style={styles.detailText}>
                  GST: {vend.gstNumber}
                </Text>
              </View>
            )}
            {!!vend.website && (
              <TouchableOpacity
                style={styles.linkRow}
                onPress={() => openUrl(vend.website!)}
              >
                <Ionicons name="globe-outline" size={18} color={Colors.primary} />
                <Text style={styles.linkText}>Website</Text>
                <Ionicons name="open-outline" size={14} color={Colors.textTertiary} />
              </TouchableOpacity>
            )}
            {!!vend.instagramUrl && (
              <TouchableOpacity
                style={styles.linkRow}
                onPress={() => openUrl(vend.instagramUrl!)}
              >
                <Ionicons name="logo-instagram" size={18} color={Colors.primary} />
                <Text style={styles.linkText}>Instagram</Text>
                <Ionicons name="open-outline" size={14} color={Colors.textTertiary} />
              </TouchableOpacity>
            )}
          </Card>
        )}

        {/* Company Details */}
        {comp && (
          <Card style={styles.section}>
            <Text style={styles.sectionLabel}>Details</Text>
            {comp.companyType && (
              <View style={styles.detailRow}>
                <Ionicons name="business-outline" size={18} color={Colors.textTertiary} />
                <Text style={styles.detailText}>{comp.companyType}</Text>
              </View>
            )}
            {(comp.locationCity || comp.locationState) && (
              <View style={styles.detailRow}>
                <Ionicons name="location-outline" size={18} color={Colors.textTertiary} />
                <Text style={styles.detailText}>
                  {[comp.locationCity, comp.locationState].filter(Boolean).join(', ')}
                </Text>
              </View>
            )}
          </Card>
        )}

        {/* Reviews */}
        {reviews.length > 0 && (
          <Card style={styles.section}>
            <Text style={styles.sectionLabel}>
              Reviews ({reviews.length})
            </Text>
            {reviews.map((review) => (
              <View key={review.id} style={styles.reviewItem}>
                <View style={styles.reviewHeader}>
                  <View style={styles.starsRow}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Ionicons
                        key={star}
                        name={star <= review.rating ? 'star' : 'star-outline'}
                        size={14}
                        color={Colors.warning}
                      />
                    ))}
                  </View>
                  <Text style={styles.reviewDate}>
                    {new Date(review.createdAt).toLocaleDateString('en-IN', {
                      month: 'short',
                      year: 'numeric',
                    })}
                  </Text>
                </View>
                {review.text && (
                  <Text style={styles.reviewText}>{review.text}</Text>
                )}
                {review.reviewer && (
                  <Text style={styles.reviewerName}>
                    - {review.reviewer.individualProfile?.displayName ??
                      review.reviewer.companyProfile?.companyName ??
                      review.reviewer.email}
                  </Text>
                )}
              </View>
            ))}
          </Card>
        )}

        {/* Action Buttons */}
        <View style={styles.actions}>
          <Button
            title="Send Booking Request"
            onPress={openBookingRequest}
            icon="calendar-outline"
            fullWidth
          />
          {authUser?.role === 'company' && (
            <>
              <View style={styles.actionSpacer} />
              <Button
                title="View Availability"
                onPress={() =>
                  navigation.navigate('Availability', {
                    userId: user.id,
                    displayName: name,
                  })
                }
                icon="calendar-clear-outline"
                fullWidth
                variant="outline"
              />
            </>
          )}
          <View style={styles.actionSpacer} />
          <Button
            title="Message"
            onPress={() =>
              navigation.navigate('Chat', {
                screen: 'ChatScreen',
                params: {
                  userId,
                  displayName: name,
                  avatarUrl: avatarSrc,
                  role: user?.role,
                  companyName: user?.individualProfile?.displayName ?? user?.vendorProfile?.companyName ?? user?.companyProfile?.companyName,
                },
              })
            }
            icon="chatbubble-outline"
            fullWidth
            variant="outline"
          />
        </View>

        <BookingRequestModal
          visible={bookingModalVisible}
          onClose={() => setBookingModalVisible(false)}
          targetUser={user}
          projects={projects}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  backHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.screenPadding,
    paddingVertical: Spacing.md,
  },
  backHeaderTitle: {
    ...Typography.h3,
    color: Colors.text,
  },
  content: {
    padding: Spacing.screenPadding,
    paddingBottom: 40,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.screenPadding,
  },
  errorText: {
    ...Typography.body,
    color: Colors.error,
    marginBottom: Spacing.lg,
  },
  avatarSection: {
    alignItems: 'center',
    paddingVertical: Spacing.xxl,
  },
  avatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
    marginBottom: Spacing.lg,
  },
  displayName: {
    ...Typography.h1,
    color: Colors.text,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  bio: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: Spacing.sm,
    paddingHorizontal: Spacing.xxl,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.md,
  },
  ratingText: {
    ...Typography.captionBold,
    color: Colors.warning,
    marginLeft: Spacing.xs,
  },
  section: {
    marginBottom: Spacing.lg,
  },
  sectionLabel: {
    ...Typography.captionBold,
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: Spacing.md,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  chip: {
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: Spacing.borderRadiusFull,
  },
  chipText: {
    ...Typography.small,
    color: Colors.primary,
    fontWeight: '600',
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  detailText: {
    ...Typography.body,
    color: Colors.text,
    marginLeft: Spacing.md,
    flex: 1,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  linkText: {
    ...Typography.body,
    color: Colors.primary,
    marginLeft: Spacing.md,
    flex: 1,
  },
  reviewItem: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
    paddingBottom: Spacing.md,
    marginBottom: Spacing.md,
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  starsRow: {
    flexDirection: 'row',
    gap: 2,
  },
  reviewDate: {
    ...Typography.small,
    color: Colors.textTertiary,
  },
  reviewText: {
    ...Typography.caption,
    color: Colors.text,
  },
  reviewerName: {
    ...Typography.small,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
    fontStyle: 'italic',
  },
  actions: {
    marginTop: Spacing.lg,
  },
  actionSpacer: {
    height: Spacing.md,
  },
});
