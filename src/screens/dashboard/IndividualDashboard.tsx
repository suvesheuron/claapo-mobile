import React, { useCallback, useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Colors } from '../../theme/colors';
import { Spacing } from '../../theme/spacing';
import { Shadows } from '../../theme/shadows';
import { formatPaise } from '../../utils/currency';
import { getMyProfile } from '../../api/endpoints/profile';
import CalendarWidget from '../../components/CalendarWidget';

interface StatCard {
  label: string;
  value: string | number;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
}

export default function IndividualDashboard() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const [refreshing, setRefreshing] = useState(false);
  const [displayName, setDisplayName] = useState('User');
  const [profileScore, setProfileScore] = useState(75);
  const [stats] = useState<StatCard[]>([
    { label: 'Active Bookings', value: 3, icon: 'calendar', color: Colors.primary },
    { label: 'Total Earnings', value: formatPaise(1250000), icon: 'wallet', color: Colors.success },
    { label: 'Profile Views', value: 128, icon: 'eye', color: Colors.info },
  ]);
  const [recentBookings] = useState([
    { id: '1', title: 'Camera Operator', project: 'Film Shoot', date: '2026-03-20', status: 'accepted' },
    { id: '2', title: 'Lighting Tech', project: 'Ad Campaign', date: '2026-03-22', status: 'pending' },
    { id: '3', title: 'Sound Engineer', project: 'Music Video', date: '2026-03-25', status: 'accepted' },
  ]);

  const fetchProfile = useCallback(async () => {
    try {
      const profile: any = await getMyProfile();
      if (profile?.individualProfile?.displayName) {
        setDisplayName(profile.individualProfile.displayName);
      } else if (profile?.email) {
        setDisplayName(profile.email.split('@')[0]);
      }
      if (profile?.individualProfile?.profileScore != null) {
        setProfileScore(profile.individualProfile.profileScore);
      }
    } catch {
      // Profile fetch failed — use defaults
    }
  }, []);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchProfile();
    setRefreshing(false);
  }, [fetchProfile]);

  const quickActions = [
    { label: 'My Bookings', icon: 'briefcase-outline' as keyof typeof Ionicons.glyphMap, onPress: () => navigation.navigate('Bookings') },
    { label: 'Earnings Report', icon: 'trending-up-outline' as keyof typeof Ionicons.glyphMap, onPress: () => navigation.navigate('EarningsDashboard') },
  ];

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'accepted': return Colors.statusAccepted;
      case 'pending': return Colors.statusPending;
      case 'declined': return Colors.statusDeclined;
      default: return Colors.textSecondary;
    }
  };

  const getStatusBg = (status: string) => {
    switch (status) {
      case 'accepted': return Colors.statusAcceptedBg;
      case 'pending': return Colors.statusPendingBg;
      case 'declined': return Colors.statusDeclinedBg;
      default: return Colors.borderLight;
    }
  };

  return (
    <ScrollView
      style={[styles.container, { paddingTop: insets.top }]}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />
      }
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Welcome,</Text>
          <Text style={styles.displayName}>{displayName}</Text>
        </View>
        <TouchableOpacity style={styles.bellContainer} onPress={() => navigation.navigate('Notifications')}>
          <Ionicons name="notifications-outline" size={24} color={Colors.text} />
          <View style={styles.bellBadge} />
        </TouchableOpacity>
      </View>

      {/* Profile Score */}
      <View style={styles.scoreCard}>
        <View style={styles.scoreLeft}>
          <Text style={styles.scoreTitle}>Profile Score</Text>
          <Text style={styles.scoreSubtitle}>Complete your profile to get more bookings</Text>
        </View>
        <View style={styles.scoreCircle}>
          <Text style={styles.scoreValue}>{profileScore}%</Text>
        </View>
      </View>

      {/* Calendar Widget (kept prominently visible) */}
      <View style={styles.calendarSection}>
        <Text style={styles.sectionTitle}>Calendar</Text>
        <CalendarWidget onPressViewSchedule={() => navigation.navigate('Availability')} />
      </View>

      {/* Stats Row */}
      <View style={styles.statsRow}>
        {stats.map((stat, index) => (
          <View key={index} style={styles.statCard}>
            <Ionicons name={stat.icon} size={20} color={stat.color} />
            <Text style={styles.statValue}>{stat.value}</Text>
            <Text style={styles.statLabel}>{stat.label}</Text>
          </View>
        ))}
      </View>

      {/* Recent Bookings */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent Bookings</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Bookings')}>
            <Text style={styles.seeAll}>See All</Text>
          </TouchableOpacity>
        </View>
        {recentBookings.map((booking) => (
          <TouchableOpacity
            key={booking.id}
            style={styles.bookingCard}
            onPress={() => navigation.navigate('Bookings', { screen: 'BookingDetail', params: { bookingId: booking.id } })}
            activeOpacity={0.7}
          >
            <View style={styles.bookingLeft}>
              <Text style={styles.bookingTitle}>{booking.title}</Text>
              <Text style={styles.bookingProject}>{booking.project}</Text>
              <Text style={styles.bookingDate}>{booking.date}</Text>
            </View>
            <View style={[styles.statusBadge, { backgroundColor: getStatusBg(booking.status) }]}>
              <Text style={[styles.statusText, { color: getStatusColor(booking.status) }]}>
                {booking.status.charAt(0).toUpperCase() + booking.status.slice(1)}
              </Text>
            </View>
          </TouchableOpacity>
        ))}
      </View>

      {/* Quick Actions */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.actionsRow}>
          {quickActions.map((action, index) => (
            <TouchableOpacity key={index} style={styles.actionButton} onPress={action.onPress}>
              <Ionicons name={action.icon} size={20} color={Colors.primary} />
              <Text style={styles.actionLabel}>{action.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <View style={{ height: 90 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    paddingHorizontal: Spacing.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xl,
  },
  greeting: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  displayName: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.text,
  },
  bellContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    ...Shadows.sm,
  },
  bellBadge: {
    position: 'absolute',
    top: 10,
    right: 12,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.error,
  },
  scoreCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.glassCard,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
    ...Shadows.glass,
  },
  scoreLeft: {
    flex: 1,
  },
  scoreTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: Colors.text,
  },
  scoreSubtitle: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
  },
  scoreCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.primaryLight,
    borderWidth: 3,
    borderColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scoreValue: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.primary,
  },
  statsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  calendarSection: {
    marginBottom: Spacing.xl,
  },
  statCard: {
    flex: 1,
    backgroundColor: Colors.glassCard,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.md,
    alignItems: 'center',
    ...Shadows.glass,
  },
  statValue: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text,
    marginTop: Spacing.xs,
  },
  statLabel: {
    fontSize: 11,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: 2,
  },
  section: {
    marginBottom: Spacing.xl,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: Colors.text,
  },
  seeAll: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.primary,
  },
  bookingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.glassCard,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    borderRadius: Spacing.borderRadius,
    padding: Spacing.lg,
    marginBottom: Spacing.sm,
    ...Shadows.glass,
  },
  bookingLeft: {
    flex: 1,
  },
  bookingTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.text,
  },
  bookingProject: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  bookingDate: {
    fontSize: 12,
    color: Colors.textTertiary,
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: 6,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
  },
  actionsRow: {
    marginTop: Spacing.sm,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.primary,
    borderRadius: Spacing.borderRadius,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    marginRight: Spacing.sm,
    gap: Spacing.xs,
  },
  actionLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.primary,
  },
});
