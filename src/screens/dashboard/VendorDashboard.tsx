import React, { useCallback, useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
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
import DateDetailModal from '../../components/DateDetailModal';
import { navigateToChatThread } from '../../navigation/chatNavigation';
import { getConversations } from '../../api/endpoints/chat';
import { TAB_BAR_HEIGHT } from '../../navigation/tabConfig';

// Normalize ISO date string (YYYY-MM-DD or datetime) to date-only YYYY-MM-DD
function normalizeDateOnly(input: string): string {
  const direct = /^(\d{4}-\d{2}-\d{2})/.exec(input);
  if (direct?.[1]) return direct[1];
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return input;
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// Extract unique date keys from booking's shootDates
function getBookingDateKeys(booking: { shootDates?: string[] | null }): string[] {
  if (!booking.shootDates?.length) return [];
  return [...new Set(booking.shootDates.map((d) => normalizeDateOnly(d)).filter(Boolean))];
}

export default function VendorDashboard() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const [refreshing, setRefreshing] = useState(false);
  const [companyName, setCompanyName] = useState('Vendor');
  const [bookings, setBookings] = useState<BookingRequest[]>([]);
  const [equipment, setEquipment] = useState<VendorEquipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [actioning, setActioning] = useState<string | null>(null);
  const [unreadShootDates, setUnreadShootDates] = useState<string[]>([]);

  // Date detail modal state
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<any>(undefined);
  const [selectedBooking, setSelectedBooking] = useState<any>(undefined);

  const fetchData = useCallback(async () => {
    setLoading(true);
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
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchUnreadShootDates = useCallback(async () => {
    try {
      const conversations = await getConversations(100);
      const dates = new Set<string>();
      conversations.forEach((conv) => {
        if ((conv.unreadCount ?? 0) <= 0) return;
        conv.project?.shootDates?.forEach((d) => {
          const key = normalizeDateOnly(d);
          if (key) dates.add(key);
        });
      });
      setUnreadShootDates(Array.from(dates));
    } catch {
      setUnreadShootDates([]);
    }
  }, []);

  useEffect(() => {
    fetchData();
    fetchUnreadShootDates();
  }, [fetchData, fetchUnreadShootDates]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([fetchData(), fetchUnreadShootDates()]);
    setRefreshing(false);
  }, [fetchData, fetchUnreadShootDates]);

  const activeBookings = bookings.filter((b) => b.status === 'accepted' || b.status === 'locked');
  const pendingBookings = bookings.filter((b) => b.status === 'pending').slice(0, 5);
  const totalEarnings = bookings
    .filter((b) => b.status === 'accepted' || b.status === 'locked' || b.status === 'completed')
    .reduce((sum, b) => sum + (b.rateOffered ?? 0), 0);

  const stats = [
    { label: 'Active Bookings', value: String(activeBookings.length), icon: 'calendar' as const, color: Colors.primary },
    { label: 'Equipment Items', value: String(equipment.length), icon: 'cube' as const, color: Colors.info },
    { label: 'Total Earnings', value: formatPaise(totalEarnings), icon: 'wallet' as const, color: Colors.success },
  ];

  const equipmentList = equipment.slice(0, 3);

  const quickActions = [
    { label: 'My Equipment', icon: 'cube-outline' as keyof typeof Ionicons.glyphMap, onPress: () => navigation.navigate('Equipment') },
    { label: 'Availability', icon: 'calendar-outline' as keyof typeof Ionicons.glyphMap, onPress: () => navigation.navigate('Availability') },
    { label: 'Earnings', icon: 'trending-up-outline' as keyof typeof Ionicons.glyphMap, onPress: () => navigation.navigate('EarningsDashboard') },
    { label: 'Profile', icon: 'person-outline' as keyof typeof Ionicons.glyphMap, onPress: () => navigation.navigate('Profile') },
  ];

  const handleAction = useCallback(async (bookingId: string, action: 'accept' | 'decline') => {
    setActioning(bookingId);
    try {
      const { acceptBooking, declineBooking } = await import('../../api/endpoints/bookings');
      if (action === 'accept') {
        await acceptBooking(bookingId);
      } else {
        await declineBooking(bookingId);
      }
      // Refresh bookings after action
      await fetchData();
    } catch (error) {
      console.error('Booking action failed:', error);
    } finally {
      setActioning(null);
    }
  }, [fetchData]);

  // Date detail modal handler
  const handleDatePress = useCallback(async (dateStr: string) => {
    setSelectedDate(dateStr);
    setModalVisible(true);

    // Find booking for the selected date using shootDates (not project date range)
    const bookingForDate = bookings.find((b) => {
      const dateKeys = getBookingDateKeys(b);
      return dateKeys.includes(dateStr);
    });

    // Convert BookingRequest to BookingWithDetails format
    if (bookingForDate) {
      const bookingDetails = {
        id: bookingForDate.id,
        projectTitle: bookingForDate.project?.title || 'Unknown Project',
        projectId: bookingForDate.project?.id || '',
        companyUserId: bookingForDate.requester?.id || '',
        companyName: bookingForDate.requester?.companyProfile?.companyName || bookingForDate.requester?.email || 'Unknown Company',
        targetUserId: bookingForDate.targetUserId || '',
        targetDisplayName: '',
        roleName: bookingForDate.projectRole?.roleName || null,
        rateOffered: bookingForDate.rateOffered || null,
        status: bookingForDate.status,
        shootDates: bookingForDate.shootDates || [],
        shootLocations: bookingForDate.shootLocations || [],
        message: bookingForDate.message || null,
        invoiceId: null,
        invoiceStatus: null,
        conversationId: null,
      };
      setSelectedBooking(bookingDetails);
    } else {
      setSelectedBooking(undefined);
    }

    setSelectedSlot(undefined);
  }, [bookings]);

  const handleBlock = async (reason: string) => {
    if (!selectedDate) return;
    try {
      const { updateAvailabilityBulk } = await import('../../api/endpoints/availability');
      await updateAvailabilityBulk({
        slots: [{ date: selectedDate, status: 'blocked', notes: reason }],
      });
      setModalVisible(false);
    } catch (err: any) {
      console.error('Failed to block date:', err);
    }
  };

  const handleUnblock = async () => {
    if (!selectedDate) return;
    try {
      const { updateAvailabilityBulk } = await import('../../api/endpoints/availability');
      await updateAvailabilityBulk({
        slots: [{ date: selectedDate, status: 'available' }],
      });
      setModalVisible(false);
    } catch (err: any) {
      console.error('Failed to unblock date:', err);
    }
  };

  const handleRequestCancel = (booking: any) => {
    navigation.navigate('Bookings', { screen: 'BookingDetail', params: { bookingId: booking.id, requestCancel: true } });
  };

  const handleOpenChat = (
    userId: string,
    displayName: string,
    context?: { projectId?: string; projectTitle?: string },
  ) => {
    navigateToChatThread(navigation, {
      userId,
      displayName,
      projectId: context?.projectId,
      projectTitle: context?.projectTitle,
    });
  };

  const handleViewInvoice = (invoiceId: string) => {
    navigation.navigate('Invoices', { screen: 'InvoiceDetail', params: { invoiceId } });
  };

  const handleCreateInvoice = (booking: any) => {
    navigation.navigate('Invoices', {
      screen: 'CreateInvoice',
      params: {
        projectId: booking.projectId,
        recipientUserId: booking.companyUserId,
        booking: {
          projectId: booking.projectId,
          projectTitle: booking.projectTitle,
          roleName: booking.roleName,
          rateOffered: booking.rateOffered,
        },
      },
    });
  };

  const handleViewInvoicesForDate = (date: string) => {
    navigation.navigate('Invoices', {
      screen: 'InvoicesList',
      params: { issuedOn: date },
    });
    setModalVisible(false);
  };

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
        <CalendarWidget
          onPressViewSchedule={() => navigation.navigate('Availability')}
          onDatePress={handleDatePress}
          notificationDates={unreadShootDates}
        />
      </View>

      {/* Stats Row */}
      <View style={styles.statsRow}>
        {loading ? (
          [1, 2, 3].map(i => (
            <View key={i} style={styles.statCardLoading}>
              <ActivityIndicator size="small" color={Colors.primary} />
            </View>
          ))
        ) : (
          stats.map((stat, index) => (
            <View key={index} style={styles.statCard}>
              <Ionicons name={stat.icon} size={20} color={stat.color} />
              <Text style={styles.statValue}>{stat.value}</Text>
              <Text style={styles.statLabel}>{stat.label}</Text>
            </View>
          ))
        )}
      </View>

      {/* Booking Requests - Pending */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Booking Requests</Text>
          {pendingBookings.length > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{pendingBookings.length}</Text>
            </View>
          )}
        </View>
        {loading ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator size="small" color={Colors.primary} />
          </View>
        ) : pendingBookings.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No pending booking requests</Text>
          </View>
        ) : (
          pendingBookings.map((booking) => (
            <View key={booking.id} style={styles.bookingCard}>
              <View style={styles.bookingContent}>
                <Text style={styles.bookingTitle}>{getBookingTitle(booking)}</Text>
                <Text style={styles.bookingClient}>
                  {getBookingClient(booking)}
                  {booking.rateOffered ? ` · ${formatPaise(booking.rateOffered)}` : ''}
                </Text>
                <Text style={styles.bookingDate}>
                  {booking.shootDates?.[0]
                    ? new Date(booking.shootDates[0]).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
                    : '--'}
                </Text>
              </View>
              <View style={styles.bookingActions}>
                <TouchableOpacity
                  style={[styles.actionBtn, styles.acceptBtn, actioning === booking.id && styles.actionBtnDisabled]}
                  onPress={() => handleAction(booking.id, 'accept')}
                  disabled={actioning !== null}
                >
                  <Text style={styles.actionBtnText}>Accept</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionBtn, styles.declineBtn, actioning === booking.id && styles.actionBtnDisabled]}
                  onPress={() => handleAction(booking.id, 'decline')}
                  disabled={actioning !== null}
                >
                  <Text style={[styles.actionBtnText, styles.declineBtnText]}>Decline</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
        {pendingBookings.length > 0 && (
          <TouchableOpacity onPress={() => navigation.navigate('Bookings')} style={styles.seeAllBtn}>
            <Text style={styles.seeAllBtnText}>View All Bookings</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Equipment Summary */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Equipment</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Equipment')}>
            <Text style={styles.seeAll}>See All</Text>
          </TouchableOpacity>
        </View>
        {loading ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator size="small" color={Colors.primary} />
          </View>
        ) : equipmentList.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="cube-outline" size={32} color={Colors.textTertiary} />
            <Text style={styles.emptyText}>No equipment yet. Add your first item!</Text>
          </View>
        ) : (
          equipmentList.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={styles.equipmentCard}
              onPress={() => navigation.navigate('Equipment')}
              activeOpacity={0.7}
            >
              <View style={styles.equipmentLeft}>
                <Text style={styles.equipmentName}>{item.name}</Text>
                <Text style={styles.equipmentRate}>
                  {item.dailyBudget != null
                    ? formatPaise(item.dailyBudget) + '/day'
                    : 'Price on request'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={Colors.textTertiary} />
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

      <View style={{ height: 90 + insets.bottom }} />

      {/* Date Detail Modal */}
      <DateDetailModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        selectedDate={selectedDate}
        slot={selectedSlot}
        booking={selectedBooking}
        isCompany={false}
        onBlock={handleBlock}
        onUnblock={handleUnblock}
        onRequestCancel={handleRequestCancel}
        onOpenChat={handleOpenChat}
        onViewInvoice={handleViewInvoice}
        onCreateInvoice={handleCreateInvoice}
        onViewInvoicesForDate={handleViewInvoicesForDate}
      />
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
    paddingBottom: TAB_BAR_HEIGHT + Spacing.lg,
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
  statCardLoading: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 70,
    ...Shadows.sm,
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
  badge: {
    backgroundColor: Colors.error,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.surface,
  },
  seeAll: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.primary,
  },
  loadingCard: {
    backgroundColor: Colors.surface,
    borderRadius: Spacing.borderRadius,
    padding: Spacing.xl,
    alignItems: 'center',
    ...Shadows.sm,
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
    marginTop: Spacing.sm,
  },
  bookingCard: {
    backgroundColor: Colors.surface,
    borderRadius: Spacing.borderRadius,
    padding: Spacing.lg,
    marginBottom: Spacing.sm,
    ...Shadows.sm,
  },
  bookingContent: {
    marginBottom: Spacing.md,
  },
  bookingTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.text,
    marginBottom: 4,
  },
  bookingClient: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginBottom: 4,
  },
  bookingDate: {
    fontSize: 12,
    color: Colors.textTertiary,
  },
  bookingActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  actionBtn: {
    flex: 1,
    paddingVertical: Spacing.sm,
    borderRadius: Spacing.borderRadius,
    alignItems: 'center',
  },
  acceptBtn: {
    backgroundColor: Colors.success,
  },
  declineBtn: {
    backgroundColor: Colors.borderLight,
  },
  actionBtnDisabled: {
    opacity: 0.5,
  },
  actionBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.surface,
  },
  declineBtnText: {
    color: Colors.textSecondary,
  },
  seeAllBtn: {
    marginTop: Spacing.md,
    backgroundColor: Colors.primaryLight,
    borderRadius: Spacing.borderRadius,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
  },
  seeAllBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.primary,
  },
  equipmentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.surface,
    borderRadius: Spacing.borderRadius,
    padding: Spacing.lg,
    marginBottom: Spacing.sm,
    ...Shadows.sm,
  },
  equipmentLeft: {
    flex: 1,
  },
  equipmentName: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.text,
  },
  equipmentRate: {
    fontSize: 13,
    color: Colors.textSecondary,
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
