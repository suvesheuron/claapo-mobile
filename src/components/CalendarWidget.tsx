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
const CELL_WIDTH = Math.floor(
  (SCREEN_WIDTH - CALENDAR_PADDING * 2 - CELL_GAP * 6) / 7,
);
const CELL_HEIGHT = 54; // Match web UI min-h-[54px]
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

// Project status colors - matching web UI exactly
const PROJECT_STATUS_COLORS: Record<string, { bg: string; border: string; text: string; dot: string; label: string }> = {
  draft:     { bg: '#F3F4F6', border: '#E5E7EB', text: '#6B7280', dot: '#9CA3AF', label: 'Draft' },
  open:      { bg: '#DCFCE7', border: '#86EFAC', text: '#15803D', dot: '#16A34A', label: 'Open' },
  active:    { bg: '#FCD34D', border: '#D97706', text: '#78350F', dot: '#D97706', label: 'Ongoing' },
  in_progress: { bg: '#FCD34D', border: '#D97706', text: '#78350F', dot: '#D97706', label: 'Ongoing' },
  completed: { bg: Colors.primaryLight, border: '#8DB2FA', text: Colors.primaryDarker, dot: Colors.primary, label: 'Completed' },
  cancelled: { bg: '#FCA5A5', border: '#DC2626', text: '#7F1D1D', dot: '#DC2626', label: 'Cancelled' },
};

// Priority order for calendar display: active > open > draft > completed > cancelled
const STATUS_PRIORITY: Record<string, number> = { active: 0, open: 1, draft: 2, in_progress: 3, completed: 4, cancelled: 5 };

// Unique legend items (deduplicated by label)
const UNIQUE_STATUS_LEGEND = [
  { key: 'draft', ...PROJECT_STATUS_COLORS.draft },
  { key: 'open', ...PROJECT_STATUS_COLORS.open },
  { key: 'active', ...PROJECT_STATUS_COLORS.active },
  { key: 'completed', ...PROJECT_STATUS_COLORS.completed },
  { key: 'cancelled', ...PROJECT_STATUS_COLORS.cancelled },
];

