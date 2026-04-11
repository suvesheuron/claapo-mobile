import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import type { Project, ProjectStatus } from '../../types/models';
import { getProjectsLimited } from '../../api/endpoints/projects';
import EmptyState from '../../components/ui/EmptyState';

// ─── Constants ───────────────────────────────────────────────────────────────

const SCREEN_WIDTH = Dimensions.get('window').width;
const CELL_GAP = 2;
const CALENDAR_PADDING = Spacing.screenPadding;
const CELL_SIZE = Math.floor((SCREEN_WIDTH - CALENDAR_PADDING * 2 - CELL_GAP * 6) / 7);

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

const STATUS_COLORS: Record<ProjectStatus, { bg: string; text: string }> = {
  draft: { bg: Colors.borderLight, text: Colors.textSecondary },
  open: { bg: Colors.infoLight, text: Colors.primary },
  active: { bg: Colors.warningLight, text: Colors.warning },
  completed: { bg: Colors.successLight, text: Colors.success },
  cancelled: { bg: Colors.errorLight, text: Colors.error },
};

const STATUS_LABELS: Record<ProjectStatus, string> = {
  draft: 'Draft',
  open: 'Open',
  active: 'Ongoing',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstDayOfWeek(year: number, month: number): number {
  return new Date(year, month, 1).getDay();
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toDateString(year: number, month: number, day: number): string {
  // month is 0-indexed
  return `${year}-${pad2(month + 1)}-${pad2(day)}`;
}

function isToday(year: number, month: number, day: number): boolean {
  const now = new Date();
  return now.getFullYear() === year && now.getMonth() === month && now.getDate() === day;
}

function formatDateRange(start: string, end: string): string {
  const s = new Date(start);
  const e = new Date(end);
  if (isNaN(s.getTime()) || isNaN(e.getTime())) return '--';
  if (s.getFullYear() === e.getFullYear()) {
    return `${s.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })} - ${e.toLocaleDateString('en-IN', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })}`;
  }
  return `${s.toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })} - ${e.toLocaleDateString('en-IN', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })}`;
}

function buildProjectMapForMonth(year: number, month: number, projects: Project[]) {
  // dateStr (YYYY-MM-DD) -> project
  // Use shootDates first, fall back to project date range only if shootDates is empty.
  const map: Record<string, Project> = {};
  for (const p of projects) {
    // Prefer shootDates if available
    if (p.shootDates?.length) {
      for (const dateStr of p.shootDates) {
        const d = new Date(dateStr);
        if (!isNaN(d.getTime()) && d.getFullYear() === year && d.getMonth() === month) {
          const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          map[key] = p;
        }
      }
      continue;
    }

    // Fall back to date range expansion only if shootDates is empty
    const start = new Date(p.startDate);
    const end = new Date(p.endDate);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) continue;

    const cur = new Date(start);
    while (cur <= end) {
      if (cur.getFullYear() === year && cur.getMonth() === month) {
        map[toDateString(year, month, cur.getDate())] = p;
      }
      cur.setDate(cur.getDate() + 1);
    }
  }
  return map;
}

export default function CompanyProjectAvailabilityScreenUI({ navigation }: any) {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth()); // 0-indexed

  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [modalVisible, setModalVisible] = useState(false);

  const monthLabel = MONTH_NAMES[month];

  const projectMap = useMemo(
    () => buildProjectMapForMonth(year, month, projects),
    [year, month, projects],
  );

  const selectedProject = useMemo(() => {
    if (!selectedDate) return undefined;
    return projectMap[selectedDate];
  }, [projectMap, selectedDate]);

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getProjectsLimited(100);
      setProjects(data);
    } catch (err: any) {
      setError(err?.message ?? 'Failed to load projects.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  const goToPrevMonth = () => {
    if (month === 0) {
      setMonth(11);
      setYear((y) => y - 1);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const goToNextMonth = () => {
    if (month === 11) {
      setMonth(0);
      setYear((y) => y + 1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const goToToday = () => {
    const t = new Date();
    setYear(t.getFullYear());
    setMonth(t.getMonth());
  };

  const onDatePress = (dateStr: string) => {
    setSelectedDate(dateStr);
    setModalVisible(true);
  };

  // Calendar grid
  const daysInMonth = getDaysInMonth(year, month);
  const firstDay = getFirstDayOfWeek(year, month);

  const calendarCells: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) calendarCells.push(null);
  for (let d = 1; d <= daysInMonth; d++) calendarCells.push(d);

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
            fetchProjects().finally(() => {});
          }}
        />
      </SafeAreaView>
    );
  }

  const selectedStatus = selectedProject?.status;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => {
              if (navigation?.canGoBack?.()) navigation.goBack();
              else navigation?.goBack?.();
            }}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={24} color={Colors.text} />
          </TouchableOpacity>
          <Text style={styles.screenTitle}>Availability</Text>
          <View style={{ width: 24 }} />
        </View>

        <View style={styles.companyHint}>
          <Text style={styles.companyHintText}>
            Project schedule across months (view-only)
          </Text>
        </View>

        {/* Month navigation */}
        <View style={styles.monthNav}>
          <TouchableOpacity onPress={goToPrevMonth} style={styles.navArrow} activeOpacity={0.7}>
            <Ionicons name="chevron-back" size={24} color={Colors.text} />
          </TouchableOpacity>

          <Text style={styles.monthLabel}>
            {monthLabel} {year}
          </Text>

          <TouchableOpacity onPress={goToNextMonth} style={styles.navArrow} activeOpacity={0.7}>
            <Ionicons name="chevron-forward" size={24} color={Colors.text} />
          </TouchableOpacity>
        </View>

        {/* Today button */}
        <View style={styles.todayRow}>
          <TouchableOpacity onPress={goToToday} style={styles.todayButton} activeOpacity={0.7}>
            <Ionicons name="today-outline" size={16} color={Colors.primary} />
            <Text style={styles.todayText}>Today</Text>
          </TouchableOpacity>
        </View>

        {/* Weekday headers */}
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

        {/* Calendar grid */}
        <View style={styles.calendarGrid}>
          {calendarCells.map((day, idx) => {
            if (day === null) return <View key={`empty-${idx}`} style={styles.dayCell} />;

            const dateStr = toDateString(year, month, day);
            const project = projectMap[dateStr];
            const status = project?.status ?? null;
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
                  numberOfLines={1}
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
          {(Object.keys(STATUS_COLORS) as ProjectStatus[]).map((key) => (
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
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: Colors.textTertiary }]} />
            <Text style={styles.legendLabel}>No Projects</Text>
          </View>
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
            <View style={styles.modalHandle} />

            <Text style={styles.modalTitle}>
              {selectedDate
                ? new Date(selectedDate + 'T00:00:00').toLocaleDateString('en-IN', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })
                : ''}
            </Text>

            {selectedProject ? (
              <>
                <View style={styles.modalStatusRow}>
                  <View
                    style={[
                      styles.modalStatusBadge,
                      { backgroundColor: STATUS_COLORS[selectedStatus!].bg },
                    ]}
                  >
                    <Text
                      style={[
                        styles.modalStatusText,
                        { color: STATUS_COLORS[selectedStatus!].text },
                      ]}
                    >
                      {STATUS_LABELS[selectedStatus!]}
                    </Text>
                  </View>
                </View>

                <View style={styles.modalInfoSection}>
                  <Text style={styles.modalInfoLabel}>Project</Text>
                  <Text style={styles.modalInfoValue}>
                    {selectedProject.title}
                  </Text>
                </View>

                <View style={styles.modalInfoSection}>
                  <Text style={styles.modalInfoLabel}>Production House</Text>
                  <Text style={styles.modalInfoValue}>
                    {selectedProject.productionHouseName ?? '--'}
                  </Text>
                </View>

                <View style={styles.modalInfoSection}>
                  <Text style={styles.modalInfoLabel}>Dates</Text>
                  <Text style={styles.modalInfoValue}>
                    {formatDateRange(selectedProject.startDate, selectedProject.endDate)}
                  </Text>
                </View>
              </>
            ) : (
              <Text style={styles.modalNoData}>No Projects scheduled for this day.</Text>
            )}

            <TouchableOpacity
              style={styles.modalClose}
              activeOpacity={0.7}
              onPress={() => setModalVisible(false)}
            >
              <Text style={styles.modalCloseText}>Close</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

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

  // ── Modal ───────────────────────────────────────────────────────────────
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
    marginTop: Spacing.md,
    marginHorizontal: 2,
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

