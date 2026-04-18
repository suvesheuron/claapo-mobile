import React, { useState, useCallback, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  Modal,
  Alert,
  StyleSheet,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, Shadows } from '../../theme';
import { AvailabilitySlot, SlotStatus, BookingWithDetails, User, Project } from '../../types/models';
import {
  getMyAvailability,
  getUserAvailability,
  updateAvailabilityBulk,
  AvailabilityWithBookings,
} from '../../api/endpoints/availability';
import { getProjects } from '../../api/endpoints/projects';
import { sendMessageToProjectUser } from '../../api/endpoints/chat';
import { getConversations } from '../../api/endpoints/chat';
import EmptyState from '../../components/ui/EmptyState';
import { useAuthStore } from '../../stores/authStore';
import BookingRequestModal from '../bookings/BookingRequestModal';
import InquiryRequestModal from '../../components/InquiryRequestModal';
import { navigateToChatThread } from '../../navigation/chatNavigation';
import { TAB_BAR_HEIGHT } from '../../navigation/tabConfig';

// ─── Constants ───────────────────────────────────────────────────────────────

const SCREEN_WIDTH = Dimensions.get('window').width;
const CELL_GAP = 2;
const CALENDAR_PADDING = Spacing.screenPadding;
const CELL_SIZE = Math.floor(
  (SCREEN_WIDTH - CALENDAR_PADDING * 2 - CELL_GAP * 6) / 7,
);

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const BLOCK_REASONS = [
  'Personal',
  'Already booked externally',
  'Not available',
  'Traveling',
  'Other',
];

// ─── Color map for slot statuses - Matching CalendarWidget colors ────────────
// Green=Available, Yellow=Ongoing, Blue=Completed, Red=Unavailable

const STATUS_COLORS: Record<SlotStatus, { bg: string; text: string }> = {
  available: { bg: '#DCFCE7', text: '#15803D' }, // Green - matching CalendarWidget
  booked: { bg: '#FCD34D', text: '#78350F' }, // Yellow (Ongoing) - matching CalendarWidget
  past_work: { bg: '#60A5FA', text: '#0F1F4D' }, // Blue (Completed) - matching CalendarWidget
  blocked: { bg: '#FCA5A5', text: '#7F1D1D' }, // Red (Unavailable) - matching CalendarWidget
};

