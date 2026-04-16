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
import { updateAvailabilityBulk } from '../../api/endpoints/availability';
import { getConversations } from '../../api/endpoints/chat';
import CalendarWidget from '../../components/CalendarWidget';
import DateDetailModal from '../../components/DateDetailModal';
import EnhancedStatCard from '../../components/EnhancedStatCard';
import { BookingRequest } from '../../types/models';
import { navigateToChatThread } from '../../navigation/chatNavigation';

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

interface Booking {
  id: string;
  status: string;
  rateOffered?: number | null;
  project?: { id: string; title: string; startDate?: string | null; endDate?: string | null };
  requester?: { id: string; email: string; companyProfile?: { companyName?: string } | null };
  targetUserId?: string;
  projectRole?: { roleName?: string | null } | null;
  shootDates?: string[];
  shootLocations?: string[];
  message?: string | null;
}

export default function IndividualDashboard() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const [refreshing, setRefreshing] = useState(false);
  const [displayName, setDisplayName] = useState('User');
  const [profileScore, setProfileScore] = useState(75);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [bookingsLoading, setBookingsLoading] = useState(true);
  const [actioning, setActioning] = useState<string | null>(null);
  const [unreadShootDates, setUnreadShootDates] = useState<string[]>([]);

  // Date detail modal state
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<any>(undefined);
  const [selectedBooking, setSelectedBooking] = useState<any>(undefined);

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

  const fetchBookings = useCallback(async () => {
    setBookingsLoading(true);
    try {
      const data = await getIncomingBookings();
      setBookings(data);
    } catch {
      // Bookings fetch failed
    } finally {
      setBookingsLoading(false);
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
    fetchProfile();
    fetchBookings();
    fetchUnreadShootDates();
  }, [fetchProfile, fetchBookings, fetchUnreadShootDates]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([fetchProfile(), fetchBookings(), fetchUnreadShootDates()]);
    setRefreshing(false);
  }, [fetchProfile, fetchBookings, fetchUnreadShootDates]);

  const pendingBookings = bookings.filter(b => b.status === 'pending').slice(0, 5);
  const activeCount = bookings.filter(b => b.status === 'accepted' || b.status === 'locked').length;
  const pastCount = 0; // Would need separate API call for past bookings

  const quickActions = [
    { label: 'My Bookings', icon: 'briefcase-outline' as keyof typeof Ionicons.glyphMap, onPress: () => navigation.navigate('Bookings') },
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
      await fetchBookings();
    } catch (error) {
      // Handle error - could show toast here
      console.error('Booking action failed:', error);
    } finally {
      setActioning(null);
    }
  }, [fetchBookings]);

  // Date detail modal handlers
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
      await updateAvailabilityBulk({
        slots: [{ date: selectedDate, status: 'available' }],
      });
      setModalVisible(false);
    } catch (err: any) {
      console.error('Failed to unblock date:', err);
    }
  };

  const handleRequestCancel = (booking: any) => {
    // Navigate to bookings screen with cancellation request
    navigation.navigate('Bookings', { screen: 'BookingDetail', params: { bookingId: booking.id, requestCancel: true } });
  };

  const handleOpenChat = (
    userId: string,
    userName: string,
    context?: { projectId?: string; projectTitle?: string },
    role?: string,
    companyName?: string,
  ) => {
    navigateToChatThread(navigation, {
      userId,
      displayName: userName,
      role,
      companyName,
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
        <CalendarWidget
          onPressViewSchedule={() => navigation.navigate('Availability')}
          onDatePress={handleDatePress}
          notificationDates={unreadShootDates}
        />
      </View>

      {/* Stats Row */}
      <View style={styles.statsRow}>
        <EnhancedStatCard
          label="Active Bookings"
          value={String(activeCount)}
          icon="calendar"
          gradient="primary"
          variant="compact"
        />
        <EnhancedStatCard
          label="Pending Requests"
          value={String(pendingBookings.length)}
          icon="time"
          gradient="warning"
          variant="compact"
        />
        <EnhancedStatCard
          label="Profile Score"
          value={`${profileScore}%`}
          icon="star"
          gradient="brand"
          variant="compact"
        />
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
        {bookingsLoading ? (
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
                <Text style={styles.bookingTitle}>{booking.project?.title}</Text>
                <Text style={styles.bookingClient}>
                  {booking.requester?.companyProfile?.companyName ?? booking.requester?.email}
                  {booking.rateOffered ? ` · ${formatPaise(booking.rateOffered)}` : ''}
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

      {/* Recent Projects / Past Work */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent Projects</Text>
          <TouchableOpacity onPress={() => navigation.navigate('PastProjects')}>
            <Text style={styles.seeAll}>See All</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.emptyCard}>
          <Ionicons name="folder-outline" size={32} color={Colors.textTertiary} />
          <Text style={styles.emptyText}>No past projects yet</Text>
        </View>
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
    gap: Spacing.xs,
    marginBottom: Spacing.lg,
  },
  calendarSection: {
    marginBottom: Spacing.xl,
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
