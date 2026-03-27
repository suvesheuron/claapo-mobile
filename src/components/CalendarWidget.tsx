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
import { Colors, Typography, Spacing } from '../theme';
import { Shadows } from '../theme/shadows';
import { AvailabilitySlot, Project } from '../types/models';
import { getMyAvailability } from '../api/endpoints/availability';
import { getProjects } from '../api/endpoints/projects';
import { useAuthStore } from '../stores/authStore';

// ─── Constants ───────────────────────────────────────────────────────────────

const SCREEN_WIDTH = Dimensions.get('window').width;
const CALENDAR_PADDING = Spacing.md;
const CELL_SIZE = Math.floor(
  (SCREEN_WIDTH - CALENDAR_PADDING * 2 - Spacing.sm * 6) / 7,
);
const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

// ─── Color map for slot statuses ─────────────────────────────────────────────

const STATUS_COLORS: Record<string, { bg: string; border: string }> = {
  available: { bg: '#DCFCE7', border: '#22C55E' },
  booked: { bg: '#DBEAFE', border: '#3B82F6' },
  blocked: { bg: '#FEE2E2', border: '#EF4444' },
  default: { bg: Colors.surface, border: Colors.border },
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
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function CalendarWidget({ onPressViewSchedule }: CalendarWidgetProps) {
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

  const daysInMonth = getDaysInMonth(year, month);
  const firstDayOfWeek = getFirstDayOfWeek(year, month);

  const renderCalendarDays = () => {
    const days = [];
    const totalCells = Math.ceil((firstDayOfWeek + daysInMonth) / 7) * 7;

    for (let i = 0; i < totalCells; i++) {
      const day = i - firstDayOfWeek + 1;
      const isValidDay = day > 0 && day <= daysInMonth;
      const dateStr = isValidDay ? toDateString(year, month, day) : null;
      const slot = dateStr ? slotMap[dateStr] : null;
      const activityCount = dateStr ? projectActivityMap[dateStr] ?? 0 : 0;
      const isTodayDate = isValidDay && isToday(year, month, day);
      const colorConfig = slot ? STATUS_COLORS[slot.status] || STATUS_COLORS.default : STATUS_COLORS.default;

      days.push(
        <View
          key={i}
          style={[
            styles.dayCell,
            { width: CELL_SIZE, height: CELL_SIZE },
            !isValidDay && styles.emptyCell,
          ]}
        >
          {isValidDay && (
            <>
              <View
                style={[
                  styles.dayIndicator,
                  isTodayDate && styles.todayIndicator,
                  isCompany
                    ? activityCount > 0 && styles.projectDayIndicator
                    : slot && { backgroundColor: colorConfig.bg, borderColor: colorConfig.border },
                ]}
              />
              <Text
                style={[
                  styles.dayText,
                  isTodayDate && styles.todayText,
                  isCompany
                    ? activityCount > 0 && styles.projectDayText
                    : slot && { color: colorConfig.border },
                ]}
              >
                {day}
              </Text>
              {isCompany && activityCount > 1 && (
                <Text style={styles.projectCountBadge}>{activityCount}</Text>
              )}
            </>
          )}
        </View>
      );
    }

    return days;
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

      {/* Calendar Grid */}
      {!loading && (
        <>
          {/* Weekday Headers */}
          <View style={styles.weekdaysRow}>
            {WEEKDAYS.map((day, index) => (
              <Text key={index} style={styles.weekdayText}>
                {day}
              </Text>
            ))}
          </View>

          {/* Days Grid */}
          <View style={styles.daysGrid}>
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
                  <View style={[styles.legendDot, { backgroundColor: STATUS_COLORS.available.bg, borderColor: STATUS_COLORS.available.border }]} />
                  <Text style={styles.legendText}>Available</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: STATUS_COLORS.booked.bg, borderColor: STATUS_COLORS.booked.border }]} />
                  <Text style={styles.legendText}>Booked</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: STATUS_COLORS.blocked.bg, borderColor: STATUS_COLORS.blocked.border }]} />
                  <Text style={styles.legendText}>Blocked</Text>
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
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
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
    ...Typography.captionBold,
    color: Colors.text,
    fontSize: 14,
    marginTop: 2,
  },
  todayButton: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: Spacing.borderRadius,
    backgroundColor: Colors.primaryLight,
  },
  todayButtonText: {
    ...Typography.small,
    color: Colors.primary,
    fontWeight: '600',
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
  projectDayIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.info,
    borderColor: Colors.info,
    borderWidth: 1,
  },
  projectDayText: {
    color: Colors.info,
    fontWeight: '700',
  },
  projectCountBadge: {
    position: 'absolute',
    right: 3,
    top: 2,
    ...Typography.small,
    color: Colors.info,
    fontWeight: '700',
    fontSize: 10,
  },
  companyMessage: {
    alignItems: 'center',
    paddingVertical: Spacing.xl,
    paddingHorizontal: Spacing.lg,
  },
  companyMessageTitle: {
    ...Typography.captionBold,
    color: Colors.text,
    fontSize: 15,
    marginTop: Spacing.md,
    marginBottom: Spacing.xs,
  },
  companyMessageText: {
    ...Typography.small,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  weekdaysRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: Spacing.xs,
    paddingHorizontal: Spacing.xs,
  },
  weekdayText: {
    ...Typography.small,
    color: Colors.textTertiary,
    fontWeight: '600',
    textAlign: 'center',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  dayCell: {
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: Spacing.borderRadius,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  emptyCell: {
    backgroundColor: 'transparent',
    borderWidth: 0,
  },
  dayIndicator: {
    position: 'absolute',
    top: 4,
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  todayIndicator: {
    width: CELL_SIZE - 8,
    height: CELL_SIZE - 8,
    borderRadius: (CELL_SIZE - 8) / 2,
    backgroundColor: Colors.primaryLight,
    borderColor: Colors.primary,
    borderWidth: 2,
  },
  dayText: {
    ...Typography.small,
    color: Colors.text,
    fontWeight: '500',
  },
  todayText: {
    color: Colors.primary,
    fontWeight: '700',
  },
  legend: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1,
  },
  projectLegendDot: {
    backgroundColor: Colors.info,
    borderColor: Colors.info,
  },
  legendText: {
    ...Typography.small,
    color: Colors.textSecondary,
  },
  viewAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.sm,
    marginTop: Spacing.sm,
    borderRadius: Spacing.borderRadius,
    backgroundColor: Colors.primaryLight,
  },
  viewAllButtonText: {
    ...Typography.small,
    color: Colors.primary,
    fontWeight: '600',
  },
});