const STATUS_LABELS: Record<SlotStatus, string> = {
  available: 'Available',
  booked: 'Ongoing',           // Updated from "Booked"
  past_work: 'Completed',      // Updated from "Completed" (was same)
  blocked: 'Unavailable',      // Updated from "Blocked"
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstDayOfWeek(year: number, month: number): number {
  return new Date(year, month, 1).getDay();
}

function toDateString(year: number, month: number, day: number): string {
  const m = String(month + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

function normalizeDateKey(input: string): string {
  // Supports both YYYY-MM-DD and ISO datetime strings.
  const direct = /^(\d{4}-\d{2}-\d{2})/.exec(input);
  if (direct?.[1]) return direct[1];
  const dt = new Date(input);
  if (!isNaN(dt.getTime())) {
    const y = dt.getUTCFullYear();
    const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const d = String(dt.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return input;
}

function isToday(year: number, month: number, day: number): boolean {
  const now = new Date();
  return (
    now.getFullYear() === year &&
    now.getMonth() === month &&
    now.getDate() === day
  );
}

function formatCurrency(amountInPaise: number): string {
  const amountInRupees = amountInPaise / 100;
  return `₹${amountInRupees.toLocaleString('en-IN')}`;
}

function formatDateRange(dateStrings: string[]): string {
  if (!dateStrings || dateStrings.length === 0) return '';
  const dates = dateStrings.map((d) => new Date(d + 'T00:00:00'));
  if (dates.length === 1) {
    return dates[0].toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  const sorted = dates.sort((a, b) => a.getTime() - b.getTime());
  const start = sorted[0];
  const end = sorted[sorted.length - 1];
  const sameMonth = start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear();
  if (sameMonth) {
    return `${start.toLocaleDateString('en-IN', { day: 'numeric' })} - ${end.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`;
  }
  return `${start.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} - ${end.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`;
}

// ─── Component ───────────────────────────────────────────────────────────────

interface Props {
  route?: any;
  navigation: any;
}

const AvailabilityScreen: React.FC<Props> = ({ route, navigation }) => {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth()); // 0-indexed
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [bookingDetails, setBookingDetails] = useState<Record<string, BookingWithDetails>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(route?.params?.selectedDate ?? null);
  const [modalVisible, setModalVisible] = useState(!!route?.params?.selectedDate);
  const [blocking, setBlocking] = useState(false);
  const authUser = useAuthStore((s) => s.user);
  const userRole = authUser?.role?.toString().toLowerCase();
  const isCompany = userRole === 'company';
  const targetUserId: string | undefined = route?.params?.userId;
  const targetUserName: string | undefined = route?.params?.displayName;
  const targetUserAvatar: string | undefined = route?.params?.avatarUrl;
  const targetUserRole: string | undefined = route?.params?.role;

  // Booking modal state
  const [bookingModalVisible, setBookingModalVisible] = useState(false);
  const [targetUserForBooking, setTargetUserForBooking] = useState<User | null>(null);
  const [userProjects, setUserProjects] = useState<Project[]>([]);
  const [bookingPrefillDates, setBookingPrefillDates] = useState<string[]>([]);

  // Inquiry modal state
  const [inquiryModalVisible, setInquiryModalVisible] = useState(false);
  const [inquiryUserId, setInquiryUserId] = useState<string>('');
  const [inquiryDate, setInquiryDate] = useState<string>('');
  const [unreadShootDates, setUnreadShootDates] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!isCompany || !targetUserId) return;
    setTargetUserForBooking((prev) => {
      if (prev?.id === targetUserId) return prev;
      return {
        id: targetUserId,
        email: '',
        role: (targetUserRole as any) ?? 'individual',
        individualProfile: {
          displayName: targetUserName ?? 'User',
          avatarKey: targetUserAvatar ?? null,
          skills: [],
          genres: [],
          isAvailable: true,
        },
      } as unknown as User;
    });
  }, [isCompany, targetUserAvatar, targetUserId, targetUserName, targetUserRole]);

  // Auto-open modal if selectedDate passed from navigation
  useEffect(() => {
    if (route?.params?.selectedDate) {
      setSelectedDate(route.params.selectedDate);
      setModalVisible(true);
    }
  }, [route?.params?.selectedDate]);

  // ── Slot lookup map ──────────────────────────────────────────────────────

  const slotMap = useMemo(() => {
    const map: Record<string, AvailabilitySlot> = {};
    slots.forEach((s) => {
      map[normalizeDateKey(s.date)] = s;
    });
    return map;
  }, [slots]);

  // ── Fetch availability ───────────────────────────────────────────────────

  const fetchAvailability = useCallback(async () => {
    try {
      setError(null);
      let result: AvailabilityWithBookings;
      if (isCompany) {
        result = targetUserId
          ? await getUserAvailability(targetUserId, {
              year,
              month: month + 1,
            })
          : { slots: [], bookingDetails: {} };
      } else {
        result = await getMyAvailability({
          year,
          month: month + 1,
        });
      }
      setSlots(result.slots);
      setBookingDetails(result.bookingDetails);
    } catch (err: any) {
      setError(err?.message || 'Failed to load availability.');
    }
  }, [year, month, isCompany, targetUserId]);

  const fetchUnreadShootDates = useCallback(async () => {
    if (isCompany) {
      setUnreadShootDates(new Set());
      return;
    }
    try {
      const conversations = await getConversations(100);
      const dates = new Set<string>();
      conversations.forEach((conv) => {
        if ((conv.unreadCount ?? 0) <= 0) return;
        conv.project?.shootDates?.forEach((d) => {
          const key = normalizeDateKey(d);
          if (key) dates.add(key);
        });
      });
      setUnreadShootDates(dates);
    } catch {
      setUnreadShootDates(new Set());
    }
  }, [isCompany]);

  useEffect(() => {
    setLoading(true);
    Promise.all([fetchAvailability(), fetchUnreadShootDates()]).finally(() => setLoading(false));
  }, [fetchAvailability, fetchUnreadShootDates]);

  // ── Month navigation ─────────────────────────────────────────────────────

  const goToPrevMonth = () => {
    if (month === 0) {
      setMonth(11);
      setYear(year - 1);
    } else {
      setMonth(month - 1);
    }
  };

  const goToNextMonth = () => {
    if (month === 11) {
      setMonth(0);
      setYear(year + 1);
    } else {
      setMonth(month + 1);
    }
  };

  const goToToday = () => {
    const today = new Date();
    setYear(today.getFullYear());
    setMonth(today.getMonth());
  };

  // ── Date tap ─────────────────────────────────────────────────────────────

  const onDatePress = (dateStr: string) => {
    setSelectedDate(dateStr);
    setModalVisible(true);
  };

  // ── Block / Unblock ──────────────────────────────────────────────────────

  const handleBlock = async (reason: string) => {
    if (!selectedDate) return;
    setBlocking(true);
    try {
      await updateAvailabilityBulk({
        slots: [{ date: selectedDate, status: 'blocked', notes: reason }],
      });
      await fetchAvailability();
      setModalVisible(false);
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to block date. Please try again.');
    } finally {
      setBlocking(false);
    }
  };

  const handleUnblock = async () => {
    if (!selectedDate) return;
    setBlocking(true);
    try {
      await updateAvailabilityBulk({
        slots: [{ date: selectedDate, status: 'available' }],
      });
      await fetchAvailability();
      setModalVisible(false);
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to unblock date. Please try again.');
    } finally {
      setBlocking(false);
    }
  };

  // ── Navigation helpers ───────────────────────────────────────────────────

  const handleOpenChat = (
    otherUserId: string,
    otherUserName: string,
    context?: { projectId?: string; projectTitle?: string },
  ) => {
    navigateToChatThread(navigation, {
      userId: otherUserId,
      displayName: otherUserName || 'Company',
      projectId: context?.projectId,
      projectTitle: context?.projectTitle,
    });
  };

  const handleViewInvoice = (invoiceId: string) => {
    // Navigate through tabs to InvoiceDetail screen
    navigation.navigate('Invoices' as any, { screen: 'InvoiceDetail', params: { invoiceId } } as any);
  };

  const handleCreateInvoice = (booking: BookingWithDetails) => {
    // Navigate through tabs to CreateInvoice screen
    navigation.navigate('Invoices' as any, { 
      screen: 'CreateInvoice', 
      params: {
        projectId: booking.projectId,
        recipientUserId: isCompany ? booking.targetUserId : booking.companyUserId,
      } 
    } as any);
  };

  const handleCancelRequest = (booking: BookingWithDetails) => {
    Alert.alert(
      'Request Cancellation',
      `Are you sure you want to request cancellation for "${booking.projectTitle}"?`,
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Yes, Request',
          style: 'destructive',
          onPress: () => {
            // Navigate to Bookings tab first, then show cancellation
            navigation.navigate('Bookings' as any);
            Alert.alert('Info', 'Please go to the booking details to manage cancellation requests.');
            setModalVisible(false);
          },
        },
      ]
    );
  };

  // ── Booking modal handler ────────────────────────────────────────────────

  const handleOpenBookingModal = async (user: User, prefillDates: string[] = []) => {
    if (userRole !== 'company') {
      Alert.alert('Not available', 'Only company accounts can send booking requests.');
      return;
    }
    try {
      const projects = await getProjects();
      const activeProjects = projects.filter(
        (p) => p.status === 'active' || p.status === 'open' || p.status === 'draft',
      );
      if (activeProjects.length === 0) {
        Alert.alert('No projects', 'Please create a project first before booking.');
        return;
      }
      setUserProjects(activeProjects);
      setTargetUserForBooking(user);
      setBookingPrefillDates(prefillDates);
      setBookingModalVisible(true);
    } catch (err: any) {
      Alert.alert('Error', err?.message ?? 'Failed to load projects');
    }
  };

  // ── Inquiry chat handler ─────────────────────────────────────────────────

  const handleOpenInquiryChat = async (otherUserId: string, dateKey: string) => {
    try {
      // Fetch projects for inquiry
      const projects = await getProjects();
      const activeProjects = projects.filter(
        (p) => p.status === 'active' || p.status === 'open' || p.status === 'draft',
      );

      if (activeProjects.length === 0) {
        Alert.alert('No projects', 'Please create a project first before sending an inquiry.');
        return;
      }

      setUserProjects(activeProjects as Project[]);
      setInquiryUserId(otherUserId);
      setInquiryDate(dateKey);
      setInquiryModalVisible(true);
    } catch (err: any) {
      Alert.alert('Error', err?.message ?? 'Failed to load projects.');
    }
  };

  const handleSendInquiry = async (projectId: string) => {
    if (!inquiryUserId || !inquiryDate) return;

    // Find project name
    const project = userProjects.find((p) => p.id === projectId);
    const projectName = project?.title || 'a project';

    // Format the inquiry date
    const inquiryDateFormatted = new Date(inquiryDate + 'T00:00:00').toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'long',
    });

    // Format inquiry message
    const inquiryMessage = `Hi, hope you're doing well :)

We're working on ${projectName}. The shoot is planned for ${inquiryDateFormatted}. Just wanted to check if you'd be interested in being a part of it?`;

    // Send inquiry message in project-scoped conversation
    await sendMessageToProjectUser(projectId, inquiryUserId, inquiryMessage);

    // Close modal
    setInquiryModalVisible(false);
    setInquiryUserId('');
    setInquiryDate('');

    // Navigate to chat
    handleOpenChat(inquiryUserId, targetUserName || 'User', {
      projectId,
      projectTitle: project?.title,
    });
  };

  // ── Selected slot info ───────────────────────────────────────────────────

  const selectedSlot = selectedDate ? slotMap[selectedDate] : undefined;
  const selectedBooking = selectedDate ? bookingDetails[selectedDate] : undefined;

  // ── Calendar grid ────────────────────────────────────────────────────────

  const daysInMonth = getDaysInMonth(year, month);
  const firstDay = getFirstDayOfWeek(year, month);

  const calendarCells: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) {
    calendarCells.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    calendarCells.push(d);
  }

  // ── Render ───────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <EmptyState
          icon="alert-circle-outline"
          title="Something went wrong"
          subtitle={error}
          actionLabel="Retry"
          onAction={() => {
            setLoading(true);
            fetchAvailability().finally(() => setLoading(false));
          }}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} activeOpacity={0.7}>
            <Ionicons name="arrow-back" size={24} color={Colors.text} />
          </TouchableOpacity>
          <Text style={styles.screenTitle}>Availability</Text>
          <View style={{ width: 24 }} />
        </View>

        {isCompany && !targetUserId && (
          <View style={styles.companyHint}>
            <Text style={styles.companyHintText}>
              Open a crew/vendor profile and tap "View Availability" to see their calendar.
            </Text>
          </View>
        )}
        {isCompany && targetUserId && (
          <View style={styles.companyHint}>
            <Text style={styles.companyHintText}>
              Viewing {targetUserName ?? 'user'} availability (read-only)
            </Text>
          </View>
        )}

        {/* Month Navigation */}
        <View style={styles.monthNav}>
          <TouchableOpacity
            onPress={goToPrevMonth}
            style={styles.navArrow}
            activeOpacity={0.7}
          >
            <Ionicons name="chevron-back" size={24} color={Colors.text} />
          </TouchableOpacity>

          <Text style={styles.monthLabel}>
            {MONTH_NAMES[month]} {year}
          </Text>

          <TouchableOpacity
            onPress={goToNextMonth}
            style={styles.navArrow}
            activeOpacity={0.7}
          >
            <Ionicons name="chevron-forward" size={24} color={Colors.text} />
          </TouchableOpacity>
        </View>

        {/* Today Button */}
        <View style={styles.todayRow}>
          <TouchableOpacity
            onPress={goToToday}
            style={styles.todayButton}
            activeOpacity={0.7}
          >
            <Ionicons
              name="today-outline"
              size={16}
              color={Colors.primary}
            />
            <Text style={styles.todayText}>Today</Text>
          </TouchableOpacity>
        </View>

        {/* Weekday Headers */}
        <View style={styles.weekdayRow}>
          {WEEKDAYS.map((d, i) => (
            <View
              key={d}
              style={[
                styles.weekdayCell,
                i === WEEKDAYS.length - 1 && styles.lastColCell,
              ]}
            >
              <Text style={styles.weekdayText}>{d}</Text>
            </View>
          ))}
        </View>

        {/* Calendar Grid */}
        <View style={styles.calendarGrid}>
          {calendarCells.map((day, idx) => {
            if (day === null) {
              return <View key={`empty-${idx}`} style={styles.dayCell} />;
            }

            const dateStr = toDateString(year, month, day);
            const slot = slotMap[dateStr];
            const status: SlotStatus | null = slot?.status ?? null;
            const colorSet = status ? STATUS_COLORS[status] : null;
            const todayFlag = isToday(year, month, day);
            const hasBooking = !!bookingDetails[dateStr];
            const hasUnreadShootNotification = unreadShootDates.has(dateStr);

            return (
              <TouchableOpacity
                key={dateStr}
                style={[
                  styles.dayCell,
                  idx % 7 === 6 && styles.lastColCell,
                  colorSet && { backgroundColor: colorSet.bg },
                  todayFlag && styles.todayCell,
                  hasBooking && styles.hasBookingCell,
                ]}
                onPress={() => onDatePress(dateStr)}
                activeOpacity={0.6}
              >
                <Text
                  style={[
                    styles.dayText,
                    colorSet && { color: colorSet.text },
                    todayFlag && styles.todayDayText,
                  ]}
                >
                  {day}
                </Text>
                {status && (
                  <View
                    style={[styles.statusDot, { backgroundColor: colorSet!.text }]}
                  />
                )}
                {hasBooking && (
                  <View style={styles.bookingIndicator}>
                    <Ionicons name="briefcase" size={10} color={Colors.primary} />
                  </View>
                )}
                {hasUnreadShootNotification && (
                  <View style={styles.unreadNotificationDotOuter}>
                    <View style={styles.unreadNotificationDotInner} />
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Legend */}
        <View style={styles.legend}>
          {(Object.keys(STATUS_COLORS) as SlotStatus[]).map((key) => (
            <View key={key} style={styles.legendItem}>
              <View
                style={[
                  styles.legendDot,
                  { backgroundColor: STATUS_COLORS[key].text },
                ]}
              />
              <Text style={styles.legendLabel}>{STATUS_LABELS[key]}</Text>
            </View>
          ))}
        </View>
      </ScrollView>

      {/* ── Date Detail Modal ─────────────────────────────────────────────── */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setModalVisible(false)}
        >
          <TouchableOpacity
            activeOpacity={1}
            onPress={() => {}}
            style={styles.modalSheet}
          >
            {/* Handle */}
            <View style={styles.modalHandle} />

            {/* Date title */}
            <Text style={styles.modalTitle}>
              {selectedDate
                ? new Date(selectedDate + 'T00:00:00').toLocaleDateString(
                    'en-IN',
                    {
                      weekday: 'long',
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    },
                  )
                : ''}
            </Text>

            {/* Status */}
            {selectedSlot ? (
              <View style={styles.modalStatusRow}>
                <View
                  style={[
                    styles.modalStatusBadge,
                    {
                      backgroundColor:
                        STATUS_COLORS[selectedSlot.status].bg,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.modalStatusText,
                      {
                        color: STATUS_COLORS[selectedSlot.status].text,
                      },
                    ]}
                  >
                    {STATUS_LABELS[selectedSlot.status]}
                  </Text>
                </View>
              </View>
            ) : (
              <Text style={styles.modalNoData}>
                Available (no booking/block set for this date)
              </Text>
            )}

            {/* Booking Details Section */}
            {selectedBooking && (
              <View style={styles.bookingSection}>
                <View style={styles.bookingHeader}>
                  <Ionicons name="briefcase-outline" size={20} color={Colors.primary} />
                  <Text style={styles.bookingSectionTitle}>Booking Details</Text>
                </View>

                <View style={styles.bookingInfoCard}>
                  <View style={styles.bookingInfoRow}>
                    <Text style={styles.bookingInfoLabel}>Project:</Text>
                    <Text style={styles.bookingInfoValue}>{selectedBooking.projectTitle}</Text>
                  </View>

                  <View style={styles.bookingInfoRow}>
                    <Text style={styles.bookingInfoLabel}>
                      {isCompany ? 'Crew/Vendor:' : 'Company:'}
                    </Text>
                    <Text style={styles.bookingInfoValue}>
                      {/* 
                        FIX: Backend has a bug where it swaps companyUser and targetUser
                        For individual/vendor viewing their availability:
                        - booking.companyName incorrectly contains individual's name
                        - booking.targetDisplayName incorrectly contains company name
                        So we swap them back for non-company users
                      */}
                      {isCompany 
                        ? selectedBooking.targetDisplayName 
                        : selectedBooking.targetDisplayName || selectedBooking.companyName || 'Unknown Company'}
                    </Text>
                  </View>

                  {selectedBooking.roleName && (
                    <View style={styles.bookingInfoRow}>
                      <Text style={styles.bookingInfoLabel}>Role:</Text>
                      <Text style={styles.bookingInfoValue}>{selectedBooking.roleName}</Text>
                    </View>
                  )}

                  {selectedBooking.rateOffered && (
                    <View style={styles.bookingInfoRow}>
                      <Text style={styles.bookingInfoLabel}>Rate:</Text>
                      <Text style={styles.bookingInfoValue}>
                        {formatCurrency(selectedBooking.rateOffered)}
                      </Text>
                    </View>
                  )}

                  {selectedBooking.shootDates && selectedBooking.shootDates.length > 0 && (
                    <View style={styles.bookingInfoRow}>
                      <Text style={styles.bookingInfoLabel}>Dates:</Text>
                      <Text style={styles.bookingInfoValue}>
                        {formatDateRange(selectedBooking.shootDates)}
                      </Text>
                    </View>
                  )}

                  {selectedBooking.shootLocations && selectedBooking.shootLocations.length > 0 && (
                    <View style={styles.bookingInfoRow}>
                      <Text style={styles.bookingInfoLabel}>Locations:</Text>
                      <Text style={styles.bookingInfoValue}>
                        {selectedBooking.shootLocations.join(', ')}
                      </Text>
                    </View>
                  )}

                  {selectedBooking.message && (
                    <View style={styles.bookingInfoRow}>
                      <Text style={styles.bookingInfoLabel}>Message:</Text>
                      <Text style={[styles.bookingInfoValue, styles.messageText]}>
                        {selectedBooking.message}
                      </Text>
                    </View>
                  )}
                </View>

                {/* Action Buttons */}
                <View style={styles.actionButtons}>
                  {/* Chat Button */}
                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => {
                      // FIX: Backend swaps targetDisplayName and companyName for individual/vendor
                      // For non-company users, targetDisplayName contains the company name
                      const chatUserId = isCompany 
                        ? selectedBooking.targetUserId 
                        : selectedBooking.companyUserId;
                      
                      // Use targetDisplayName which has company name for non-company users
                      const chatUserName = isCompany
                        ? selectedBooking.targetDisplayName
                        : selectedBooking.targetDisplayName || selectedBooking.companyName || 'Company';
                      
                      handleOpenChat(chatUserId, chatUserName);
                    }}
                  >
                    <Ionicons name="chatbubbles-outline" size={20} color={Colors.primary} />
                    <Text style={styles.actionButtonText}>Chat</Text>
                  </TouchableOpacity>

                  {/* Invoice Button */}
                  {selectedBooking.invoiceId ? (
                    <TouchableOpacity
                      style={styles.actionButton}
                      onPress={() => handleViewInvoice(selectedBooking.invoiceId!)}
                    >
                      <Ionicons name="document-text-outline" size={20} color={Colors.success} />
                      <Text style={[styles.actionButtonText, { color: Colors.success }]}>
                        View Invoice
                      </Text>
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity
                      style={styles.actionButton}
                      onPress={() => handleCreateInvoice(selectedBooking)}
                      disabled={isCompany}
                    >
                      <Ionicons
                        name="add-circle-outline"
                        size={20}
                        color={isCompany ? Colors.textTertiary : Colors.success}
                      />
                      <Text
                        style={[
                          styles.actionButtonText,
                          { color: isCompany ? Colors.textTertiary : Colors.success },
                        ]}
                      >
                        Create Invoice
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>

                {/* Cancel Request Button (for non-company users when booking is active) */}
                {!isCompany &&
                  (selectedBooking.status === 'accepted' || selectedBooking.status === 'locked') && (
                    <TouchableOpacity
                      style={styles.cancelButton}
                      onPress={() => handleCancelRequest(selectedBooking)}
                    >
                      <Ionicons name="close-circle-outline" size={20} color={Colors.error} />
                      <Text style={styles.cancelButtonText}>Request Cancellation</Text>
                    </TouchableOpacity>
                  )}
              </View>
            )}

            {/* Notes / Booking info */}
            {selectedSlot?.notes && !selectedBooking ? (
              <View style={styles.modalInfoSection}>
                <Text style={styles.modalInfoLabel}>Notes</Text>
                <Text style={styles.modalInfoValue}>
                  {selectedSlot.notes}
                </Text>
              </View>
            ) : null}

            {/* Actions */}
            {selectedSlot?.status === 'booked' && !selectedBooking ? (
              <View style={styles.modalInfoSection}>
                <Text style={styles.modalInfoLabel}>
                  This date is booked via booking workflow. Loading details...
                </Text>
              </View>
            ) : selectedSlot?.status === 'past_work' && !selectedBooking ? (
              <View style={styles.modalInfoSection}>
                <Text style={styles.modalInfoLabel}>
                  This is a completed work date (system-managed).
                </Text>
              </View>
            ) : isCompany && !selectedBooking ? (
              <>
                {/* Chat and Book Crew buttons for company viewing available dates */}
                <View style={styles.actionButtons}>
                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => {
                      setModalVisible(false);
                      if (selectedDate && targetUserId) {
                        handleOpenInquiryChat(targetUserId, selectedDate);
                      }
                    }}
                  >
                    <Ionicons name="chatbubbles-outline" size={20} color={Colors.primary} />
                    <Text style={styles.actionButtonText}>Chat</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => {
                      setModalVisible(false);
                      // Navigate to booking request
                      if (targetUserForBooking) {
                        handleOpenBookingModal(
                          targetUserForBooking,
                          selectedDate ? [selectedDate] : [],
                        );
                      }
                    }}
                  >
                    <Ionicons name="calendar-outline" size={20} color={Colors.primary} />
                    <Text style={styles.actionButtonText}>Book Crew</Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : selectedSlot?.status === 'blocked' && !selectedBooking ? (
              <>
                <TouchableOpacity
                  style={styles.unblockButton}
                  onPress={handleUnblock}
                  disabled={blocking}
                  activeOpacity={0.7}
                >
                  {blocking ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.unblockButtonText}>
                      Mark as Available
                    </Text>
                  )}
                </TouchableOpacity>
              </>
            ) : !selectedSlot && !selectedBooking && !isCompany ? (
              <>
                <Text style={styles.blockSectionTitle}>
                  Block this date
                </Text>
                {BLOCK_REASONS.map((reason) => (
                  <TouchableOpacity
                    key={reason}
                    style={styles.reasonOption}
                    onPress={() => handleBlock(reason)}
                    disabled={blocking}
                    activeOpacity={0.7}
                  >
                    <Ionicons
                      name="close-circle-outline"
                      size={20}
                      color={Colors.error}
                    />
                    <Text style={styles.reasonText}>{reason}</Text>
                  </TouchableOpacity>
                ))}
                {blocking && (
                  <ActivityIndicator
                    size="small"
                    color={Colors.primary}
                    style={{ marginTop: Spacing.md }}
                  />
                )}
              </>
            ) : null}

            {/* Close */}
            <TouchableOpacity
              style={styles.modalClose}
              onPress={() => setModalVisible(false)}
              activeOpacity={0.7}
            >
              <Text style={styles.modalCloseText}>Close</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Booking Request Modal */}
      {targetUserForBooking && (
        <BookingRequestModal
          visible={bookingModalVisible}
          onClose={() => {
            setBookingModalVisible(false);
            setTargetUserForBooking(null);
            setBookingPrefillDates([]);
          }}
          targetUser={targetUserForBooking}
          projects={userProjects}
          initialShootDates={bookingPrefillDates}
          onSuccess={() => {
            setBookingModalVisible(false);
            setTargetUserForBooking(null);
            setBookingPrefillDates([]);
            // Refresh availability after booking
            fetchAvailability();
          }}
        />
      )}

      {/* Inquiry Request Modal */}
      <InquiryRequestModal
        visible={inquiryModalVisible}
        onClose={() => {
          setInquiryModalVisible(false);
          setInquiryUserId('');
          setInquiryDate('');
        }}
        targetUserId={inquiryUserId}
        targetName={targetUserName || 'User'}
        selectedDate={inquiryDate}
        projects={userProjects}
        projectsLoading={userProjects.length === 0}
        onSendInquiry={handleSendInquiry}
      />
    </SafeAreaView>
  );
};

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: TAB_BAR_HEIGHT + 40,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.screenPadding,
    paddingVertical: Spacing.md,
  },
  screenTitle: {
    ...Typography.h3,
    color: Colors.text,
  },
  companyHint: {
    marginHorizontal: Spacing.screenPadding,
    marginBottom: Spacing.sm,
    backgroundColor: Colors.primaryLight,
    borderRadius: Spacing.borderRadius,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  companyHintText: {
    ...Typography.caption,
    color: Colors.primary,
  },

  // Month navigation
  monthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.screenPadding,
    paddingVertical: Spacing.md,
  },
  navArrow: {
    padding: Spacing.sm,
    borderRadius: Spacing.borderRadius,
    backgroundColor: Colors.surface,
    ...Shadows.sm,
  },
  monthLabel: {
    ...Typography.h2,
    color: Colors.text,
  },

  // Today button
  todayRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  todayButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.md,
    borderRadius: Spacing.borderRadiusFull,
    backgroundColor: Colors.primaryLight,
  },
  todayText: {
    ...Typography.captionBold,
    color: Colors.primary,
    marginLeft: Spacing.xs,
  },

  // Weekday header
  weekdayRow: {
    flexDirection: 'row',
    paddingHorizontal: CALENDAR_PADDING,
    marginBottom: Spacing.xs,
  },
  weekdayCell: {
    width: CELL_SIZE,
    marginRight: CELL_GAP,
    alignItems: 'center',
  },
  lastColCell: {
    marginRight: 0,
  },
  weekdayText: {
    ...Typography.smallBold,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
  },

  // Calendar grid
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: CALENDAR_PADDING,
  },
  dayCell: {
    width: CELL_SIZE,
    height: CELL_SIZE,
    marginRight: CELL_GAP,
    marginBottom: CELL_GAP,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Spacing.sm,
    backgroundColor: Colors.surface,
    position: 'relative',
  },
  todayCell: {
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  hasBookingCell: {
    borderWidth: 1,
    borderColor: Colors.primary,
    borderStyle: 'dashed',
  },
  dayText: {
    ...Typography.bodyBold,
    color: Colors.text,
  },
  todayDayText: {
    color: Colors.primary,
  },
  statusDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    marginTop: 2,
  },
  bookingIndicator: {
    position: 'absolute',
    top: 2,
    right: 2,
    backgroundColor: Colors.surface,
    borderRadius: 10,
    padding: 2,
  },
  unreadNotificationDotOuter: {
    position: 'absolute',
    top: 2,
    left: 2,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: 'rgba(244, 15, 2, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadNotificationDotInner: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#F40F02',
  },

  // Legend
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    paddingHorizontal: Spacing.screenPadding,
    paddingTop: Spacing.xl,
    gap: Spacing.lg,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: Spacing.xs,
  },
  legendLabel: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },

  // ── Modal ────────────────────────────────────────────────────────────────
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Spacing.borderRadiusLg,
    borderTopRightRadius: Spacing.borderRadiusLg,
    paddingHorizontal: Spacing.screenPadding,
    paddingBottom: 40,
    paddingTop: Spacing.md,
    maxHeight: '85%',
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border,
    alignSelf: 'center',
    marginBottom: Spacing.lg,
  },
  modalTitle: {
    ...Typography.h3,
    color: Colors.text,
    marginBottom: Spacing.md,
  },
  modalStatusRow: {
    flexDirection: 'row',
    marginBottom: Spacing.lg,
  },
  modalStatusBadge: {
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.md,
    borderRadius: Spacing.borderRadiusFull,
  },
  modalStatusText: {
    ...Typography.captionBold,
  },
  modalNoData: {
    ...Typography.body,
    color: Colors.textSecondary,
    marginBottom: Spacing.lg,
  },
  modalInfoSection: {
    marginBottom: Spacing.lg,
  },
  modalInfoLabel: {
    ...Typography.captionBold,
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
  },
  modalInfoValue: {
    ...Typography.body,
    color: Colors.text,
  },

  // Booking section
  bookingSection: {
    marginBottom: Spacing.lg,
  },
  bookingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
    gap: Spacing.xs,
  },
  bookingSectionTitle: {
    ...Typography.captionBold,
    color: Colors.primary,
    fontSize: 14,
  },
  bookingInfoCard: {
    backgroundColor: Colors.primaryLight,
    borderRadius: Spacing.borderRadius,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  bookingInfoRow: {
    flexDirection: 'row',
    marginBottom: Spacing.sm,
  },
  bookingInfoLabel: {
    ...Typography.captionBold,
    color: Colors.textSecondary,
    width: 90,
    flexShrink: 0,
  },
  bookingInfoValue: {
    ...Typography.body,
    color: Colors.text,
    flex: 1,
  },
  messageText: {
    fontStyle: 'italic',
  },

  // Action buttons
  actionButtons: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.md,
    borderRadius: Spacing.borderRadius,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  actionButtonText: {
    ...Typography.captionBold,
    color: Colors.primary,
  },

  // Cancel button
  cancelButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.md,
    borderRadius: Spacing.borderRadius,
    backgroundColor: Colors.errorLight,
    borderWidth: 1,
    borderColor: Colors.error,
  },
  cancelButtonText: {
    ...Typography.captionBold,
    color: Colors.error,
  },

  // Block/Unblock actions
  blockSectionTitle: {
    ...Typography.captionBold,
    color: Colors.textSecondary,
    marginBottom: Spacing.md,
  },
  reasonOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  reasonText: {
    ...Typography.body,
    color: Colors.text,
    marginLeft: Spacing.md,
  },
  unblockButton: {
    backgroundColor: Colors.success,
    paddingVertical: Spacing.md,
    borderRadius: Spacing.borderRadius,
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  unblockButtonText: {
    ...Typography.button,
    color: Colors.surface,
  },

  // Close
  modalClose: {
    marginTop: Spacing.lg,
    alignItems: 'center',
    paddingVertical: Spacing.md,
  },
  modalCloseText: {
    ...Typography.bodyBold,
    color: Colors.textSecondary,
  },
});

export default AvailabilityScreen;
