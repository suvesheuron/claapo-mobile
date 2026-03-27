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
import { getIncomingBookings } from '../../api/endpoints/bookings';
import { getMyEquipment } from '../../api/endpoints/equipment';
import type { BookingRequest, VendorEquipment } from '../../types/models';
import CalendarWidget from '../../components/CalendarWidget';

export default function VendorDashboard() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const [refreshing, setRefreshing] = useState(false);
  const [companyName, setCompanyName] = useState('Vendor');
  const [bookings, setBookings] = useState<BookingRequest[]>([]);
  const [equipment, setEquipment] = useState<VendorEquipment[]>([]);

  const fetchData = useCallback(async () => {
    try {
      const profile: any = await getMyProfile();
      if (profile?.vendorProfile?.companyName) {
        setCompanyName(profile.vendorProfile.companyName);
      } else if (profile?.email) {
        setCompanyName(profile.email.split('@')[0]);
      }
    } catch {
      // Profile fetch failed — use defaults
    }

    try {
      const data = await getIncomingBookings();
      setBookings(data);
    } catch {
      // Bookings fetch failed
    }

    try {
      const data = await getMyEquipment();
      setEquipment(data);
    } catch {
      // Equipment fetch failed
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  }, [fetchData]);

  const activeBookings = bookings.filter((b) => b.status === 'accepted' || b.status === 'locked');
  const totalEarnings = bookings
    .filter((b) => b.status === 'accepted' || b.status === 'locked' || b.status === 'completed')
    .reduce((sum, b) => sum + (b.rateOffered ?? 0), 0);

  const stats = [
    { label: 'Active Bookings', value: String(activeBookings.length), icon: 'calendar' as const, color: Colors.primary },
    { label: 'Equipment Items', value: String(equipment.length), icon: 'cube' as const, color: Colors.info },
    { label: 'Total Earnings', value: formatPaise(totalEarnings), icon: 'wallet' as const, color: Colors.success },
  ];

  const recentBookings = bookings.slice(0, 3);

  const quickActions = [
    { label: 'My Equipment', icon: 'cube-outline' as keyof typeof Ionicons.glyphMap, onPress: () => navigation.navigate('Equipment') },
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

  const getBookingTitle = (booking: BookingRequest): string => {
    if (booking.vendorEquipment?.name) return booking.vendorEquipment.name;
    if (booking.project?.title) return booking.project.title;
    return 'Booking';
  };

  const getBookingClient = (booking: BookingRequest): string => {
    const user = booking.requester;
    if (!user) return 'Unknown';
    if (user.companyProfile) return user.companyProfile.companyName;
    if (user.individualProfile) return user.individualProfile.displayName;
    return user.email;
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
          <Text style={styles.displayName}>{companyName}</Text>
        </View>
        <TouchableOpacity style={styles.bellContainer} onPress={() => navigation.navigate('Notifications')}>
          <Ionicons name="notifications-outline" size={24} color={Colors.text} />
          <View style={styles.bellBadge} />
        </TouchableOpacity>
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
        {recentBookings.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No bookings yet</Text>
          </View>
        ) : (
          recentBookings.map((booking) => (
            <TouchableOpacity
              key={booking.id}
              style={styles.bookingCard}
              onPress={() => navigation.navigate('Bookings', { screen: 'BookingDetail', params: { bookingId: booking.id, booking } })}
              activeOpacity={0.7}
            >
              <View style={styles.bookingLeft}>
                <Text style={styles.bookingTitle}>{getBookingTitle(booking)}</Text>
                <Text style={styles.bookingClient}>{getBookingClient(booking)}</Text>
                <Text style={styles.bookingDate}>
                  {booking.shootDates?.[0]
                    ? new Date(booking.shootDates[0]).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
                    : '--'}
                </Text>
              </View>
              <View style={[styles.statusBadge, { backgroundColor: getStatusBg(booking.status) }]}>
                <Text style={[styles.statusText, { color: getStatusColor(booking.status) }]}>
                  {booking.status.charAt(0).toUpperCase() + booking.status.slice(1)}
                </Text>
              </View>
            </TouchableOpacity>
          ))
        )}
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
    backgroundColor: Colors.surface,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.md,
    alignItems: 'center',
    ...Shadows.sm,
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
    backgroundColor: Colors.surface,
    borderRadius: Spacing.borderRadius,
    padding: Spacing.lg,
    marginBottom: Spacing.sm,
    ...Shadows.sm,
  },
  bookingLeft: {
    flex: 1,
  },
  bookingTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.text,
  },
  bookingClient: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  bookingDate: {
    fontSize: 12,
    color: Colors.textTertiary,
    marginTop: 2,
  },
  emptyCard: {
    backgroundColor: Colors.surface,
    borderRadius: Spacing.borderRadius,
    padding: Spacing.xl,
    alignItems: 'center',
    ...Shadows.sm,
  },
  emptyText: {
    fontSize: 14,
    color: Colors.textSecondary,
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
