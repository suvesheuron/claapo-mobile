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
  Share,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { Colors, Typography, Spacing } from '../../theme';
import Card from '../../components/ui/Card';
import Avatar from '../../components/ui/Avatar';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import { getPublicProfile } from '../../api/endpoints/profile';
import { getProjects } from '../../api/endpoints/projects';
import { getReviewsForUser } from '../../api/endpoints/reviews';
import { useAuthStore } from '../../stores/authStore';
import type { User, Review } from '../../types/models';
import type { Project } from '../../types/models';
import BookingRequestModal from '../bookings/BookingRequestModal';
import { navigateToChatThread } from '../../navigation/chatNavigation';
import { TAB_BAR_HEIGHT } from '../../navigation/tabConfig';
import ProjectChatStartModal from '../../components/chat/ProjectChatStartModal';

// Format paise to rupees
const formatPaise = (paise: number): string => {
  return `₹${(paise / 100).toLocaleString('en-IN')}`;
};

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
  const [projectChatModalVisible, setProjectChatModalVisible] = useState(false);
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
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.center}>
          <Text style={styles.errorText}>Profile unavailable.</Text>
          <Button title="Go Back" onPress={() => navigation.navigate('Search')} variant="outline" />
        </View>
      </SafeAreaView>
    );
  }

  const openUrl = (url: string) => {
    Linking.openURL(url).catch(() => {
      Alert.alert('Error', 'Could not open link');
    });
  };

  const copyToClipboard = async (text: string, label: string) => {
    await Clipboard.setStringAsync(text);
    Alert.alert('Copied', `${label} copied to clipboard`);
  };

  const copyProfileLink = async () => {
    const profileUrl = `https://claapo.app/profile/${userId}`;
    await copyToClipboard(profileUrl, 'Profile link');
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

  // Get all social links
  const socialLinks = [
    { label: 'Website', url: comp?.website ?? vend?.website, icon: 'globe-outline' as const },
    { label: 'Instagram', url: ind?.instagramUrl ?? comp?.instagramUrl ?? vend?.instagramUrl, icon: 'logo-instagram' as const },
    { label: 'YouTube', url: ind?.youtubeUrl ?? comp?.youtubeUrl ?? vend?.youtubeUrl, icon: 'logo-youtube' as const },
    { label: 'Vimeo', url: ind?.vimeoUrl ?? comp?.vimeoUrl ?? vend?.vimeoUrl, icon: 'logo-vimeo' as const },
    { label: 'LinkedIn', url: ind?.linkedinUrl ?? comp?.linkedinUrl ?? vend?.linkedinUrl, icon: 'logo-linkedin' as const },
    { label: 'X (Twitter)', url: ind?.twitterUrl ?? comp?.twitterUrl ?? vend?.twitterUrl, icon: 'logo-twitter' as const },
  ].filter(link => link.url);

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
      const activeProjects = data.filter(
        (p) => p.status === 'active' || p.status === 'open' || p.status === 'draft',
      );
      setProjects(activeProjects);
      if (activeProjects.length === 0) {
        Alert.alert('No projects', 'Please create a project first before booking.');
        return;
      }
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
        {/* Hero Section */}
        <View style={styles.heroSection}>
          <Avatar
            src={avatarSrc}
            name={name}
            size="lg"
            style={styles.avatar}
          />
          <Text style={styles.displayName}>{name}</Text>
          
          {/* Role/Type Badge */}
          {user?.role && (
            <View style={styles.roleBadge}>
              <Text style={styles.roleBadgeText}>
                {user.role === 'individual' ? 'Freelancer' : 
                 user.role === 'vendor' ? 'Vendor' : 
                 user.role === 'company' ? 'Company' : user.role}
              </Text>
            </View>
          )}
          
          {/* Genres for Individuals */}
          {ind && ind.genres && ind.genres.length > 0 && (
            <Text style={styles.genresText}>{ind.genres.join(', ')}</Text>
          )}
          
          {/* Location */}
          {(ind?.locationCity || ind?.locationState || vend?.locationCity || vend?.locationState || comp?.locationCity || comp?.locationState) && (
            <View style={styles.locationRow}>
              <Ionicons name="location-outline" size={16} color={Colors.textSecondary} />
              <Text style={styles.locationText}>
                {[ind?.locationCity, ind?.locationState, 
                  vend?.locationCity, vend?.locationState,
                  comp?.locationCity, comp?.locationState].filter(Boolean).join(', ')}
              </Text>
            </View>
          )}
          
          {/* Daily Budget for Individuals */}
          {ind?.dailyBudget && (
            <View style={styles.budgetBadge}>
              <Ionicons name="cash-outline" size={14} color={Colors.primary} />
              <Text style={styles.budgetText}>{formatPaise(ind.dailyBudget)}/day</Text>
            </View>
          )}
          
          {/* Rating */}
          <View style={styles.ratingRow}>
            <Ionicons name="star" size={16} color={Colors.warning} />
            <Text style={styles.ratingText}>
              {reviews.length > 0
                ? `${avgRating.toFixed(1)} (${reviews.length} review${reviews.length === 1 ? '' : 's'})`
                : 'No reviews yet'}
            </Text>
          </View>
          
          {/* Bio/About */}
          {bioText && (
            <Text style={styles.bioText} numberOfLines={3}>{bioText}</Text>
          )}
        </View>

        {/* Skills Section - Individuals */}
        {ind && ind.skills.length > 0 && (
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

        {/* About Section */}
        {bioText && (
          <Card style={styles.section}>
            <Text style={styles.sectionLabel}>About</Text>
            <Text style={styles.aboutText}>{bioText}</Text>
          </Card>
        )}

        {/* Portfolio Link - IMDb */}
        {ind?.imdbUrl && (
          <Card style={styles.section}>
            <TouchableOpacity
              style={styles.portfolioLink}
              onPress={() => openUrl(ind.imdbUrl!)}
              activeOpacity={0.7}
            >
              <View style={styles.portfolioIconContainer}>
                <Ionicons name="film-outline" size={20} color={Colors.primary} />
              </View>
              <View style={styles.portfolioContent}>
                <Text style={styles.portfolioTitle}>View Portfolio</Text>
                <Text style={styles.portfolioSubtitle}>IMDb Profile</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={Colors.textTertiary} />
            </TouchableOpacity>
          </Card>
        )}

        {/* Social Links */}
        {socialLinks.length > 0 && (
          <Card style={styles.section}>
            <Text style={styles.sectionLabel}>Social & Links</Text>
            {socialLinks.map((link, i) => (
              <TouchableOpacity
                key={i}
                style={styles.socialLinkRow}
                onPress={() => openUrl(link.url!)}
                onLongPress={() => copyToClipboard(link.url!, link.label)}
                activeOpacity={0.7}
              >
                <Ionicons name={link.icon as any} size={20} color={Colors.primary} />
                <Text style={styles.socialLinkText}>{link.label}</Text>
                <Ionicons name="open-outline" size={16} color={Colors.textTertiary} />
              </TouchableOpacity>
            ))}
            {/* Copy Profile Link */}
            <TouchableOpacity
              style={styles.copyLinkRow}
              onPress={copyProfileLink}
              activeOpacity={0.7}
            >
              <Ionicons name="link-outline" size={20} color={Colors.primary} />
              <Text style={styles.socialLinkText}>Copy Profile Link</Text>
              <Ionicons name="copy-outline" size={16} color={Colors.textTertiary} />
            </TouchableOpacity>
          </Card>
        )}

        {/* Individual Details */}
        {ind && (
          <Card style={styles.section}>
            <Text style={styles.sectionLabel}>Details</Text>
            {ind.genres && ind.genres.length > 0 && (
              <View style={styles.detailRow}>
                <Ionicons name="film-outline" size={18} color={Colors.textTertiary} />
                <Text style={styles.detailText}>{ind.genres.join(', ')}</Text>
              </View>
            )}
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
                  Daily Rate: {formatPaise(ind.dailyBudget)}/day
                </Text>
              </View>
            )}
            {ind.panNumber && (
              <View style={styles.detailRow}>
                <Ionicons name="card-outline" size={18} color={Colors.textTertiary} />
                <Text style={styles.detailText}>PAN: {ind.panNumber}</Text>
              </View>
            )}
          </Card>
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
            {!!vend.gstNumber && (
              <View style={styles.detailRow}>
                <Ionicons name="document-text-outline" size={18} color={Colors.textTertiary} />
                <Text style={styles.detailText}>GST: {vend.gstNumber}</Text>
              </View>
            )}
            {vend.isGstVerified && (
              <View style={styles.verifiedRow}>
                <Ionicons name="checkmark-circle" size={18} color={Colors.success} />
                <Text style={styles.verifiedText}>GST Verified</Text>
              </View>
            )}
            {!!vendorLocationToShow && (
              <View style={styles.detailRow}>
                <Ionicons name="location-outline" size={18} color={Colors.textTertiary} />
                <Text style={styles.detailText}>{vendorLocationToShow}</Text>
              </View>
            )}
            {/* Equipment List */}
            {vendorEquipment.length > 0 && (
              <View style={styles.equipmentSection}>
                <Text style={styles.equipmentLabel}>Equipment</Text>
                {vendorEquipment.slice(0, 5).map((eq, i) => (
                  <View key={i} style={styles.equipmentRow}>
                    <Ionicons name="cube-outline" size={16} color={Colors.textTertiary} />
                    <View style={styles.equipmentInfo}>
                      <Text style={styles.equipmentName}>{eq.name}</Text>
                      {eq.currentCity && (
                        <Text style={styles.equipmentLocation}>{eq.currentCity}</Text>
                      )}
                    </View>
                  </View>
                ))}
                {vendorEquipment.length > 5 && (
                  <Text style={styles.moreEquipmentText}>
                    +{vendorEquipment.length - 5} more equipment
                  </Text>
                )}
              </View>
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
                    {[1, 2, 3, 4, 5].map((star) => {
                      const iconName = star <= review.rating ? 'star' : 'star-outline';
                      return (
                        <Ionicons
                          key={star}
                          name={iconName as any}
                          size={14}
                          color={Colors.warning}
                        />
                      );
                    })}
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
          {authUser?.role === 'company' && (
            <Button
              title="Send Booking Request"
              onPress={openBookingRequest}
              icon="calendar-outline"
              fullWidth
            />
          )}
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
          {authUser?.role === 'company' && <View style={styles.actionSpacer} />}
          <Button
            title="Message"
            onPress={() => {
              if (authUser?.role === 'company') {
                setProjectChatModalVisible(true);
                return;
              }
              navigateToChatThread(navigation, {
                userId,
                displayName: name,
                avatarUrl: avatarSrc,
                role: user?.role,
                companyName: user?.individualProfile?.displayName ?? user?.vendorProfile?.companyName ?? user?.companyProfile?.companyName,
              });
            }}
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
        <ProjectChatStartModal
          visible={projectChatModalVisible}
          targetLabel={name}
          onClose={() => setProjectChatModalVisible(false)}
          onStartChat={(projectId) => {
            setProjectChatModalVisible(false);
            navigateToChatThread(navigation, {
              userId,
              displayName: name,
              avatarUrl: avatarSrc,
              role: user?.role,
              companyName: user?.individualProfile?.displayName ?? user?.vendorProfile?.companyName ?? user?.companyProfile?.companyName,
              projectId,
            });
          }}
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
    paddingBottom: TAB_BAR_HEIGHT + 40,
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
  // Hero Section
  heroSection: {
    alignItems: 'center',
    paddingVertical: Spacing.xxl,
  },
  avatar: {
    width: 120,
    height: 120,
    borderRadius: 60,
    marginBottom: Spacing.lg,
  },
  displayName: {
    ...Typography.h1,
    color: Colors.text,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  roleBadge: {
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.xs,
    borderRadius: Spacing.borderRadiusFull,
    marginBottom: Spacing.sm,
  },
  roleBadgeText: {
    ...Typography.captionBold,
    color: Colors.primary,
    textTransform: 'capitalize',
  },
  genresText: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  locationText: {
    ...Typography.body,
    color: Colors.textSecondary,
    marginLeft: Spacing.xs,
  },
  budgetBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.xs,
    borderRadius: Spacing.borderRadiusFull,
    marginBottom: Spacing.md,
  },
  budgetText: {
    ...Typography.smallBold,
    color: Colors.primary,
    marginLeft: Spacing.xs,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  ratingText: {
    ...Typography.captionBold,
    color: Colors.warning,
    marginLeft: Spacing.xs,
  },
  bioText: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: Spacing.md,
    paddingHorizontal: Spacing.xxl,
    lineHeight: 22,
  },
  // Section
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
  // Skills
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
  // About
  aboutText: {
    ...Typography.body,
    color: Colors.text,
    lineHeight: 22,
  },
  // Portfolio Link
  portfolioLink: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
  },
  portfolioIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  portfolioContent: {
    flex: 1,
    marginLeft: Spacing.md,
  },
  portfolioTitle: {
    ...Typography.bodyBold,
    color: Colors.text,
  },
  portfolioSubtitle: {
    ...Typography.small,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  // Social Links
  socialLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  socialLinkText: {
    ...Typography.body,
    color: Colors.primary,
    marginLeft: Spacing.md,
    flex: 1,
  },
  copyLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
    marginTop: Spacing.sm,
    paddingTop: Spacing.md,
  },
  // Details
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
  // Verified
  verifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  verifiedText: {
    ...Typography.smallBold,
    color: Colors.success,
    marginLeft: Spacing.xs,
  },
  // Equipment
  equipmentSection: {
    marginTop: Spacing.md,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
  equipmentLabel: {
    ...Typography.captionBold,
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
  },
  equipmentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: Spacing.sm,
  },
  equipmentInfo: {
    flex: 1,
    marginLeft: Spacing.sm,
  },
  equipmentName: {
    ...Typography.body,
    color: Colors.text,
  },
  equipmentLocation: {
    ...Typography.small,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  moreEquipmentText: {
    ...Typography.small,
    color: Colors.textTertiary,
    marginTop: Spacing.sm,
  },
  // Reviews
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
  // Actions
  actions: {
    marginTop: Spacing.lg,
  },
  actionSpacer: {
    height: Spacing.md,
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
});