// Color map for slot statuses - ONLY FOUR COLORS (for individual/vendor)
// `text` is used for the day number, `dot` is used for the small status dot + legend dot.
const STATUS_COLORS: Record<string, { bg: string; text: string; dot: string }> = {
  // Match company calendar palette for consistency across roles.
  available: { bg: '#DCFCE7', text: '#15803D', dot: '#16A34A' },      // Same as company "Open"
  ongoing: { bg: '#FCD34D', text: '#78350F', dot: '#D97706' },        // Same as company "Ongoing"
  completed: { bg: '#60A5FA', text: '#0F1F4D', dot: '#1D4ED8' },      // Same as company "Completed"
  unavailable: { bg: '#FCA5A5', text: '#7F1D1D', dot: '#DC2626' },    // Same as company "Cancelled"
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
  notificationDates?: string[];
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function CalendarWidget({ onPressViewSchedule, onDatePress, notificationDates = [] }: CalendarWidgetProps) {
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

  const notificationDateSet = useMemo(
    () => new Set(notificationDates.map((d) => normalizeDateKey(d))),
    [notificationDates],
  );

  // Build day-to-projects map like web UI
  const dayProjectsMap = useMemo(() => {
    const map: Record<string, Project[]> = {};
    
    projects.forEach((project) => {
      // Use shootDates if available, otherwise fall back to startDate-endDate range
      if (project.shootDates && project.shootDates.length > 0) {
        for (const shootDateStr of project.shootDates) {
          const shootDate = new Date(shootDateStr);
          if (shootDate.getFullYear() === year && shootDate.getMonth() === month) {
            const day = shootDate.getDate();
            const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            if (!map[key]) map[key] = [];
            map[key].push(project);
          }
        }
      } else if (project.startDate && project.endDate) {
        // Fallback: use entire project timeline
        const start = new Date(project.startDate);
        const end = new Date(project.endDate);
        for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
          if (d.getFullYear() === year && d.getMonth() === month) {
            const day = d.getDate();
            const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            if (!map[key]) map[key] = [];
            map[key].push(project);
          }
        }
      }
    });

    // Sort each day's projects by priority (active first, cancelled last)
    for (const day in map) {
      map[day].sort((a, b) => (STATUS_PRIORITY[a.status] ?? 9) - (STATUS_PRIORITY[b.status] ?? 9));
    }

    return map;
  }, [projects, year, month]);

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
      const dayProjects = dayProjectsMap[dateStr] || [];
      const hasUnreadNotification = notificationDateSet.has(dateStr);
      // Primary project is the highest-priority non-cancelled project; fall back to first
      const primaryProject = dayProjects.find(p => p.status !== 'cancelled') ?? dayProjects[0] ?? null;
      const primaryProjectConfig = primaryProject ? PROJECT_STATUS_COLORS[primaryProject.status] ?? PROJECT_STATUS_COLORS.draft : null;
      const hasMultiple = dayProjects.length > 1;

      // For company users: use project status colors
      // For individual/vendor users: show availability slot colors
      let cellBgStyle = {};
      let textStyle = {};
      let projectTitleStyle = {};
      let isClickable = false;
      let slotDotColor = Colors.text;

      if (isCompany) {
        // Company view: dates with projects get status-based colors
        if (primaryProjectConfig) {
          cellBgStyle = { 
            backgroundColor: primaryProjectConfig.bg,
            borderColor: primaryProjectConfig.border,
            borderWidth: 1,
          };
          textStyle = { color: primaryProjectConfig.text, fontWeight: '700' as const };
          projectTitleStyle = { color: primaryProjectConfig.text, opacity: 0.8 };
          isClickable = true;
        } else {
          cellBgStyle = { 
            backgroundColor: Colors.surface,
            borderColor: '#E5E7EB',
            borderWidth: 1,
          };
          textStyle = { color: Colors.text };
          isClickable = true;
        }
      } else {
        // Individual/vendor: use availability slot colors
        const mappedStatus = slot ? mapStatusToColor(slot.status) : 'available';
        const colorConfig = STATUS_COLORS[mappedStatus];
        cellBgStyle = { backgroundColor: colorConfig.bg };
        textStyle = { color: colorConfig.text };
        slotDotColor = colorConfig.dot;
        isClickable = true;
      }

      return (
        <TouchableOpacity
          key={dateStr}
          style={[
            styles.dayCell,
            idx % 7 === 6 && styles.lastColCell,
            cellBgStyle,
            isTodayDate && styles.todayCell,
          ]}
          onPress={() => isClickable && onDatePress?.(dateStr)}
          disabled={!isClickable}
          activeOpacity={isClickable ? 0.6 : 1}
          accessibilityState={{ disabled: !isClickable }}
        >
          <Text
            style={[
              styles.dayText,
              textStyle,
              isTodayDate && styles.todayDayText,
            ]}
          >
            {day}
          </Text>
          {isCompany && primaryProject && (
            <Text 
              style={[styles.projectTitleText, projectTitleStyle]} 
              numberOfLines={1}
            >
              {primaryProject.title}
            </Text>
          )}
          {!isCompany && slot && (
            <View
              style={[styles.statusDot, { backgroundColor: slotDotColor }]}
            />
          )}
          {isCompany && hasMultiple && (
            <View style={styles.multipleProjectsBadge}>
              <Text style={styles.multipleProjectsBadgeText}>{dayProjects.length}</Text>
            </View>
          )}
          {hasUnreadNotification && (
            <View style={styles.unreadNotificationDotOuter}>
              <View style={styles.unreadNotificationDotInner} />
            </View>
          )}
          {isTodayDate && !primaryProjectConfig && isCompany && (
            <View style={styles.todayIndicator} />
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
          <View style={styles.headerIconContainer}>
            <Ionicons name="folder-outline" size={12} color={Colors.primary} />
          </View>
        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity onPress={goToPreviousMonth} style={styles.navButton}>
            <Ionicons name="chevron-back" size={14} color={Colors.textSecondary} />
          </TouchableOpacity>
          <Text style={styles.monthYearText}>
            {MONTH_NAMES[month]} {year}
          </Text>
          <TouchableOpacity onPress={goToNextMonth} style={styles.navButton}>
            <Ionicons name="chevron-forward" size={14} color={Colors.textSecondary} />
          </TouchableOpacity>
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
                {UNIQUE_STATUS_LEGEND.map((item) => (
                  <View key={item.key} style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: item.dot }]} />
                    <Text style={[styles.legendText, styles.legendTextNeutral]}>{item.label}</Text>
                  </View>
                ))}
              </>
            ) : (
              <>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: STATUS_COLORS.available.dot }]} />
                  <Text style={[styles.legendText, styles.legendTextNeutral]}>Available</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: STATUS_COLORS.ongoing.dot }]} />
                  <Text style={[styles.legendText, styles.legendTextNeutral]}>Ongoing</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: STATUS_COLORS.completed.dot }]} />
                  <Text style={[styles.legendText, styles.legendTextNeutral]}>Completed</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: STATUS_COLORS.unavailable.dot }]} />
                  <Text style={[styles.legendText, styles.legendTextNeutral]}>Unavailable</Text>
                </View>
              </>
            )}
          </View>

          {/* View Full Schedule Button - only for non-company users */}
          {!isCompany && onPressViewSchedule && (
            <TouchableOpacity style={styles.viewAllButton} onPress={onPressViewSchedule}>
              <Ionicons name="calendar-outline" size={16} color={Colors.primary} />
              <Text style={styles.viewAllButtonText}>
                View Full Schedule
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
    borderRadius: 24, // Match web UI rounded-3xl
    padding: Spacing.lg, // Match web UI p-6
    ...Shadows.sm,
    // Ensure container doesn't overflow
    width: SCREEN_WIDTH - Spacing.screenPadding * 2,
    alignSelf: 'center',
    borderWidth: 1,
    borderColor: '#F3F4F6', // Match web UI border-neutral-100
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  headerIconContainer: {
    width: 24,
    height: 24,
    borderRadius: 8,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  title: {
    ...Typography.h3,
    color: Colors.text,
    fontWeight: '800',
    fontSize: 14,
  },
  monthYearText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.text,
    minWidth: 100,
    textAlign: 'center',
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
    width: CELL_WIDTH * 7 + CELL_GAP * 6,
    alignSelf: 'center',
  },
  weekdayCell: {
    width: CELL_WIDTH,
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
    fontSize: 10,
  },

  // Calendar grid
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    // Remove paddingHorizontal, use explicit width
    width: CELL_WIDTH * 7 + CELL_GAP * 6,
    alignSelf: 'center',
  },
  dayCell: {
    width: CELL_WIDTH,
    height: CELL_HEIGHT,
    marginRight: CELL_GAP,
    marginBottom: CELL_GAP,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: Colors.surface,
    position: 'relative',
    padding: 4,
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
    fontSize: 11,
  },
  todayDayText: {
    color: Colors.primary,
  },
  projectDayText: {
    color: Colors.primary,
    fontWeight: '700',
  },
  projectTitleText: {
    fontSize: 7,
    fontWeight: '600',
    marginTop: 1,
    textAlign: 'center',
    lineHeight: 9,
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
  multipleProjectsBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    backgroundColor: Colors.primary,
    borderRadius: 6,
    minWidth: 12,
    height: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  multipleProjectsBadgeText: {
    fontSize: 7,
    fontWeight: '700',
    color: Colors.surface,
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
  todayIndicator: {
    position: 'absolute',
    bottom: 3,
    left: '50%',
    marginLeft: -2,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.primary,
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
  legendTextNeutral: {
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
