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
import { AvailabilitySlot, SlotStatus } from '../../types/models';
import {
  getMyAvailability,
  getUserAvailability,
  updateAvailabilityBulk,
} from '../../api/endpoints/availability';
import EmptyState from '../../components/ui/EmptyState';
import { useAuthStore } from '../../stores/authStore';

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

// ─── Color map for slot statuses ─────────────────────────────────────────────

const STATUS_COLORS: Record<SlotStatus, { bg: string; text: string }> = {
  available: { bg: '#DCFCE7', text: '#15803D' },
  booked: { bg: '#FEE2E2', text: '#B91C1C' },
  past_work: { bg: '#DBEAFE', text: '#1D4ED8' },
  blocked: { bg: '#F3F4F6', text: '#6B7280' },
};

const STATUS_LABELS: Record<SlotStatus, string> = {
  available: 'Available',
  booked: 'Booked',
  past_work: 'Completed',
  blocked: 'Blocked',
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const authUser = useAuthStore((s) => s.user);
  const userRole = authUser?.role?.toString().toLowerCase();
  const isCompany = userRole === 'company';
  const targetUserId: string | undefined = route?.params?.userId;
  const targetUserName: string | undefined = route?.params?.displayName;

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
      const data = isCompany
        ? targetUserId
          ? await getUserAvailability(targetUserId, {
              year,
              month: month + 1, // API expects 1-indexed
            })
          : []
        : await getMyAvailability({
            year,
            month: month + 1, // API expects 1-indexed
          });
      setSlots(data);
    } catch (err: any) {
      setError(err?.message || 'Failed to load availability.');
    }
  }, [year, month, isCompany, targetUserId]);

  useEffect(() => {
    setLoading(true);
    fetchAvailability().finally(() => setLoading(false));
  }, [fetchAvailability]);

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

  // ── Selected slot info ───────────────────────────────────────────────────

  const selectedSlot = selectedDate ? slotMap[selectedDate] : undefined;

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

            return (
              <TouchableOpacity
                key={dateStr}
                style={[
                  styles.dayCell,
                  idx % 7 === 6 && styles.lastColCell,
                  colorSet && { backgroundColor: colorSet.bg },
                  todayFlag && styles.todayCell,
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

            {/* Notes / Booking info */}
            {selectedSlot?.notes ? (
              <View style={styles.modalInfoSection}>
                <Text style={styles.modalInfoLabel}>Notes</Text>
                <Text style={styles.modalInfoValue}>
                  {selectedSlot.notes}
                </Text>
              </View>
            ) : null}

            {/* Actions */}
            {selectedSlot?.status === 'booked' ? (
              <View style={styles.modalInfoSection}>
                <Text style={styles.modalInfoLabel}>
                  This date is booked via booking workflow. You cannot manually change availability for it.
                </Text>
              </View>
            ) : selectedSlot?.status === 'past_work' ? (
              <View style={styles.modalInfoSection}>
                <Text style={styles.modalInfoLabel}>
                  This is a completed work date (system-managed).
                </Text>
              </View>
            ) : isCompany ? (
              <View style={styles.modalInfoSection}>
                <Text style={styles.modalInfoLabel}>
                  Company accounts can only view calendar. Blocking/unblocking is available for individual/vendor accounts.
                </Text>
              </View>
            ) : selectedSlot?.status === 'blocked' ? (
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
            ) : (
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
            )}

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
    paddingBottom: 40,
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
  },
  todayCell: {
    borderWidth: 2,
    borderColor: Colors.primary,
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
    maxHeight: '70%',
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
