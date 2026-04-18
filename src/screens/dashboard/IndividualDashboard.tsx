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
        <View style={styles.headerContent}>
          <View style={styles.headerIconCircle}>
            <Text style={styles.headerIconText}>{displayName.charAt(0).toUpperCase()}</Text>
          </View>
          <View style={styles.headerText}>
            <Text style={styles.greeting}>Welcome back,</Text>
            <Text style={styles.displayName}>{displayName}</Text>
          </View>
        </View>
        <TouchableOpacity style={styles.bellContainer} onPress={() => navigation.navigate('Notifications')}>
          <View style={styles.bellIconContainer}>
            <Ionicons name="notifications-outline" size={22} color={Colors.primary} />
          </View>
          <View style={styles.bellBadge} />
        </TouchableOpacity>
      </View>

      {/* Profile Score */}
      <View style={styles.scoreCard}>
        <View style={styles.scoreLeft}>
          <View style={styles.scoreTitleRow}>
            <View style={styles.scoreIconBadge}>
              <Ionicons name="star" size={14} color={Colors.accent} />
            </View>
            <Text style={styles.scoreTitle}>Profile Strength</Text>
          </View>
          <Text style={styles.scoreSubtitle}>
            {profileScore >= 80 ? 'Your profile is looking great!' : 
             profileScore >= 50 ? 'Add more details to stand out' : 
             'Complete your profile to get bookings'}
          </Text>
          <View style={styles.scoreProgressContainer}>
            <View style={styles.scoreProgressBg}>
              <View style={[styles.scoreProgressFill, { width: `${profileScore}%` }]} />
            </View>
          </View>
        </View>
        <View style={[styles.scoreCircle, profileScore >= 80 && styles.scoreCircleSuccess]}>
          <Text style={[styles.scoreValue, profileScore >= 80 && styles.scoreValueSuccess]}>{profileScore}%</Text>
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
    backgroundColor: Colors.background,
    paddingBottom: TAB_BAR_HEIGHT + Spacing.lg,
  },
  gradientBg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 180,
    backgroundColor: Colors.gradients.primary[0],
    opacity: 0.06,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.lg,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  headerIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Colors.gradients.primary[0],
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.md,
    ...Shadows.md,
    shadowColor: Colors.primary,
  },
  headerIconText: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.textInverse,
  },
  headerText: {
    flex: 1,
  },
  greeting: {
    fontSize: 13,
    color: Colors.textSecondary,
    fontWeight: '500',
    letterSpacing: 0.3,
  },
  displayName: {
    fontSize: 23,
    fontWeight: '700',
    color: Colors.text,
    letterSpacing: -0.3,
  },
  bellContainer: {
    position: 'relative',
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bellIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.primarySubtle,
    justifyContent: 'center',
    alignItems: 'center',
    ...Shadows.sm,
  },
  bellBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.error,
    borderWidth: 2,
    borderColor: Colors.background,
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
  scoreTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  scoreIconBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Colors.accentLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.xs,
  },
  scoreTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.text,
  },
  scoreSubtitle: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginBottom: Spacing.md,
  },
  scoreProgressContainer: {
    width: '100%',
  },
  scoreProgressBg: {
    height: 6,
    backgroundColor: Colors.borderLight,
    borderRadius: 3,
    overflow: 'hidden',
  },
  scoreProgressFill: {
    height: 6,
    backgroundColor: Colors.gradients.primary[0],
    borderRadius: 3,
  },
  scoreCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.primarySubtle,
    borderWidth: 3,
    borderColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scoreCircleSuccess: {
    backgroundColor: Colors.successSubtle,
    borderColor: Colors.success,
  },
  scoreValue: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.primary,
  },
  scoreValueSuccess: {
    color: Colors.success,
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
    fontSize: 16,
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
    color: Colors.textInverse,
  },
  seeAll: {
    fontSize: 13,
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
    borderWidth: 1,
    borderColor: Colors.border,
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
    color: Colors.textInverse,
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
    backgroundColor: Colors.primary,
    borderRadius: Spacing.borderRadius,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    marginRight: Spacing.sm,
    gap: Spacing.xs,
    ...Shadows.md,
    shadowColor: Colors.primary,
  },
  actionLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textInverse,
  },
});
