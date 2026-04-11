import React, { useState, useCallback, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, Shadows } from '../theme';
import { AvailabilitySlot, Project } from '../types/models';
import { getMyAvailability } from '../api/endpoints/availability';
import { getProjects } from '../api/endpoints/projects';
import { useAuthStore } from '../stores/authStore';

// ─── Constants ───────────────────────────────────────────────────────────────

const SCREEN_WIDTH = Dimensions.get('window').width;
const CALENDAR_PADDING = 16;
const CELL_GAP = 4;
const CELL_SIZE = Math.floor(
  (SCREEN_WIDTH - CALENDAR_PADDING * 2 - CELL_GAP * 6) / 7,
);
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

// ─── Color map for slot statuses - ONLY FOUR COLORS ──────────────────────────
// Green=Available, Yellow=Ongoing, Blue=Completed, Red=Unavailable

const STATUS_COLORS: Record<string, { bg: string; text: string }> = {
  available: { bg: '#D1FAE5', text: '#065F46' },      // Green
  ongoing: { bg: '#FEF3C7', text: '#92400E' },        // Yellow (darker shade)
  completed: { bg: '#BFDBFE', text: '#1E40AF' },      // Blue (darker shade)
  unavailable: { bg: '#FECACA', text: '#991B1B' },    // Red (darker shade)
};

