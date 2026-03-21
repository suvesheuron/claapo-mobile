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
import { Colors, Typography, Spacing, Shadows } from '../../theme';
import Card from '../../components/ui/Card';
import Avatar from '../../components/ui/Avatar';
import Button from '../../components/ui/Button';
import { getMyProfile } from '../../api/endpoints/profile';
import { getReviewsForUser } from '../../api/endpoints/reviews';
import { useAuthStore } from '../../stores/authStore';
import type {
  User,
  IndividualProfile,
  CompanyProfile,
  VendorProfile,
  Review,
} from '../../types/models';

export default function ProfileViewScreen({ navigation }: any) {
  const authUser = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const [profile, setProfile] = useState<User | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getMyProfile() as any;
      setProfile(data);
      if (authUser?.role === 'individual' || authUser?.role === 'vendor') {
        try {
          const rev = await getReviewsForUser(authUser.id);
          setReviews(rev);
        } catch {
          // reviews optional
        }
      }
    } catch (err: any) {
      setError(err?.message ?? 'Failed to load profile');
    } finally {
      setLoading(false);
    }
  }, [authUser]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          await logout();
        },
      },
    ]);
  };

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

  if (error || !profile) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.center}>
          <Text style={styles.errorText}>{error ?? 'Profile not found'}</Text>
          <Button title="Retry" onPress={fetchProfile} variant="outline" />
        </View>
      </SafeAreaView>
    );
  }

  const role = authUser?.role;
  const isMainUser = (profile as any)?.isMainUser as boolean | undefined;
  const ind = profile.individualProfile;
  const comp = profile.companyProfile;
  const vend = profile.vendorProfile;

  const handleTeamManagement = () => {
    if (role !== 'company' && role !== 'vendor') return;
    if (isMainUser) {
      navigation.navigate('Team');
      return;
    }
    Alert.alert(
      'Main account required',
      'Only the main account can manage team members.',
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Individual Profile */}
        {role === 'individual' && ind && (
          <>
            <View style={styles.avatarSection}>
              <Avatar
                src={ind.avatarKey ?? undefined}
                name={ind.displayName}
                size="lg"
                style={styles.avatar}
              />
              <Text style={styles.displayName}>{ind.displayName}</Text>
              {ind.bio && <Text style={styles.bio}>{ind.bio}</Text>}
              {ind.profileScore > 0 && (
                <View style={styles.scoreRow}>
                  <Ionicons name="star" size={16} color={Colors.warning} />
                  <Text style={styles.scoreText}>
                    Profile Score: {ind.profileScore}%
                  </Text>
                </View>
              )}
            </View>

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
              {(ind.dailyRateMin || ind.dailyRateMax) && (
                <View style={styles.detailRow}>
                  <Ionicons name="cash-outline" size={18} color={Colors.textTertiary} />
                  <Text style={styles.detailText}>
                    {ind.dailyRateMin && ind.dailyRateMax
                      ? `${(ind.dailyRateMin / 100).toLocaleString('en-IN')} - ${(ind.dailyRateMax / 100).toLocaleString('en-IN')} / day`
                      : ind.dailyRateMin
                        ? `From ${(ind.dailyRateMin / 100).toLocaleString('en-IN')} / day`
                        : `Up to ${((ind.dailyRateMax ?? 0) / 100).toLocaleString('en-IN')} / day`}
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

        {/* Company Profile */}
        {role === 'company' && comp && (
          <>
            <View style={styles.avatarSection}>
              <Avatar
                src={comp.logoKey ?? undefined}
                name={comp.companyName}
                size="lg"
                style={styles.avatar}
              />
              <Text style={styles.displayName}>{comp.companyName}</Text>
              {comp.companyType && (
                <View style={styles.chip}>
                  <Text style={styles.chipText}>{comp.companyType}</Text>
                </View>
              )}
              {comp.bio && <Text style={styles.bio}>{comp.bio}</Text>}
            </View>

            <Card style={styles.section}>
              <Text style={styles.sectionLabel}>Details</Text>
              <View style={styles.detailRow}>
                <Ionicons name="shield-checkmark-outline" size={18} color={comp.isGstVerified ? Colors.success : Colors.textTertiary} />
                <Text style={styles.detailText}>
                  GST: {comp.isGstVerified ? 'Verified' : 'Not Verified'}
                </Text>
              </View>
              {(comp.locationCity || comp.locationState) && (
                <View style={styles.detailRow}>
                  <Ionicons name="location-outline" size={18} color={Colors.textTertiary} />
                  <Text style={styles.detailText}>
                    {[comp.locationCity, comp.locationState].filter(Boolean).join(', ')}
                  </Text>
                </View>
              )}
              {comp.address && (
                <View style={styles.detailRow}>
                  <Ionicons name="business-outline" size={18} color={Colors.textTertiary} />
                  <Text style={styles.detailText}>{comp.address}</Text>
                </View>
              )}
              {comp.website && (
                <TouchableOpacity
                  style={styles.detailRow}
                  onPress={() => openUrl(comp.website!)}
                >
                  <Ionicons name="globe-outline" size={18} color={Colors.primary} />
                  <Text style={[styles.detailText, { color: Colors.primary }]}>
                    {comp.website}
                  </Text>
                </TouchableOpacity>
              )}
            </Card>

            {comp.aboutUs && (
              <Card style={styles.section}>
                <Text style={styles.sectionLabel}>About</Text>
                <Text style={styles.aboutText}>{comp.aboutUs}</Text>
              </Card>
            )}
          </>
        )}

        {/* Vendor Profile */}
        {role === 'vendor' && vend && (
          <>
            <View style={styles.avatarSection}>
              <Avatar
                src={vend.logoKey ?? undefined}
                name={vend.companyName}
                size="lg"
                style={styles.avatar}
              />
              <Text style={styles.displayName}>{vend.companyName}</Text>
              <View style={styles.chip}>
                <Text style={styles.chipText}>{vend.vendorType}</Text>
              </View>
              {vend.bio && <Text style={styles.bio}>{vend.bio}</Text>}
            </View>

            <Card style={styles.section}>
              <Text style={styles.sectionLabel}>Details</Text>
              <View style={styles.detailRow}>
                <Ionicons name="shield-checkmark-outline" size={18} color={vend.isGstVerified ? Colors.success : Colors.textTertiary} />
                <Text style={styles.detailText}>
                  GST: {vend.isGstVerified ? 'Verified' : 'Not Verified'}
                </Text>
              </View>
              {(vend.locationCity || vend.locationState) && (
                <View style={styles.detailRow}>
                  <Ionicons name="location-outline" size={18} color={Colors.textTertiary} />
                  <Text style={styles.detailText}>
                    {[vend.locationCity, vend.locationState].filter(Boolean).join(', ')}
                  </Text>
                </View>
              )}
              {vend.address && (
                <View style={styles.detailRow}>
                  <Ionicons name="business-outline" size={18} color={Colors.textTertiary} />
                  <Text style={styles.detailText}>{vend.address}</Text>
                </View>
              )}
              {vend.website && (
                <TouchableOpacity
                  style={styles.detailRow}
                  onPress={() => openUrl(vend.website!)}
                >
                  <Ionicons name="globe-outline" size={18} color={Colors.primary} />
                  <Text style={[styles.detailText, { color: Colors.primary }]}>
                    {vend.website}
                  </Text>
                </TouchableOpacity>
              )}
            </Card>

            {vend.aboutUs && (
              <Card style={styles.section}>
                <Text style={styles.sectionLabel}>About</Text>
                <Text style={styles.aboutText}>{vend.aboutUs}</Text>
              </Card>
            )}
          </>
        )}

        {/* Reviews */}
        {(role === 'individual' || role === 'vendor') && reviews.length > 0 && (
          <Card style={styles.section}>
            <Text style={styles.sectionLabel}>Reviews</Text>
            {reviews.slice(0, 5).map((review) => (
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
              </View>
            ))}
          </Card>
        )}

        {/* Actions */}
        <View style={styles.actions}>
          <Button
            title="Edit Profile"
            onPress={() => navigation.navigate('ProfileEdit')}
            icon="create-outline"
            fullWidth
            variant="secondary"
          />
          <View style={styles.actionSpacer} />
          {(role === 'company' || role === 'vendor') && (
            <>
              <Button
                title="Team Management"
                onPress={handleTeamManagement}
                icon="people-outline"
                fullWidth
                variant="outline"
              />
              <View style={styles.actionSpacer} />
            </>
          )}
          <Button
            title="Settings"
            onPress={() => navigation.navigate('Settings')}
            icon="settings-outline"
            fullWidth
            variant="outline"
          />
          <View style={styles.actionSpacer} />
          <Button
            title="Logout"
            onPress={handleLogout}
            icon="log-out-outline"
            fullWidth
            variant="danger"
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    padding: Spacing.screenPadding,
    paddingBottom: 90,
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
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.md,
  },
  scoreText: {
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
  aboutText: {
    ...Typography.body,
    color: Colors.text,
    lineHeight: 22,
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
  actions: {
    marginTop: Spacing.lg,
  },
  actionSpacer: {
    height: Spacing.md,
  },
});
