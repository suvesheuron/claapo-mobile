/**
 * EnhancedProfileView - Modern, polished profile screen with improved visual hierarchy
 */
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
  Dimensions,
  RefreshControl,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, Typography, Spacing, Shadows } from '../../theme';
import Card from '../../components/ui/Card';
import Avatar from '../../components/ui/Avatar';
import Button from '../../components/ui/Button';
import CircularProfileBadge from '../../components/CircularProfileBadge';
import { getMyProfile } from '../../api/endpoints/profile';
import { getReviewsForUser } from '../../api/endpoints/reviews';
import { useAuthStore } from '../../stores/authStore';
import {
  calculateIndividualCompletion,
  calculateCompanyCompletion,
  calculateVendorCompletion,
  getProfileImprovementTips,
  getCompletionStatus,
} from '../../utils/profileCompletion';
import type {
  User,
  IndividualProfile,
  CompanyProfile,
  VendorProfile,
  Review,
} from '../../types/models';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function EnhancedProfileView({ navigation }: any) {
  const authUser = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const [profile, setProfile] = useState<User | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [profileScore, setProfileScore] = useState(0);
  const [improvementTips, setImprovementTips] = useState<string[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const insets = useSafeAreaInsets();

  const fetchProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getMyProfile() as any;
      setProfile(data);

      const role = authUser?.role;
      let score = 0;
      let tips: string[] = [];

      if (role === 'individual' && data.individualProfile) {
        const ind = data.individualProfile;
        score = calculateIndividualCompletion({
          displayName: ind.displayName ?? null,
          bio: ind.bio ?? null,
          aboutMe: ind.aboutMe ?? null,
          skills: ind.skills ?? [],
          genres: ind.genres ?? null,
          locationCity: ind.locationCity ?? null,
          locationState: ind.locationState ?? null,
          dailyBudget: ind.dailyBudget ?? null,
          imdbUrl: ind.imdbUrl ?? null,
          instagramUrl: ind.instagramUrl ?? null,
          linkedinUrl: ind.linkedinUrl ?? null,
          twitterUrl: ind.twitterUrl ?? null,
          youtubeUrl: ind.youtubeUrl ?? null,
          panNumber: ind.panNumber ?? null,
          bankAccountName: ind.bankAccountName ?? null,
          bankAccountNumber: ind.bankAccountNumber ?? null,
          ifscCode: ind.ifscCode ?? null,
          bankName: ind.bankName ?? null,
          avatarKey: ind.avatarKey ?? null,
        });
        tips = getProfileImprovementTips('individual', {
          displayName: ind.displayName ?? null,
          bio: ind.bio ?? null,
          aboutMe: ind.aboutMe ?? null,
          skills: ind.skills ?? [],
          genres: ind.genres ?? null,
          locationCity: ind.locationCity ?? null,
          locationState: ind.locationState ?? null,
          dailyBudget: ind.dailyBudget ?? null,
          imdbUrl: ind.imdbUrl ?? null,
          instagramUrl: ind.instagramUrl ?? null,
          linkedinUrl: ind.linkedinUrl ?? null,
          twitterUrl: ind.twitterUrl ?? null,
          youtubeUrl: ind.youtubeUrl ?? null,
          panNumber: ind.panNumber ?? null,
          bankAccountName: ind.bankAccountName ?? null,
          bankAccountNumber: ind.bankAccountNumber ?? null,
          ifscCode: ind.ifscCode ?? null,
          bankName: ind.bankName ?? null,
          avatarKey: ind.avatarKey ?? null,
        });
      } else if (role === 'company' && data.companyProfile) {
        const comp = data.companyProfile;
        score = calculateCompanyCompletion({
          companyName: comp.companyName ?? null,
          locationCity: comp.locationCity ?? null,
          locationState: comp.locationState ?? null,
          bio: comp.bio ?? null,
          aboutUs: comp.aboutUs ?? null,
          companyType: comp.companyType ?? null,
          website: comp.website ?? null,
          instagramUrl: comp.instagramUrl ?? null,
          linkedinUrl: comp.linkedinUrl ?? null,
          twitterUrl: comp.twitterUrl ?? null,
          youtubeUrl: comp.youtubeUrl ?? null,
          address: comp.address ?? null,
          panNumber: comp.panNumber ?? null,
          gstNumber: comp.gstNumber ?? null,
          isGstVerified: comp.isGstVerified,
          logoKey: comp.logoKey ?? null,
        });
        tips = getProfileImprovementTips('company', {
          companyName: comp.companyName ?? null,
          locationCity: comp.locationCity ?? null,
          locationState: comp.locationState ?? null,
          bio: comp.bio ?? null,
          aboutUs: comp.aboutUs ?? null,
          companyType: comp.companyType ?? null,
          website: comp.website ?? null,
          instagramUrl: comp.instagramUrl ?? null,
          linkedinUrl: comp.linkedinUrl ?? null,
          twitterUrl: comp.twitterUrl ?? null,
          youtubeUrl: comp.youtubeUrl ?? null,
          address: comp.address ?? null,
          panNumber: comp.panNumber ?? null,
          gstNumber: comp.gstNumber ?? null,
          isGstVerified: comp.isGstVerified,
          logoKey: comp.logoKey ?? null,
        });
      } else if (role === 'vendor' && data.vendorProfile) {
        const vend = data.vendorProfile;
        score = calculateVendorCompletion({
          companyName: vend.companyName ?? null,
          vendorServiceCategory: vend.vendorServiceCategory ?? null,
          locationCity: vend.locationCity ?? null,
          locationState: vend.locationState ?? null,
          bio: vend.bio ?? null,
          aboutUs: vend.aboutUs ?? null,
          website: vend.website ?? null,
          instagramUrl: vend.instagramUrl ?? null,
          linkedinUrl: vend.linkedinUrl ?? null,
          twitterUrl: vend.twitterUrl ?? null,
          youtubeUrl: vend.youtubeUrl ?? null,
          gstNumber: vend.gstNumber ?? null,
          isGstVerified: vend.isGstVerified,
          logoKey: vend.logoKey ?? null,
        });
        tips = getProfileImprovementTips('vendor', {
          companyName: vend.companyName ?? null,
          vendorServiceCategory: vend.vendorServiceCategory ?? null,
          locationCity: vend.locationCity ?? null,
          locationState: vend.locationState ?? null,
          bio: vend.bio ?? null,
          aboutUs: vend.aboutUs ?? null,
          website: vend.website ?? null,
          instagramUrl: vend.instagramUrl ?? null,
          linkedinUrl: vend.linkedinUrl ?? null,
          twitterUrl: vend.twitterUrl ?? null,
          youtubeUrl: vend.youtubeUrl ?? null,
          gstNumber: vend.gstNumber ?? null,
          isGstVerified: vend.isGstVerified,
          logoKey: vend.logoKey ?? null,
        });
      }

      setProfileScore(score);
      setImprovementTips(tips);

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

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchProfile();
    setRefreshing(false);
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

  const getCompletionColor = (score: number) => {
    if (score >= 80) return Colors.success;
    if (score >= 60) return Colors.warning;
    return Colors.error;
  };

  const getCompletionLabel = (score: number) => {
    if (score >= 80) return 'Excellent';
    if (score >= 60) return 'Good';
    if (score >= 40) return 'Fair';
    return 'Needs Work';
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: Spacing.xxl + insets.bottom }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />
        }
      >
        {/* Individual Profile */}
        {role === 'individual' && ind && (
          <>
            {/* Enhanced Profile Header Card */}
            <Card style={styles.profileCard}>
              {/* Gradient Banner with Pattern */}
              <LinearGradient
                colors={[Colors.primary, Colors.primaryLight]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.gradientBanner}
              >
                <View style={styles.bannerPattern}>
                  <View style={styles.bannerCircle} />
                  <View style={[styles.bannerCircle, styles.bannerCircle2]} />
                  <View style={[styles.bannerCircle, styles.bannerCircle3]} />
                </View>
              </LinearGradient>

              {/* Avatar with Shadow Ring */}
              <View style={styles.avatarContainer}>
                <View style={styles.avatarRing}>
                  <Avatar
                    src={ind.avatarKey ?? undefined}
                    name={ind.displayName}
                    size="lg"
                    style={styles.avatar}
                  />
                </View>
              </View>

              {/* Info */}
              <Text style={styles.displayName}>{ind.displayName || 'Unknown'}</Text>
              
              {ind.bio && (
                <Text style={styles.bio} numberOfLines={2}>
                  {ind.bio}
                </Text>
              )}
              
              {/* Genres & Location Chips */}
              <View style={styles.chipsContainer}>
                {ind.genres && ind.genres.length > 0 && (
                  <View style={styles.genresWrapper}>
                    {ind.genres.slice(0, 3).map((g, i) => (
                      <View key={i} style={styles.chip}>
                        <Ionicons name="film-outline" size={12} color={Colors.primary} />
                        <Text style={styles.chipText}>{g}</Text>
                      </View>
                    ))}
                    {ind.genres.length > 3 && (
                      <View style={styles.chip}>
                        <Text style={styles.chipText}>+{ind.genres.length - 3}</Text>
                      </View>
                    )}
                  </View>
                )}
                {(ind.locationCity || ind.locationState) && (
                  <View style={styles.chip}>
                    <Ionicons name="location-outline" size={12} color={Colors.success} />
                    <Text style={styles.chipText}>
                      {[ind.locationCity, ind.locationState].filter(Boolean).join(', ')}
                    </Text>
                  </View>
                )}
              </View>
            </Card>

            {/* Enhanced Profile Completion Card */}
            <Card style={styles.completionCard}>
              <View style={styles.completionHeader}>
                <View style={styles.completionLeft}>
                  <Text style={styles.completionTitle}>Profile Strength</Text>
                  <Text style={styles.completionSubtitle}>
                    {getCompletionLabel(profileScore)}
                  </Text>
                </View>
                <View style={[styles.completionBadge, { backgroundColor: getCompletionColor(profileScore) + '15' }]}>
                  <Text style={[styles.completionPercentage, { color: getCompletionColor(profileScore) }]}>
                    {profileScore}%
                  </Text>
                </View>
              </View>

              {/* Progress Bar */}
              <View style={styles.progressContainer}>
                <View style={styles.progressBarBg}>
                  <View
                    style={[
                      styles.progressBarFill,
                      {
                        width: `${profileScore}%`,
                        backgroundColor: getCompletionColor(profileScore),
                      },
                    ]}
                  />
                </View>
              </View>

              {/* Quick Tips */}
              {improvementTips.length > 0 && (
                <View style={styles.tipsSection}>
                  <View style={styles.tipsHeader}>
                    <Ionicons name="bulb-outline" size={18} color={Colors.warning} />
                    <Text style={styles.tipsLabel}>Quick Tips to Improve</Text>
                  </View>
                  {improvementTips.slice(0, 3).map((tip, idx) => (
                    <View key={idx} style={styles.tipItem}>
                      <View style={styles.tipIcon}>
                        <Ionicons name="checkmark-circle" size={16} color={Colors.primary} />
                      </View>
                      <Text style={styles.tipText}>{tip}</Text>
                    </View>
                  ))}
                </View>
              )}
            </Card>

            {/* Stats Row */}
            <View style={styles.statsRow}>
              <Card style={styles.statCard}>
                <View style={styles.statIconContainer}>
                  <Ionicons name="briefcase-outline" size={20} color={Colors.primary} />
                </View>
                <Text style={styles.statValue}>{ind.skills.length}</Text>
                <Text style={styles.statLabel}>Skills</Text>
              </Card>
              <Card style={styles.statCard}>
                <View style={styles.statIconContainer}>
                  <Ionicons name="star-outline" size={20} color={Colors.warning} />
                </View>
                <Text style={styles.statValue}>{reviews.length}</Text>
                <Text style={styles.statLabel}>Reviews</Text>
              </Card>
              <Card style={styles.statCard}>
                <View style={styles.statIconContainer}>
                  <Ionicons name="calendar-outline" size={20} color={Colors.success} />
                </View>
                <Text style={styles.statValue}>
                  {ind.dailyBudget ? `₹${(ind.dailyBudget / 100).toLocaleString('en-IN')}` : '—'}
                </Text>
                <Text style={styles.statLabel}>Daily Rate</Text>
              </Card>
            </View>

            {/* Skills Section */}
            {ind.skills.length > 0 && (
              <Card style={styles.section}>
                <View style={styles.sectionHeader}>
                  <View style={styles.sectionIcon}>
                    <Ionicons name="briefcase-outline" size={18} color={Colors.primary} />
                  </View>
                  <Text style={styles.sectionLabel}>Skills & Expertise</Text>
                </View>
                <View style={styles.chipsRow}>
                  {ind.skills.map((skill, i) => (
                    <View key={i} style={styles.skillChip}>
                      <Text style={styles.skillChipText}>{skill}</Text>
                    </View>
                  ))}
                </View>
              </Card>
            )}

            {/* Personal Information */}
            <Card style={styles.section}>
              <View style={styles.sectionHeader}>
                <View style={styles.sectionIcon}>
                  <Ionicons name="person-outline" size={18} color={Colors.primary} />
                </View>
                <Text style={styles.sectionLabel}>Personal Information</Text>
              </View>
              
              {(ind.locationCity || ind.locationState) && (
                <View style={styles.infoRow}>
                  <View style={styles.infoIcon}>
                    <Ionicons name="location-outline" size={18} color={Colors.textTertiary} />
                  </View>
                  <View style={styles.infoContent}>
                    <Text style={styles.infoLabel}>Location</Text>
                    <Text style={styles.infoValue}>
                      {[ind.locationCity, ind.locationState].filter(Boolean).join(', ')}
                    </Text>
                  </View>
                </View>
              )}
              
              {ind.dailyBudget && (
                <View style={styles.infoRow}>
                  <View style={styles.infoIcon}>
                    <Ionicons name="cash-outline" size={18} color={Colors.success} />
                  </View>
                  <View style={styles.infoContent}>
                    <Text style={styles.infoLabel}>Daily Rate</Text>
                    <Text style={styles.infoValue}>
                      ₹{(ind.dailyBudget / 100).toLocaleString('en-IN')}/day
                    </Text>
                  </View>
                </View>
              )}
              
              {ind.panNumber && (
                <View style={styles.infoRow}>
                  <View style={styles.infoIcon}>
                    <Ionicons name="card-outline" size={18} color={Colors.info} />
                  </View>
                  <View style={styles.infoContent}>
                    <Text style={styles.infoLabel}>PAN</Text>
                    <Text style={styles.infoValue}>{ind.panNumber}</Text>
                  </View>
                </View>
              )}
            </Card>

            {/* Bank Details */}
            {(ind.bankAccountName || ind.bankAccountNumber || ind.ifscCode) && (
              <Card style={styles.section}>
                <View style={styles.sectionHeader}>
                  <View style={styles.sectionIcon}>
                    <Ionicons name="business-outline" size={18} color={Colors.primary} />
                  </View>
                  <Text style={styles.sectionLabel}>Bank Details</Text>
                </View>
                
                {ind.bankAccountName && (
                  <View style={styles.infoRow}>
                    <View style={styles.infoIcon}>
                      <Ionicons name="person-outline" size={18} color={Colors.textTertiary} />
                    </View>
                    <View style={styles.infoContent}>
                      <Text style={styles.infoLabel}>Account Name</Text>
                      <Text style={styles.infoValue}>{ind.bankAccountName}</Text>
                    </View>
                  </View>
                )}
                
                {ind.bankAccountNumber && (
                  <View style={styles.infoRow}>
                    <View style={styles.infoIcon}>
                      <Ionicons name="card-outline" size={18} color={Colors.textTertiary} />
                    </View>
                    <View style={styles.infoContent}>
                      <Text style={styles.infoLabel}>Account Number</Text>
                      <Text style={styles.infoValue}>{ind.bankAccountNumber}</Text>
                    </View>
                  </View>
                )}
                
                {ind.ifscCode && (
                  <View style={styles.infoRow}>
                    <View style={styles.infoIcon}>
                      <Ionicons name="business-outline" size={18} color={Colors.textTertiary} />
                    </View>
                    <View style={styles.infoContent}>
                      <Text style={styles.infoLabel}>IFSC Code</Text>
                      <Text style={styles.infoValue}>{ind.ifscCode}</Text>
                    </View>
                  </View>
                )}
              </Card>
            )}

            {/* Social Links */}
            {(ind.imdbUrl || ind.instagramUrl || ind.linkedinUrl || ind.twitterUrl || ind.youtubeUrl) && (
              <Card style={styles.section}>
                <View style={styles.sectionHeader}>
                  <View style={styles.sectionIcon}>
                    <Ionicons name="globe-outline" size={18} color={Colors.primary} />
                  </View>
                  <Text style={styles.sectionLabel}>Portfolio & Social</Text>
                </View>
                
                {ind.imdbUrl && (
                  <TouchableOpacity
                    style={styles.linkRow}
                    onPress={() => openUrl(ind.imdbUrl!)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.linkIcon}>
                      <Ionicons name="film-outline" size={18} color={Colors.primary} />
                    </View>
                    <Text style={styles.linkText}>IMDb Profile</Text>
                    <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />
                  </TouchableOpacity>
                )}
                
                {ind.instagramUrl && (
                  <TouchableOpacity
                    style={styles.linkRow}
                    onPress={() => openUrl(ind.instagramUrl!)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.linkIcon}>
                      <Ionicons name="logo-instagram" size={18} color={Colors.primary} />
                    </View>
                    <Text style={styles.linkText}>Instagram</Text>
                    <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />
                  </TouchableOpacity>
                )}
                
                {ind.linkedinUrl && (
                  <TouchableOpacity
                    style={styles.linkRow}
                    onPress={() => openUrl(ind.linkedinUrl!)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.linkIcon}>
                      <Ionicons name="logo-linkedin" size={18} color={Colors.primary} />
                    </View>
                    <Text style={styles.linkText}>LinkedIn</Text>
                    <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />
                  </TouchableOpacity>
                )}
                
                {ind.twitterUrl && (
                  <TouchableOpacity
                    style={styles.linkRow}
                    onPress={() => openUrl(ind.twitterUrl!)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.linkIcon}>
                      <Ionicons name="logo-twitter" size={18} color={Colors.primary} />
                    </View>
                    <Text style={styles.linkText}>Twitter</Text>
                    <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />
                  </TouchableOpacity>
                )}
                
                {ind.youtubeUrl && (
                  <TouchableOpacity
                    style={styles.linkRow}
                    onPress={() => openUrl(ind.youtubeUrl!)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.linkIcon}>
                      <Ionicons name="logo-youtube" size={18} color={Colors.error} />
                    </View>
                    <Text style={styles.linkText}>YouTube</Text>
                    <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />
                  </TouchableOpacity>
                )}
              </Card>
            )}
          </>
        )}

        {/* Company Profile */}
        {role === 'company' && comp && (
          <>
            <Card style={styles.profileCard}>
              <LinearGradient
                colors={[Colors.primary, Colors.primaryLight]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.gradientBanner}
              >
                <View style={styles.bannerPattern}>
                  <View style={styles.bannerCircle} />
                  <View style={[styles.bannerCircle, styles.bannerCircle2]} />
                  <View style={[styles.bannerCircle, styles.bannerCircle3]} />
                </View>
              </LinearGradient>

              <View style={styles.avatarContainer}>
                <View style={styles.avatarRing}>
                  <Avatar
                    src={comp.logoKey ?? undefined}
                    name={comp.companyName}
                    size="lg"
                    style={styles.avatar}
                  />
                </View>
              </View>

              <Text style={styles.displayName}>{comp.companyName}</Text>
              {comp.companyType && (
                <View style={styles.companyTypeChip}>
                  <Ionicons name="business-outline" size={14} color={Colors.primary} />
                  <Text style={styles.chipText}>{comp.companyType}</Text>
                </View>
              )}
              {comp.bio && <Text style={styles.bio}>{comp.bio}</Text>}
            </Card>

            {/* Profile Completion */}
            <Card style={styles.completionCard}>
              <View style={styles.completionHeader}>
                <View style={styles.completionLeft}>
                  <Text style={styles.completionTitle}>Profile Strength</Text>
                  <Text style={styles.completionSubtitle}>
                    {getCompletionLabel(profileScore)}
                  </Text>
                </View>
                <View style={[styles.completionBadge, { backgroundColor: getCompletionColor(profileScore) + '15' }]}>
                  <Text style={[styles.completionPercentage, { color: getCompletionColor(profileScore) }]}>
                    {profileScore}%
                  </Text>
                </View>
              </View>

              <View style={styles.progressContainer}>
                <View style={styles.progressBarBg}>
                  <View
                    style={[
                      styles.progressBarFill,
                      {
                        width: `${profileScore}%`,
                        backgroundColor: getCompletionColor(profileScore),
                      },
                    ]}
                  />
                </View>
              </View>

              {improvementTips.length > 0 && (
                <View style={styles.tipsSection}>
                  <View style={styles.tipsHeader}>
                    <Ionicons name="bulb-outline" size={18} color={Colors.warning} />
                    <Text style={styles.tipsLabel}>Quick Tips to Improve</Text>
                  </View>
                  {improvementTips.slice(0, 3).map((tip, idx) => (
                    <View key={idx} style={styles.tipItem}>
                      <View style={styles.tipIcon}>
                        <Ionicons name="checkmark-circle" size={16} color={Colors.primary} />
                      </View>
                      <Text style={styles.tipText}>{tip}</Text>
                    </View>
                  ))}
                </View>
              )}
            </Card>

            <Card style={styles.section}>
              <View style={styles.sectionHeader}>
                <View style={styles.sectionIcon}>
                  <Ionicons name="business-outline" size={18} color={Colors.primary} />
                </View>
                <Text style={styles.sectionLabel}>Company Information</Text>
              </View>
              <View style={styles.infoRow}>
                <View style={styles.infoIcon}>
                  <Ionicons 
                    name={comp.isGstVerified ? 'shield-checkmark-outline' : 'shield-outline'} 
                    size={18} 
                    color={comp.isGstVerified ? Colors.success : Colors.textTertiary} 
                  />
                </View>
                <View style={styles.infoContent}>
                  <Text style={styles.infoLabel}>GST Status</Text>
                  <Text style={styles.infoValue}>
                    {comp.isGstVerified ? 'Verified' : 'Not Verified'}
                  </Text>
                </View>
              </View>
              {comp.panNumber && (
                <View style={styles.infoRow}>
                  <View style={styles.infoIcon}>
                    <Ionicons name="card-outline" size={18} color={Colors.textTertiary} />
                  </View>
                  <View style={styles.infoContent}>
                    <Text style={styles.infoLabel}>PAN</Text>
                    <Text style={styles.infoValue}>{comp.panNumber}</Text>
                  </View>
                </View>
              )}
              {(comp.locationCity || comp.locationState) && (
                <View style={styles.infoRow}>
                  <View style={styles.infoIcon}>
                    <Ionicons name="location-outline" size={18} color={Colors.textTertiary} />
                  </View>
                  <View style={styles.infoContent}>
                    <Text style={styles.infoLabel}>Location</Text>
                    <Text style={styles.infoValue}>
                      {[comp.locationCity, comp.locationState].filter(Boolean).join(', ')}
                    </Text>
                  </View>
                </View>
              )}
            </Card>

            {/* Social Links */}
            {(comp.website || comp.instagramUrl || comp.linkedinUrl || comp.twitterUrl || comp.youtubeUrl) && (
              <Card style={styles.section}>
                <View style={styles.sectionHeader}>
                  <View style={styles.sectionIcon}>
                    <Ionicons name="globe-outline" size={18} color={Colors.primary} />
                  </View>
                  <Text style={styles.sectionLabel}>Online Presence</Text>
                </View>
                {comp.website && (
                  <TouchableOpacity
                    style={styles.linkRow}
                    onPress={() => openUrl(comp.website!)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.linkIcon}>
                      <Ionicons name="globe-outline" size={18} color={Colors.primary} />
                    </View>
                    <Text style={styles.linkText}>Website</Text>
                    <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />
                  </TouchableOpacity>
                )}
                {comp.instagramUrl && (
                  <TouchableOpacity
                    style={styles.linkRow}
                    onPress={() => openUrl(comp.instagramUrl!)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.linkIcon}>
                      <Ionicons name="logo-instagram" size={18} color={Colors.primary} />
                    </View>
                    <Text style={styles.linkText}>Instagram</Text>
                    <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />
                  </TouchableOpacity>
                )}
                {comp.linkedinUrl && (
                  <TouchableOpacity
                    style={styles.linkRow}
                    onPress={() => openUrl(comp.linkedinUrl!)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.linkIcon}>
                      <Ionicons name="logo-linkedin" size={18} color={Colors.primary} />
                    </View>
                    <Text style={styles.linkText}>LinkedIn</Text>
                    <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />
                  </TouchableOpacity>
                )}
                {comp.twitterUrl && (
                  <TouchableOpacity
                    style={styles.linkRow}
                    onPress={() => openUrl(comp.twitterUrl!)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.linkIcon}>
                      <Ionicons name="logo-twitter" size={18} color={Colors.primary} />
                    </View>
                    <Text style={styles.linkText}>Twitter</Text>
                    <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />
                  </TouchableOpacity>
                )}
                {comp.youtubeUrl && (
                  <TouchableOpacity
                    style={styles.linkRow}
                    onPress={() => openUrl(comp.youtubeUrl!)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.linkIcon}>
                      <Ionicons name="logo-youtube" size={18} color={Colors.error} />
                    </View>
                    <Text style={styles.linkText}>YouTube</Text>
                    <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />
                  </TouchableOpacity>
                )}
              </Card>
            )}

            {comp.aboutUs && (
              <Card style={styles.section}>
                <View style={styles.sectionHeader}>
                  <View style={styles.sectionIcon}>
                    <Ionicons name="people-outline" size={18} color={Colors.primary} />
                  </View>
                  <Text style={styles.sectionLabel}>About Company</Text>
                </View>
                <Text style={styles.aboutText}>{comp.aboutUs}</Text>
              </Card>
            )}
          </>
        )}

        {/* Vendor Profile */}
        {role === 'vendor' && vend && (
          <>
            <Card style={styles.profileCard}>
              <LinearGradient
                colors={[Colors.primary, Colors.primaryLight]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.gradientBanner}
              >
                <View style={styles.bannerPattern}>
                  <View style={styles.bannerCircle} />
                  <View style={[styles.bannerCircle, styles.bannerCircle2]} />
                  <View style={[styles.bannerCircle, styles.bannerCircle3]} />
                </View>
              </LinearGradient>

              <View style={styles.avatarContainer}>
                <View style={styles.avatarRing}>
                  <Avatar
                    src={vend.logoKey ?? undefined}
                    name={vend.companyName}
                    size="lg"
                    style={styles.avatar}
                  />
                </View>
              </View>

              <Text style={styles.displayName}>{vend.companyName}</Text>
              {vend.vendorServiceCategory && (
                <View style={styles.companyTypeChip}>
                  <Ionicons name="cube-outline" size={14} color={Colors.primary} />
                  <Text style={styles.chipText}>{vend.vendorServiceCategory}</Text>
                </View>
              )}
              {vend.bio && <Text style={styles.bio}>{vend.bio}</Text>}
            </Card>

            {/* Profile Completion */}
            <Card style={styles.completionCard}>
              <View style={styles.completionHeader}>
                <View style={styles.completionLeft}>
                  <Text style={styles.completionTitle}>Profile Strength</Text>
                  <Text style={styles.completionSubtitle}>
                    {getCompletionLabel(profileScore)}
                  </Text>
                </View>
                <View style={[styles.completionBadge, { backgroundColor: getCompletionColor(profileScore) + '15' }]}>
                  <Text style={[styles.completionPercentage, { color: getCompletionColor(profileScore) }]}>
                    {profileScore}%
                  </Text>
                </View>
              </View>

              <View style={styles.progressContainer}>
                <View style={styles.progressBarBg}>
                  <View
                    style={[
                      styles.progressBarFill,
                      {
                        width: `${profileScore}%`,
                        backgroundColor: getCompletionColor(profileScore),
                      },
                    ]}
                  />
                </View>
              </View>

              {improvementTips.length > 0 && (
                <View style={styles.tipsSection}>
                  <View style={styles.tipsHeader}>
                    <Ionicons name="bulb-outline" size={18} color={Colors.warning} />
                    <Text style={styles.tipsLabel}>Quick Tips to Improve</Text>
                  </View>
                  {improvementTips.slice(0, 3).map((tip, idx) => (
                    <View key={idx} style={styles.tipItem}>
                      <View style={styles.tipIcon}>
                        <Ionicons name="checkmark-circle" size={16} color={Colors.primary} />
                      </View>
                      <Text style={styles.tipText}>{tip}</Text>
                    </View>
                  ))}
                </View>
              )}
            </Card>

            <Card style={styles.section}>
              <View style={styles.sectionHeader}>
                <View style={styles.sectionIcon}>
                  <Ionicons name="cube-outline" size={18} color={Colors.primary} />
                </View>
                <Text style={styles.sectionLabel}>Vendor Information</Text>
              </View>
              <View style={styles.infoRow}>
                <View style={styles.infoIcon}>
                  <Ionicons 
                    name={vend.isGstVerified ? 'shield-checkmark-outline' : 'shield-outline'} 
                    size={18} 
                    color={vend.isGstVerified ? Colors.success : Colors.textTertiary} 
                  />
                </View>
                <View style={styles.infoContent}>
                  <Text style={styles.infoLabel}>GST Status</Text>
                  <Text style={styles.infoValue}>
                    {vend.isGstVerified ? 'Verified' : 'Not Verified'}
                  </Text>
                </View>
              </View>
              {(vend.locationCity || vend.locationState) && (
                <View style={styles.infoRow}>
                  <View style={styles.infoIcon}>
                    <Ionicons name="location-outline" size={18} color={Colors.textTertiary} />
                  </View>
                  <View style={styles.infoContent}>
                    <Text style={styles.infoLabel}>Location</Text>
                    <Text style={styles.infoValue}>
                      {[vend.locationCity, vend.locationState].filter(Boolean).join(', ')}
                    </Text>
                  </View>
                </View>
              )}
            </Card>

            {/* Social Links */}
            {(vend.website || vend.instagramUrl || vend.linkedinUrl || vend.twitterUrl || vend.youtubeUrl) && (
              <Card style={styles.section}>
                <View style={styles.sectionHeader}>
                  <View style={styles.sectionIcon}>
                    <Ionicons name="globe-outline" size={18} color={Colors.primary} />
                  </View>
                  <Text style={styles.sectionLabel}>Online Presence</Text>
                </View>
                {vend.website && (
                  <TouchableOpacity
                    style={styles.linkRow}
                    onPress={() => openUrl(vend.website!)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.linkIcon}>
                      <Ionicons name="globe-outline" size={18} color={Colors.primary} />
                    </View>
                    <Text style={styles.linkText}>Website</Text>
                    <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />
                  </TouchableOpacity>
                )}
                {vend.instagramUrl && (
                  <TouchableOpacity
                    style={styles.linkRow}
                    onPress={() => openUrl(vend.instagramUrl!)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.linkIcon}>
                      <Ionicons name="logo-instagram" size={18} color={Colors.primary} />
                    </View>
                    <Text style={styles.linkText}>Instagram</Text>
                    <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />
                  </TouchableOpacity>
                )}
                {vend.linkedinUrl && (
                  <TouchableOpacity
                    style={styles.linkRow}
                    onPress={() => openUrl(vend.linkedinUrl!)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.linkIcon}>
                      <Ionicons name="logo-linkedin" size={18} color={Colors.primary} />
                    </View>
                    <Text style={styles.linkText}>LinkedIn</Text>
                    <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />
                  </TouchableOpacity>
                )}
                {vend.twitterUrl && (
                  <TouchableOpacity
                    style={styles.linkRow}
                    onPress={() => openUrl(vend.twitterUrl!)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.linkIcon}>
                      <Ionicons name="logo-twitter" size={18} color={Colors.primary} />
                    </View>
                    <Text style={styles.linkText}>Twitter</Text>
                    <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />
                  </TouchableOpacity>
                )}
                {vend.youtubeUrl && (
                  <TouchableOpacity
                    style={styles.linkRow}
                    onPress={() => openUrl(vend.youtubeUrl!)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.linkIcon}>
                      <Ionicons name="logo-youtube" size={18} color={Colors.error} />
                    </View>
                    <Text style={styles.linkText}>YouTube</Text>
                    <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />
                  </TouchableOpacity>
                )}
              </Card>
            )}

            {vend.aboutUs && (
              <Card style={styles.section}>
                <View style={styles.sectionHeader}>
                  <View style={styles.sectionIcon}>
                    <Ionicons name="people-outline" size={18} color={Colors.primary} />
                  </View>
                  <Text style={styles.sectionLabel}>About Us</Text>
                </View>
                <Text style={styles.aboutText}>{vend.aboutUs}</Text>
              </Card>
            )}
          </>
        )}

        {/* Action Buttons */}
        <View style={styles.actionsSection}>
          <TouchableOpacity
            style={styles.editProfileButton}
            onPress={() => navigation.navigate('ProfileEdit')}
            activeOpacity={0.7}
          >
            <Ionicons name="create-outline" size={20} color={Colors.primary} style={styles.actionButtonIcon} />
            <Text style={styles.editProfileButtonText}>Edit Profile</Text>
          </TouchableOpacity>

          {(role === 'company' || role === 'vendor') && (
            <>
              <TouchableOpacity
                style={styles.teamButton}
                onPress={handleTeamManagement}
                activeOpacity={0.7}
              >
                <Ionicons name="people-outline" size={20} color={Colors.primary} style={styles.actionButtonIcon} />
                <Text style={styles.teamButtonText}>Team Management</Text>
              </TouchableOpacity>
            </>
          )}

          <TouchableOpacity
            style={styles.settingsButton}
            onPress={() => navigation.navigate('Settings')}
            activeOpacity={0.7}
          >
            <Ionicons name="settings-outline" size={20} color={Colors.primary} style={styles.actionButtonIcon} />
            <Text style={styles.settingsButtonText}>Settings</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.logoutButton}
            onPress={handleLogout}
            activeOpacity={0.7}
          >
            <Ionicons name="log-out-outline" size={20} color={Colors.surface} style={styles.actionButtonIcon} />
            <Text style={styles.logoutButtonText}>Logout</Text>
          </TouchableOpacity>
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
    padding: Spacing.md,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    ...Typography.body,
    color: Colors.error,
    marginBottom: Spacing.lg,
  },
  
  // Profile Card
  profileCard: {
    marginBottom: Spacing.lg,
    padding: 0,
    overflow: 'visible',
    ...Shadows.md,
    paddingBottom: Spacing.xl,
    paddingHorizontal: Spacing.lg,
  },
  gradientBanner: {
    height: 160,
    position: 'relative',
    overflow: 'hidden',
    borderTopLeftRadius: Spacing.borderRadiusLg,
    borderTopRightRadius: Spacing.borderRadiusLg,
    borderBottomLeftRadius: Spacing.borderRadiusLg,
    borderBottomRightRadius: Spacing.borderRadiusLg,
  },
  bannerPattern: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  bannerCircle: {
    position: 'absolute',
    borderRadius: 9999,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  bannerCircle2: {
    width: 80,
    height: 80,
    top: -20,
    right: 20,
  },
  bannerCircle3: {
    width: 60,
    height: 60,
    bottom: 10,
    left: 30,
  },
  avatarContainer: {
    alignItems: 'center',
    marginTop: -80,
  },
  avatarRing: {
    padding: 5,
    backgroundColor: Colors.surface,
    borderRadius: 60,
    ...Shadows.lg,
    borderWidth: 3,
    borderColor: Colors.surface,
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
  },
  displayName: {
    ...Typography.h1,
    color: Colors.text,
    textAlign: 'center',
    marginTop: Spacing.lg,
    marginBottom: Spacing.md,
    fontSize: 22,
    fontWeight: '700',
  },
  bio: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: Spacing.sm,
    paddingHorizontal: Spacing.xl,
    lineHeight: 22,
  },
  genresWrapper: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  chipsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.lg,
    marginBottom: Spacing.md,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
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
  companyTypeChip: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: Spacing.borderRadiusFull,
    marginTop: Spacing.sm,
  },
  
  // Completion Card
  completionCard: {
    marginBottom: Spacing.lg,
    padding: Spacing.xl,
    ...Shadows.sm,
  },
  completionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.lg,
    paddingBottom: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  completionLeft: {
    flex: 1,
  },
  completionTitle: {
    ...Typography.captionBold,
    color: Colors.text,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    fontSize: 13,
    fontWeight: '700',
  },
  completionSubtitle: {
    ...Typography.small,
    color: Colors.textSecondary,
    marginTop: 4,
    fontSize: 13,
  },
  completionBadge: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: Spacing.borderRadiusFull,
    minWidth: 70,
    alignItems: 'center',
  },
  completionPercentage: {
    fontSize: 24,
    fontWeight: '700',
  },
  progressContainer: {
    marginBottom: Spacing.lg,
  },
  progressBarBg: {
    height: 10,
    backgroundColor: Colors.borderLight,
    borderRadius: Spacing.borderRadiusFull,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: Spacing.borderRadiusFull,
  },
  tipsSection: {
    marginTop: Spacing.lg,
    paddingTop: Spacing.lg,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
  tipsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  tipsLabel: {
    ...Typography.captionBold,
    color: Colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  tipItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  tipIcon: {
    marginTop: 2,
  },
  tipText: {
    ...Typography.caption,
    color: Colors.text,
    flex: 1,
    lineHeight: 22,
    fontSize: 13,
  },
  
  // Stats Row
  statsRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  statCard: {
    flex: 1,
    padding: Spacing.lg,
    alignItems: 'center',
    ...Shadows.sm,
    minHeight: 110,
  },
  statIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  statValue: {
    ...Typography.h2,
    color: Colors.text,
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 4,
  },
  statLabel: {
    ...Typography.small,
    color: Colors.textTertiary,
    textAlign: 'center',
    fontSize: 12,
  },
  
  // Sections
  section: {
    marginBottom: Spacing.lg,
    padding: Spacing.lg,
    ...Shadows.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.lg,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  sectionIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionLabel: {
    ...Typography.captionBold,
    color: Colors.text,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    fontSize: 12,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  skillChip: {
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Spacing.borderRadiusFull,
  },
  skillChipText: {
    ...Typography.small,
    color: Colors.primary,
    fontWeight: '600',
  },
  
  // Info Rows
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  infoIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  infoContent: {
    flex: 1,
  },
  infoLabel: {
    ...Typography.small,
    color: Colors.textTertiary,
    marginBottom: 2,
  },
  infoValue: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '500',
  },
  
  // Link Rows
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  linkIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  linkText: {
    ...Typography.body,
    color: Colors.text,
    flex: 1,
  },
  
  // About Text
  aboutText: {
    ...Typography.body,
    color: Colors.text,
    lineHeight: 24,
  },
  actionsSection: {
    marginTop: Spacing.lg,
    marginBottom: Spacing.lg,
    gap: Spacing.sm,
  },
  actionButtonIcon: {
    marginRight: Spacing.sm,
  },
  editProfileButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderRadius: Spacing.borderRadiusLg,
    backgroundColor: '#EEF2FF',
  },
  editProfileButtonText: {
    ...Typography.bodyBold,
    color: Colors.primary,
    fontSize: 15,
  },
  teamButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderRadius: Spacing.borderRadiusLg,
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: Colors.primary,
  },
  teamButtonText: {
    ...Typography.bodyBold,
    color: Colors.primary,
    fontSize: 15,
  },
  settingsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderRadius: Spacing.borderRadiusLg,
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: Colors.primary,
  },
  settingsButtonText: {
    ...Typography.bodyBold,
    color: Colors.primary,
    fontSize: 15,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderRadius: Spacing.borderRadiusLg,
    backgroundColor: '#EF4444',
  },
  logoutButtonText: {
    ...Typography.bodyBold,
    color: Colors.surface,
    fontSize: 15,
  },
});
