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
  Clipboard,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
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

// Profile strength helper functions
function getProfileStatus(score: number): string {
  if (score >= 90) return 'Excellent';
  if (score >= 70) return 'Good';
  if (score >= 50) return 'Fair';
  return 'Incomplete';
}

function getCompletionBadgeStyle(score: number): { backgroundColor: string } {
  if (score >= 70) return { backgroundColor: '#DCFCE7' };
  if (score >= 50) return { backgroundColor: '#FEF3C7' };
  return { backgroundColor: '#FECACA' };
}

function getCompletionBadgeTextStyle(score: number): { color: string } {
  if (score >= 70) return { color: '#15803D' };
  if (score >= 50) return { color: '#92400E' };
  return { color: '#991B1B' };
}

function getProgressColor(score: number): string {
  if (score >= 70) return Colors.success;
  if (score >= 50) return Colors.warning;
  return Colors.error;
}

export default function ProfileViewScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const authUser = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const [profile, setProfile] = useState<User | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [profileScore, setProfileScore] = useState(0);
  const [improvementTips, setImprovementTips] = useState<string[]>([]);

  const fetchProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getMyProfile() as any;
      setProfile(data);

      // Calculate profile completion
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

  const copyToClipboard = (text: string, label: string) => {
    Clipboard.setString(text);
    Alert.alert('Copied', `${label} copied to clipboard`);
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
        contentContainerStyle={[styles.content, { paddingBottom: 90 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Individual Profile */}
        {role === 'individual' && ind && (
          <>
            <Card style={styles.profileCard}>
              {/* Gradient Banner */}
              <View style={styles.gradientBanner} />

              {/* Avatar */}
              <View style={styles.avatarContainer}>
                <Avatar
                  src={ind.avatarKey ?? undefined}
                  name={ind.displayName}
                  size="lg"
                  style={styles.avatar}
                />
              </View>

              {/* Info */}
              <Text style={styles.displayName}>{ind.displayName}</Text>
              {ind.bio && <Text style={styles.bio}>{ind.bio}</Text>}
              {ind.genres && ind.genres.length > 0 && (
                <View style={styles.genresContainer}>
                  {ind.genres.slice(0, 3).map((g, i) => (
                    <View key={i} style={styles.genreChip}>
                      <Ionicons name="film-outline" size={14} color={Colors.primary} />
                      <Text style={styles.genreText}>{g}</Text>
                    </View>
                  ))}
                  {ind.genres.length > 3 && (
                    <View style={styles.genreChip}>
                      <Text style={styles.genreText}>+{ind.genres.length - 3}</Text>
                    </View>
                  )}
                </View>
              )}
            </Card>

            {/* Profile Completion - Profile Strength with progress bar */}
            <Card style={styles.completionCard}>
              <View style={styles.completionHeader}>
                <View>
                  <Text style={styles.completionTitle}>PROFILE STRENGTH</Text>
                  <Text style={styles.completionStatusText}>{getProfileStatus(profileScore)}</Text>
                </View>
                <View style={[styles.completionBadge, getCompletionBadgeStyle(profileScore)]}>
                  <Text style={[styles.completionBadgeText, getCompletionBadgeTextStyle(profileScore)]}>{profileScore}%</Text>
                </View>
              </View>
              
              {/* Progress Bar */}
              <View style={styles.progressBarBg}>
                <View style={[styles.progressBarFill, { width: `${profileScore}%`, backgroundColor: getProgressColor(profileScore) }]} />
              </View>
              
              {/* Quick Tips */}
              {improvementTips.length > 0 && (
                <View style={styles.tipsSection}>
                  <View style={styles.tipsHeader}>
                    <Ionicons name="bulb-outline" size={18} color={Colors.warning} />
                    <Text style={styles.tipsTitle}>Quick Tips to Improve</Text>
                  </View>
                  {improvementTips.slice(0, 3).map((tip, idx) => (
                    <View key={idx} style={styles.tipItem}>
                      <Ionicons name="checkmark-circle" size={16} color={Colors.success} />
                      <Text style={styles.tipText}>{tip}</Text>
                    </View>
                  ))}
                </View>
              )}
            </Card>

            {/* Stat Cards Row */}
            <View style={styles.statCardsRow}>
              <Card style={styles.statCard}>
                <View style={styles.statCardIconContainer}>
                  <Ionicons name="briefcase-outline" size={24} color={Colors.primary} />
                </View>
                <Text style={styles.statCardValue}>{ind.skills.length}</Text>
                <Text style={styles.statCardLabel}>Skills</Text>
              </Card>
              <Card style={styles.statCard}>
                <View style={styles.statCardIconContainer}>
                  <Ionicons name="star-outline" size={24} color={Colors.warning} />
                </View>
                <Text style={styles.statCardValue}>{reviews.length}</Text>
                <Text style={styles.statCardLabel}>Reviews</Text>
              </Card>
              <Card style={styles.statCard}>
                <View style={styles.statCardIconContainer}>
                  <Ionicons name="calendar-outline" size={24} color={Colors.success} />
                </View>
                <Text style={styles.statCardValue}>
                  {ind.dailyBudget ? `₹${(ind.dailyBudget / 100).toLocaleString('en-IN')}` : '—'}
                </Text>
                <Text style={styles.statCardLabel}>Daily Rate</Text>
              </Card>
            </View>

            {ind.skills.length > 0 && (
              <Card style={styles.section}>
                <View style={styles.sectionHeaderNew}>
                  <View style={styles.sectionIconCircle}>
                    <Ionicons name="briefcase-outline" size={18} color={Colors.primary} />
                  </View>
                  <Text style={styles.sectionLabelNew}>SKILLS & EXPERTISE</Text>
                </View>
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
              <View style={styles.sectionHeaderNew}>
                <View style={styles.sectionIconCircle}>
                  <Ionicons name="person-outline" size={18} color={Colors.primary} />
                </View>
                <Text style={styles.sectionLabelNew}>PERSONAL INFORMATION</Text>
              </View>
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
                    Daily Rate: ₹{(ind.dailyBudget / 100).toLocaleString('en-IN')}/day
                  </Text>
                </View>
              )}
              {ind.panNumber && (
                <View style={styles.detailRow}>
                  <Ionicons name="card-outline" size={18} color={Colors.textTertiary} />
                  <Text style={styles.detailText}>PAN: {ind.panNumber}</Text>
                </View>
              )}
              {ind.gstNumber && (
                <View style={styles.detailRow}>
                  <Ionicons name="receipt-outline" size={18} color={Colors.textTertiary} />
                  <Text style={styles.detailText}>GSTIN: {ind.gstNumber}</Text>
                </View>
              )}
            </Card>

            {/* Bank Details */}
            {(ind.bankAccountName || ind.bankAccountNumber || ind.ifscCode) && (
              <Card style={styles.section}>
                <View style={styles.sectionHeaderNew}>
                  <View style={styles.sectionIconCircle}>
                    <Ionicons name="business-outline" size={18} color={Colors.primary} />
                  </View>
                  <Text style={styles.sectionLabelNew}>BANK DETAILS</Text>
                </View>
                {ind.bankAccountName && (
                  <View style={styles.detailRow}>
                    <Ionicons name="person-outline" size={18} color={Colors.textTertiary} />
                    <Text style={styles.detailText}>Account Name: {ind.bankAccountName}</Text>
                  </View>
                )}
                {ind.bankAccountNumber && (
                  <View style={styles.detailRow}>
                    <Ionicons name="card-outline" size={18} color={Colors.textTertiary} />
                    <Text style={styles.detailText}>Account No: {ind.bankAccountNumber}</Text>
                  </View>
                )}
                {ind.ifscCode && (
                  <View style={styles.detailRow}>
                    <Ionicons name="business-outline" size={18} color={Colors.textTertiary} />
                    <Text style={styles.detailText}>IFSC: {ind.ifscCode}</Text>
                  </View>
                )}
                {ind.bankName && (
                  <View style={styles.detailRow}>
                    <Ionicons name="home-outline" size={18} color={Colors.textTertiary} />
                    <Text style={styles.detailText}>Bank: {ind.bankName}</Text>
                  </View>
                )}
              </Card>
            )}

            {/* Social Links */}
            {(ind.imdbUrl || ind.instagramUrl || ind.linkedinUrl || ind.twitterUrl || ind.youtubeUrl) && (
              <Card style={styles.section}>
                <View style={styles.sectionHeaderNew}>
                  <View style={styles.sectionIconCircle}>
                    <Ionicons name="globe-outline" size={18} color={Colors.primary} />
                  </View>
                  <Text style={styles.sectionLabelNew}>PORTFOLIO & SOCIAL</Text>
                </View>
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
                {ind.linkedinUrl && (
                  <TouchableOpacity
                    style={styles.linkRow}
                    onPress={() => openUrl(ind.linkedinUrl!)}
                  >
                    <Ionicons name="logo-linkedin" size={18} color={Colors.primary} />
                    <Text style={styles.linkText}>LinkedIn</Text>
                    <Ionicons name="open-outline" size={14} color={Colors.textTertiary} />
                  </TouchableOpacity>
                )}
                {ind.twitterUrl && (
                  <TouchableOpacity
                    style={styles.linkRow}
                    onPress={() => openUrl(ind.twitterUrl!)}
                  >
                    <Ionicons name="logo-twitter" size={18} color={Colors.primary} />
                    <Text style={styles.linkText}>Twitter</Text>
                    <Ionicons name="open-outline" size={14} color={Colors.textTertiary} />
                  </TouchableOpacity>
                )}
                {ind.youtubeUrl && (
                  <TouchableOpacity
                    style={styles.linkRow}
                    onPress={() => openUrl(ind.youtubeUrl!)}
                  >
                    <Ionicons name="logo-youtube" size={18} color={Colors.error} />
                    <Text style={styles.linkText}>YouTube</Text>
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
            <Card style={styles.profileCard}>
              {/* Gradient Banner */}
              <View style={styles.gradientBanner} />

              {/* Avatar */}
              <View style={styles.avatarContainer}>
                <Avatar
                  src={comp.logoKey ?? undefined}
                  name={comp.companyName}
                  size="lg"
                  style={styles.avatar}
                />
              </View>

              {/* Info */}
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
              <CircularProfileBadge percentage={profileScore} size="md" />
              {improvementTips.length > 0 && (
                <View style={styles.tipsSection}>
                  <Text style={styles.tipsLabel}>Quick Tips:</Text>
                  {improvementTips.slice(0, 2).map((tip, idx) => (
                    <View key={idx} style={styles.tipItem}>
                      <Ionicons name="ellipse" size={16} color={Colors.primary} />
                      <Text style={styles.tipText}>{tip}</Text>
                    </View>
                  ))}
                </View>
              )}
            </Card>

            <Card style={styles.section}>
              <View style={styles.sectionHeaderNew}>
                <View style={styles.sectionIconCircle}>
                  <Ionicons name="business-outline" size={18} color={Colors.primary} />
                </View>
                <Text style={styles.sectionLabelNew}>COMPANY INFORMATION</Text>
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
                  <Ionicons name="home-outline" size={18} color={Colors.textTertiary} />
                  <Text style={styles.detailText}>{comp.address}</Text>
                </View>
              )}
              <View style={styles.detailRow}>
                <Ionicons name="shield-checkmark-outline" size={18} color={comp.isGstVerified ? Colors.success : Colors.textTertiary} />
                <Text style={styles.detailText}>
                  GST: {comp.isGstVerified ? 'Verified' : 'Not Verified'}
                </Text>
              </View>
              {comp.gstNumber && (
                <View style={styles.detailRow}>
                  <Ionicons name="shield-outline" size={18} color={Colors.textTertiary} />
                  <Text style={styles.detailText}>GSTIN: {comp.gstNumber}</Text>
                </View>
              )}
              {comp.panNumber && (
                <TouchableOpacity
                  style={styles.copyableRow}
                  onPress={() => copyToClipboard(comp.panNumber!, 'PAN')}
                  activeOpacity={0.7}
                >
                  <Ionicons name="card-outline" size={18} color={Colors.textTertiary} />
                  <Text style={styles.detailText}>PAN: {comp.panNumber}</Text>
                  <Ionicons name="copy-outline" size={16} color={Colors.primary} style={{ marginLeft: 'auto' }} />
                </TouchableOpacity>
              )}
            </Card>

            {/* Bank Details */}
            {(comp.bankAccountName || comp.bankAccountNumber || comp.ifscCode) && (
              <Card style={styles.section}>
                <View style={styles.sectionHeaderNew}>
                  <View style={styles.sectionIconCircle}>
                    <Ionicons name="business-outline" size={18} color={Colors.primary} />
                  </View>
                  <Text style={styles.sectionLabelNew}>BANK DETAILS</Text>
                </View>
                {comp.bankAccountName && (
                  <View style={styles.detailRow}>
                    <Ionicons name="person-outline" size={18} color={Colors.textTertiary} />
                    <Text style={styles.detailText}>Account Name: {comp.bankAccountName}</Text>
                  </View>
                )}
                {comp.bankAccountNumber && (
                  <TouchableOpacity
                    style={styles.copyableRow}
                    onPress={() => copyToClipboard(comp.bankAccountNumber!, 'Account Number')}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="card-outline" size={18} color={Colors.textTertiary} />
                    <Text style={styles.detailText}>Account No: {comp.bankAccountNumber}</Text>
                    <Ionicons name="copy-outline" size={16} color={Colors.primary} style={{ marginLeft: 'auto' }} />
                  </TouchableOpacity>
                )}
                {comp.ifscCode && (
                  <TouchableOpacity
                    style={styles.copyableRow}
                    onPress={() => copyToClipboard(comp.ifscCode!, 'IFSC Code')}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="business-outline" size={18} color={Colors.textTertiary} />
                    <Text style={styles.detailText}>IFSC: {comp.ifscCode}</Text>
                    <Ionicons name="copy-outline" size={16} color={Colors.primary} style={{ marginLeft: 'auto' }} />
                  </TouchableOpacity>
                )}
                {comp.bankName && (
                  <View style={styles.detailRow}>
                    <Ionicons name="home-outline" size={18} color={Colors.textTertiary} />
                    <Text style={styles.detailText}>Bank: {comp.bankName}</Text>
                  </View>
                )}
              </Card>
            )}

            {/* Social Links */}
            {(comp.website || comp.instagramUrl || comp.linkedinUrl || comp.twitterUrl || comp.youtubeUrl || comp.vimeoUrl || comp.imdbUrl) && (
              <Card style={styles.section}>
                <View style={styles.sectionHeaderNew}>
                  <View style={styles.sectionIconCircle}>
                    <Ionicons name="globe-outline" size={18} color={Colors.primary} />
                  </View>
                  <Text style={styles.sectionLabelNew}>ONLINE PRESENCE</Text>
                </View>
                {comp.website && (
                  <TouchableOpacity
                    style={styles.linkRow}
                    onPress={() => openUrl(comp.website!)}
                  >
                    <Ionicons name="globe-outline" size={18} color={Colors.primary} />
                    <Text style={styles.linkText}>Website</Text>
                    <Ionicons name="open-outline" size={14} color={Colors.textTertiary} />
                  </TouchableOpacity>
                )}
                {comp.imdbUrl && (
                  <TouchableOpacity
                    style={styles.linkRow}
                    onPress={() => openUrl(comp.imdbUrl!)}
                  >
                    <Ionicons name="film-outline" size={18} color={Colors.primary} />
                    <Text style={styles.linkText}>IMDb</Text>
                    <Ionicons name="open-outline" size={14} color={Colors.textTertiary} />
                  </TouchableOpacity>
                )}
                {comp.instagramUrl && (
                  <TouchableOpacity
                    style={styles.linkRow}
                    onPress={() => openUrl(comp.instagramUrl!)}
                  >
                    <Ionicons name="logo-instagram" size={18} color={Colors.primary} />
                    <Text style={styles.linkText}>Instagram</Text>
                    <Ionicons name="open-outline" size={14} color={Colors.textTertiary} />
                  </TouchableOpacity>
                )}
                {comp.linkedinUrl && (
                  <TouchableOpacity
                    style={styles.linkRow}
                    onPress={() => openUrl(comp.linkedinUrl!)}
                  >
                    <Ionicons name="logo-linkedin" size={18} color={Colors.primary} />
                    <Text style={styles.linkText}>LinkedIn</Text>
                    <Ionicons name="open-outline" size={14} color={Colors.textTertiary} />
                  </TouchableOpacity>
                )}
                {comp.twitterUrl && (
                  <TouchableOpacity
                    style={styles.linkRow}
                    onPress={() => openUrl(comp.twitterUrl!)}
                  >
                    <Ionicons name="logo-twitter" size={18} color={Colors.primary} />
                    <Text style={styles.linkText}>Twitter</Text>
                    <Ionicons name="open-outline" size={14} color={Colors.textTertiary} />
                  </TouchableOpacity>
                )}
                {comp.youtubeUrl && (
                  <TouchableOpacity
                    style={styles.linkRow}
                    onPress={() => openUrl(comp.youtubeUrl!)}
                  >
                    <Ionicons name="logo-youtube" size={18} color={Colors.error} />
                    <Text style={styles.linkText}>YouTube</Text>
                    <Ionicons name="open-outline" size={14} color={Colors.textTertiary} />
                  </TouchableOpacity>
                )}
                {comp.vimeoUrl && (
                  <TouchableOpacity
                    style={styles.linkRow}
                    onPress={() => openUrl(comp.vimeoUrl!)}
                  >
                    <Ionicons name="videocam-outline" size={18} color={Colors.primary} />
                    <Text style={styles.linkText}>Vimeo</Text>
                    <Ionicons name="open-outline" size={14} color={Colors.textTertiary} />
                  </TouchableOpacity>
                )}
              </Card>
            )}

            {comp.aboutUs && (
              <Card style={styles.section}>
                <View style={styles.sectionHeaderNew}>
                  <View style={styles.sectionIconCircle}>
                    <Ionicons name="people-outline" size={18} color={Colors.primary} />
                  </View>
                  <Text style={styles.sectionLabelNew}>ABOUT COMPANY</Text>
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
              {/* Gradient Banner */}
              <View style={styles.gradientBanner} />

              {/* Avatar */}
              <View style={styles.avatarContainer}>
                <Avatar
                  src={vend.logoKey ?? undefined}
                  name={vend.companyName}
                  size="lg"
                  style={styles.avatar}
                />
              </View>

              {/* Info */}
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
              <CircularProfileBadge percentage={profileScore} size="md" />
              {improvementTips.length > 0 && (
                <View style={styles.tipsSection}>
                  <Text style={styles.tipsLabel}>Quick Tips:</Text>
                  {improvementTips.slice(0, 2).map((tip, idx) => (
                    <View key={idx} style={styles.tipItem}>
                      <Ionicons name="ellipse" size={16} color={Colors.primary} />
                      <Text style={styles.tipText}>{tip}</Text>
                    </View>
                  ))}
                </View>
              )}
            </Card>

            <Card style={styles.section}>
              <View style={styles.sectionHeaderNew}>
                <View style={styles.sectionIconCircle}>
                  <Ionicons name="business-outline" size={18} color={Colors.primary} />
                </View>
                <Text style={styles.sectionLabelNew}>BUSINESS INFORMATION</Text>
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
                  <Ionicons name="home-outline" size={18} color={Colors.textTertiary} />
                  <Text style={styles.detailText}>{vend.address}</Text>
                </View>
              )}
              <View style={styles.detailRow}>
                <Ionicons name="shield-checkmark-outline" size={18} color={vend.isGstVerified ? Colors.success : Colors.textTertiary} />
                <Text style={styles.detailText}>
                  GST: {vend.isGstVerified ? 'Verified' : 'Not Verified'}
                </Text>
              </View>
              {vend.gstNumber && (
                <View style={styles.detailRow}>
                  <Ionicons name="shield-outline" size={18} color={Colors.textTertiary} />
                  <Text style={styles.detailText}>GSTIN: {vend.gstNumber}</Text>
                </View>
              )}
              {vend.panNumber && (
                <TouchableOpacity
                  style={styles.copyableRow}
                  onPress={() => copyToClipboard(vend.panNumber!, 'PAN')}
                  activeOpacity={0.7}
                >
                  <Ionicons name="card-outline" size={18} color={Colors.textTertiary} />
                  <Text style={styles.detailText}>PAN: {vend.panNumber}</Text>
                  <Ionicons name="copy-outline" size={16} color={Colors.primary} style={{ marginLeft: 'auto' }} />
                </TouchableOpacity>
              )}
            </Card>

            {/* Bank Details */}
            {(vend.bankAccountName || vend.bankAccountNumber || vend.ifscCode) && (
              <Card style={styles.section}>
                <View style={styles.sectionHeaderNew}>
                  <View style={styles.sectionIconCircle}>
                    <Ionicons name="business-outline" size={18} color={Colors.primary} />
                  </View>
                  <Text style={styles.sectionLabelNew}>BANK DETAILS</Text>
                </View>
                {vend.bankAccountName && (
                  <View style={styles.detailRow}>
                    <Ionicons name="person-outline" size={18} color={Colors.textTertiary} />
                    <Text style={styles.detailText}>Account Name: {vend.bankAccountName}</Text>
                  </View>
                )}
                {vend.bankAccountNumber && (
                  <TouchableOpacity
                    style={styles.copyableRow}
                    onPress={() => copyToClipboard(vend.bankAccountNumber!, 'Account Number')}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="card-outline" size={18} color={Colors.textTertiary} />
                    <Text style={styles.detailText}>Account No: {vend.bankAccountNumber}</Text>
                    <Ionicons name="copy-outline" size={16} color={Colors.primary} style={{ marginLeft: 'auto' }} />
                  </TouchableOpacity>
                )}
                {vend.ifscCode && (
                  <TouchableOpacity
                    style={styles.copyableRow}
                    onPress={() => copyToClipboard(vend.ifscCode!, 'IFSC Code')}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="business-outline" size={18} color={Colors.textTertiary} />
                    <Text style={styles.detailText}>IFSC: {vend.ifscCode}</Text>
                    <Ionicons name="copy-outline" size={16} color={Colors.primary} style={{ marginLeft: 'auto' }} />
                  </TouchableOpacity>
                )}
                {vend.bankName && (
                  <View style={styles.detailRow}>
                    <Ionicons name="home-outline" size={18} color={Colors.textTertiary} />
                    <Text style={styles.detailText}>Bank: {vend.bankName}</Text>
                  </View>
                )}
              </Card>
            )}

            {/* Social Links */}
            {(vend.website || vend.instagramUrl || vend.linkedinUrl || vend.twitterUrl || vend.youtubeUrl || vend.vimeoUrl || vend.imdbUrl) && (
              <Card style={styles.section}>
                <View style={styles.sectionHeaderNew}>
                  <View style={styles.sectionIconCircle}>
                    <Ionicons name="globe-outline" size={18} color={Colors.primary} />
                  </View>
                  <Text style={styles.sectionLabelNew}>ONLINE PRESENCE</Text>
                </View>
                {vend.website && (
                  <TouchableOpacity
                    style={styles.linkRow}
                    onPress={() => openUrl(vend.website!)}
                  >
                    <Ionicons name="globe-outline" size={18} color={Colors.primary} />
                    <Text style={styles.linkText}>Website</Text>
                    <Ionicons name="open-outline" size={14} color={Colors.textTertiary} />
                  </TouchableOpacity>
                )}
                {vend.imdbUrl && (
                  <TouchableOpacity
                    style={styles.linkRow}
                    onPress={() => openUrl(vend.imdbUrl!)}
                  >
                    <Ionicons name="film-outline" size={18} color={Colors.primary} />
                    <Text style={styles.linkText}>IMDb</Text>
                    <Ionicons name="open-outline" size={14} color={Colors.textTertiary} />
                  </TouchableOpacity>
                )}
                {vend.instagramUrl && (
                  <TouchableOpacity
                    style={styles.linkRow}
                    onPress={() => openUrl(vend.instagramUrl!)}
                  >
                    <Ionicons name="logo-instagram" size={18} color={Colors.primary} />
                    <Text style={styles.linkText}>Instagram</Text>
                    <Ionicons name="open-outline" size={14} color={Colors.textTertiary} />
                  </TouchableOpacity>
                )}
                {vend.linkedinUrl && (
                  <TouchableOpacity
                    style={styles.linkRow}
                    onPress={() => openUrl(vend.linkedinUrl!)}
                  >
                    <Ionicons name="logo-linkedin" size={18} color={Colors.primary} />
                    <Text style={styles.linkText}>LinkedIn</Text>
                    <Ionicons name="open-outline" size={14} color={Colors.textTertiary} />
                  </TouchableOpacity>
                )}
                {vend.twitterUrl && (
                  <TouchableOpacity
                    style={styles.linkRow}
                    onPress={() => openUrl(vend.twitterUrl!)}
                  >
                    <Ionicons name="logo-twitter" size={18} color={Colors.primary} />
                    <Text style={styles.linkText}>Twitter</Text>
                    <Ionicons name="open-outline" size={14} color={Colors.textTertiary} />
                  </TouchableOpacity>
                )}
                {vend.youtubeUrl && (
                  <TouchableOpacity
                    style={styles.linkRow}
                    onPress={() => openUrl(vend.youtubeUrl!)}
                  >
                    <Ionicons name="logo-youtube" size={18} color={Colors.error} />
                    <Text style={styles.linkText}>YouTube</Text>
                    <Ionicons name="open-outline" size={14} color={Colors.textTertiary} />
                  </TouchableOpacity>
                )}
                {vend.vimeoUrl && (
                  <TouchableOpacity
                    style={styles.linkRow}
                    onPress={() => openUrl(vend.vimeoUrl!)}
                  >
                    <Ionicons name="videocam-outline" size={18} color={Colors.primary} />
                    <Text style={styles.linkText}>Vimeo</Text>
                    <Ionicons name="open-outline" size={14} color={Colors.textTertiary} />
                  </TouchableOpacity>
                )}
              </Card>
            )}

            {vend.aboutUs && (
              <Card style={styles.section}>
                <View style={styles.sectionHeaderNew}>
                  <View style={styles.sectionIconCircle}>
                    <Ionicons name="people-outline" size={18} color={Colors.primary} />
                  </View>
                  <Text style={styles.sectionLabelNew}>ABOUT BUSINESS</Text>
                </View>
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
          <TouchableOpacity
            style={styles.editProfileButton}
            onPress={() => navigation.navigate('ProfileEdit')}
            activeOpacity={0.7}
          >
            <Ionicons name="create-outline" size={28} color={Colors.primary} style={styles.editProfileIcon} />
            <Text style={styles.editProfileButtonText}>Edit Profile</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.settingsButton}
            onPress={() => navigation.navigate('Settings')}
            activeOpacity={0.7}
          >
            <Ionicons name="settings-outline" size={28} color={Colors.primary} style={styles.settingsIcon} />
            <Text style={styles.settingsButtonText}>Settings</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.logoutButton}
            onPress={handleLogout}
            activeOpacity={0.7}
          >
            <Ionicons name="log-out-outline" size={28} color={Colors.surface} style={styles.logoutIcon} />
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
  avatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
    marginBottom: Spacing.lg,
  },
  profileCard: {
    marginBottom: Spacing.lg,
    padding: 0,
    overflow: 'hidden',
  },
  gradientBanner: {
    height: 100,
    backgroundColor: Colors.primary,
    borderBottomLeftRadius: Spacing.borderRadiusLg,
    borderBottomRightRadius: Spacing.borderRadiusLg,
  },
  avatarContainer: {
    alignItems: 'center',
    marginTop: -48,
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
  genresContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
    marginTop: Spacing.sm,
  },
  genreChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: Spacing.borderRadiusFull,
    marginTop: Spacing.sm,
  },
  genreText: {
    ...Typography.small,
    color: Colors.primary,
    fontWeight: '600',
  },
  companyTypeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: Spacing.borderRadiusFull,
    marginTop: Spacing.sm,
  },
  completionCard: {
    marginBottom: Spacing.lg,
    padding: Spacing.lg,
  },
  completionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.md,
  },
  completionTitle: {
    ...Typography.smallBold,
    color: Colors.text,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    fontSize: 13,
  },
  completionStatusText: {
    ...Typography.small,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  completionBadge: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: Spacing.borderRadiusFull,
    minWidth: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  completionBadgeText: {
    fontSize: 22,
    fontWeight: '700',
  },
  completionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  completionInfo: {
    minWidth: 80,
  },
  completionPercentage: {
    fontSize: 28,
    fontWeight: '700',
    color: Colors.text,
  },
  progressBarBg: {
    height: 10,
    backgroundColor: Colors.borderLight,
    borderRadius: Spacing.borderRadiusFull,
    overflow: 'hidden',
    marginBottom: Spacing.lg,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: Spacing.borderRadiusFull,
  },
  tipsSection: {
    marginTop: Spacing.sm,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
  tipsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  tipsTitle: {
    ...Typography.captionBold,
    color: Colors.text,
  },
  tipsLabel: {
    ...Typography.captionBold,
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
  },
  tipItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  tipText: {
    ...Typography.body,
    color: Colors.text,
    flex: 1,
    fontSize: 13,
  },
  // Stat Cards
  statCardsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  statCard: {
    flex: 1,
    padding: Spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statCardIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  statCardValue: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.text,
    textAlign: 'center',
    marginBottom: 2,
  },
  statCardLabel: {
    ...Typography.small,
    color: Colors.textTertiary,
    textAlign: 'center',
  },
  section: {
    marginBottom: Spacing.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  sectionHeaderNew: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginBottom: Spacing.md,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  sectionIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionLabel: {
    ...Typography.captionBold,
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: Spacing.md,
  },
  sectionLabelNew: {
    ...Typography.captionBold,
    color: Colors.text,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    fontSize: 14,
    flex: 1,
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
  copyableRow: {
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
    marginTop: Spacing.xl,
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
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
  editProfileIcon: {
    marginRight: Spacing.sm,
  },
  editProfileButtonText: {
    ...Typography.bodyBold,
    color: Colors.primary,
    fontSize: 16,
  },
  settingsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderRadius: Spacing.borderRadiusLg,
    backgroundColor: Colors.surface,
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  settingsIcon: {
    marginRight: Spacing.sm,
  },
  settingsButtonText: {
    ...Typography.bodyBold,
    color: Colors.primary,
    fontSize: 16,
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
  logoutIcon: {
    marginRight: Spacing.sm,
  },
  logoutButtonText: {
    ...Typography.bodyBold,
    color: Colors.surface,
    fontSize: 16,
  },
  actionSpacer: {
    height: Spacing.md,
  },
});