// Map all possible API status names to the four colors
const mapStatusToColor = (status: string): string => {
  if (status === 'blocked') return 'unavailable';      // Red
  if (status === 'booked') return 'ongoing';           // Yellow
  if (status === 'past_work') return 'completed';      // Blue
  if (status === 'available') return 'available';      // Green
  return 'available';  // Default to Green (Available)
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

// ─── Props ───────────────────────────────────────────────────────────────────

interface CalendarWidgetProps {
  onPressViewSchedule?: () => void;
  onDatePress?: (dateStr: string) => void;
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function CalendarWidget({ onPressViewSchedule, onDatePress }: CalendarWidgetProps) {
  const now = new Date();
  const authUser = useAuthStore((s) => s.user);
  const userRole = authUser?.role?.toString().toLowerCase();
  const isCompany = userRole === 'company';

  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchCalendarData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      if (isCompany) {
        const data = await getProjects();
        setProjects(data);
        setSlots([]);
        return;
      }
      const result = await getMyAvailability({ year, month: month + 1 });
      setSlots(result.slots);
      setProjects([]);
    } catch (err: any) {
      setSlots([]);
      setProjects([]);
      setError(err?.payload?.message ?? 'Failed to load availability');
    } finally {
      setLoading(false);
    }
  }, [year, month, isCompany]);

  useEffect(() => {
    fetchCalendarData();
  }, [fetchCalendarData]);

  const slotMap = useMemo(() => {
    const map: Record<string, AvailabilitySlot> = {};
    slots.forEach((s) => {
      map[normalizeDateKey(s.date)] = s;
    });
    return map;
  }, [slots]);

  const projectActivityMap = useMemo(() => {
    const map: Record<string, number> = {};
    projects.forEach((project) => {
      const addDate = (input: string) => {
        const key = normalizeDateKey(input);
        map[key] = (map[key] ?? 0) + 1;
      };

      if (project.shootDates?.length) {
        project.shootDates.forEach(addDate);
        return;
      }

      if (!project.startDate || !project.endDate) return;
      const start = new Date(project.startDate);
      const end = new Date(project.endDate);
      if (isNaN(start.getTime()) || isNaN(end.getTime())) return;
      for (
        let d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
        d <= new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()));
        d = new Date(d.getTime() + 24 * 60 * 60 * 1000)
      ) {
        addDate(d.toISOString());
      }
    });
    return map;
  }, [projects]);

  const goToPreviousMonth = () => {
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
    setYear(now.getFullYear());
    setMonth(now.getMonth());
  };

  // ─── Calendar grid construction ────────────────────────────────────────────

  const daysInMonth = getDaysInMonth(year, month);
  const firstDay = getFirstDayOfWeek(year, month);

  const calendarCells: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) {
    calendarCells.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    calendarCells.push(d);
  }

  const renderCalendarDays = () => {
    return calendarCells.map((day, idx) => {
      if (day === null) {
        return <View key={`empty-${idx}`} style={styles.dayCell} />;
      }

      const dateStr = toDateString(year, month, day);
      const slot = slotMap[dateStr];
      const activityCount = projectActivityMap[dateStr] ?? 0;
      const isTodayDate = isToday(year, month, day);
      
      // Map to exactly FOUR colors - no defaults, no extras
      const mappedStatus = slot ? mapStatusToColor(slot.status) : 'available';
      const colorConfig = STATUS_COLORS[mappedStatus];
      
      // Make unavailable (Red) dates clickable for individual/vendor
      // They need to see block notes and unblock dates
      const isUnavailable = mappedStatus === 'unavailable';
      const isClickable = !!onDatePress;  // Always clickable if handler exists

      return (
        <TouchableOpacity
          key={dateStr}
          style={[
            styles.dayCell,
            idx % 7 === 6 && styles.lastColCell,
            { backgroundColor: colorConfig.bg },
            isTodayDate && styles.todayCell,
            isCompany && activityCount > 0 && styles.hasProjectCell,
            isUnavailable && styles.unavailableCell,
          ]}
          onPress={() => onDatePress?.(dateStr)}
          disabled={!isClickable}
          activeOpacity={isClickable ? 0.6 : 1}
          accessibilityState={{ disabled: !isClickable }}
        >
          <Text
            style={[
              styles.dayText,
              { color: colorConfig.text },
              isTodayDate && styles.todayDayText,
              isCompany && activityCount > 0 && styles.projectDayText,
              isUnavailable && styles.unavailableText,
            ]}
          >
            {day}
          </Text>
          {slot && !isCompany && (
            <View
              style={[styles.statusDot, { backgroundColor: colorConfig.text }]}
            />
          )}
          {isCompany && activityCount > 1 && (
            <Text style={styles.projectCountBadge}>{activityCount}</Text>
          )}
        </TouchableOpacity>
      );
    });
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.title}>{isCompany ? 'Project Schedule' : 'Schedule'}</Text>
          <Text style={styles.subtitle}>
            {MONTH_NAMES[month]} {year}
          </Text>
        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity onPress={goToToday} style={styles.todayButton}>
            <Ionicons name="today-outline" size={16} color={Colors.primary} />
            <Text style={styles.todayButtonText}>Today</Text>
          </TouchableOpacity>
          <View style={styles.navButtons}>
            <TouchableOpacity onPress={goToPreviousMonth} style={styles.navButton}>
              <Ionicons name="chevron-back" size={16} color={Colors.text} />
            </TouchableOpacity>
            <TouchableOpacity onPress={goToNextMonth} style={styles.navButton}>
              <Ionicons name="chevron-forward" size={16} color={Colors.text} />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Loading State */}
      {loading && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color={Colors.primary} />
        </View>
      )}

      {/* Calendar */}
      {!loading && (
        <>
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
            {renderCalendarDays()}
          </View>

          {/* Legend */}
          <View style={styles.legend}>
            {isCompany ? (
              <>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, styles.projectLegendDot]} />
                  <Text style={styles.legendText}>Project activity</Text>
                </View>
                <View style={styles.legendItem}>
                  <Text style={styles.legendText}>Number shows overlapping activities</Text>
                </View>
              </>
            ) : (
              <>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: STATUS_COLORS.available.text }]} />
                  <Text style={styles.legendText}>Available</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: STATUS_COLORS.ongoing.text }]} />
                  <Text style={styles.legendText}>Ongoing</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: STATUS_COLORS.completed.text }]} />
                  <Text style={styles.legendText}>Completed</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: STATUS_COLORS.unavailable.text }]} />
                  <Text style={styles.legendText}>Unavailable</Text>
                </View>
              </>
            )}
          </View>

          {/* View Full Schedule Button */}
          {onPressViewSchedule && (
            <TouchableOpacity style={styles.viewAllButton} onPress={onPressViewSchedule}>
              <Ionicons name="calendar-outline" size={16} color={Colors.primary} />
              <Text style={styles.viewAllButtonText}>
                {isCompany ? 'View Project Schedule' : 'View Full Schedule'}
              </Text>
              <Ionicons name="chevron-forward" size={16} color={Colors.primary} />
            </TouchableOpacity>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.surface,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.md,
    ...Shadows.sm,
    // Ensure container doesn't overflow
    width: SCREEN_WIDTH - Spacing.screenPadding * 2,
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  headerLeft: {
    flex: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  title: {
    ...Typography.captionBold,
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    fontSize: 11,
  },
  subtitle: {
    ...Typography.h3,
    color: Colors.text,
    marginTop: 2,
  },
  todayButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.md,
    borderRadius: Spacing.borderRadiusFull,
    backgroundColor: Colors.primaryLight,
  },
  todayButtonText: {
    ...Typography.captionBold,
    color: Colors.primary,
    marginLeft: Spacing.xs,
  },
  navButtons: {
    flexDirection: 'row',
    gap: 2,
  },
  navButton: {
    width: 28,
    height: 28,
    borderRadius: Spacing.borderRadius,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingContainer: {
    paddingVertical: Spacing.xl,
    alignItems: 'center',
  },

  // Weekday header
  weekdayRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
    width: CELL_SIZE * 7 + CELL_GAP * 6,
    alignSelf: 'center',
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
    // Remove paddingHorizontal, use explicit width
    width: CELL_SIZE * 7 + CELL_GAP * 6,
    alignSelf: 'center',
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
  hasProjectCell: {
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
  projectDayText: {
    color: Colors.primary,
    fontWeight: '700',
  },
  unavailableCell: {
    // Red dates are clickable - users need to manage unavailability
  },
  unavailableText: {
    // No strikethrough - keep text readable
  },
  statusDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    marginTop: 2,
  },
  projectCountBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    ...Typography.small,
    color: Colors.primary,
    fontWeight: '700',
    fontSize: 9,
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
  projectLegendDot: {
    backgroundColor: Colors.primary,
  },
  legendText: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  viewAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.sm,
    marginTop: Spacing.md,
    borderRadius: Spacing.borderRadius,
    backgroundColor: Colors.primaryLight,
  },
  viewAllButtonText: {
    ...Typography.captionBold,
    color: Colors.primary,
    fontWeight: '600',
  },
});
