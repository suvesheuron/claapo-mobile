import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Card from '../../components/ui/Card';
import EmptyState from '../../components/ui/EmptyState';
import { Colors, Typography, Spacing, Shadows } from '../../theme';
import type { Project } from '../../types/models';
import { getProjectsLimited } from '../../api/endpoints/projects';

interface CalendarCell {
  d: number;
  muted: boolean;
  project: Project | null;
}

const MONTHS = [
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

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const STATUS_CONFIG: Record<
  Project['status'],
  { bg: string; text: string; label: string }
> = {
  draft: { bg: Colors.borderLight, text: Colors.textSecondary, label: 'Draft' },
  open: { bg: Colors.primaryLight, text: Colors.primary, label: 'Open' },
  active: { bg: Colors.warningLight, text: Colors.warning, label: 'Ongoing' },
  completed: {
    bg: Colors.successLight,
    text: Colors.success,
    label: 'Completed',
  },
  cancelled: { bg: Colors.errorLight, text: Colors.error, label: 'Cancelled' },
};

function formatShortDate(date: string | undefined | null) {
  if (!date) return '--';
  const d = new Date(date);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function buildCompanyCalendar(
  year: number,
  monthIndex: number,
  projects: Project[],
): CalendarCell[] {
  const firstDay = new Date(year, monthIndex, 1).getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const prevDays = new Date(year, monthIndex, 0).getDate();

  // Map day-of-month -> a project for that day.
  // Use shootDates first, fall back to project date range only if shootDates is empty.
  const dayMap: Record<number, Project> = {};
  for (const p of projects) {
    // Prefer shootDates if available
    if (p.shootDates?.length) {
      for (const dateStr of p.shootDates) {
        const d = new Date(dateStr);
        if (!isNaN(d.getTime()) && d.getFullYear() === year && d.getMonth() === monthIndex) {
          dayMap[d.getDate()] = p;
        }
      }
      continue;
    }

    // Fall back to date range expansion only if shootDates is empty
    const start = new Date(p.startDate);
    const end = new Date(p.endDate);
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      if (d.getFullYear() === year && d.getMonth() === monthIndex) {
        dayMap[d.getDate()] = p;
      }
    }
  }

  const cells: CalendarCell[] = [];
  for (let i = firstDay - 1; i >= 0; i--) {
    cells.push({ d: prevDays - i, muted: true, project: null });
  }
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push({ d: day, muted: false, project: dayMap[day] ?? null });
  }

  // Fill to complete weeks (7 columns), similar to web.
  const rem = 7 - (cells.length % 7);
  if (rem < 7) {
    for (let d2 = 1; d2 <= rem; d2++) {
      cells.push({ d: d2, muted: true, project: null });
    }
  }
  return cells;
}

export default function CompanyProjectAvailabilityScreen({
  navigation,
}: any) {
  const [monthOffset, setMonthOffset] = useState(0);
  const [panelProject, setPanelProject] = useState<Project | null>(null);
  const [panelDate, setPanelDate] = useState<number | null>(null);

  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const now = useMemo(() => new Date(), []);
  const displayDate = useMemo(
    () => new Date(now.getFullYear(), now.getMonth() + monthOffset, 1),
    [monthOffset, now],
  );

  const monthLabel = MONTHS[displayDate.getMonth()];
  const yearLabel = displayDate.getFullYear();

  const calendarCells = useMemo(
    () => buildCompanyCalendar(yearLabel, displayDate.getMonth(), projects),
    [yearLabel, displayDate, projects],
  );

  const fetchProjects = useCallback(async () => {
    setError(null);
    setLoading(true);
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

  const goToPrevMonth = () => setMonthOffset((o) => o - 1);
  const goToNextMonth = () => setMonthOffset((o) => o + 1);

  const onPressCell = (cell: CalendarCell) => {
    if (cell.muted) return;
    setPanelProject(cell.project);
    setPanelDate(cell.d);
  };

  const isTodayCell = (cell: CalendarCell) => {
    const today = new Date();
    const d = cell.d;
    return (
      !cell.muted &&
      d === today.getDate() &&
      displayDate.getMonth() === today.getMonth() &&
      displayDate.getFullYear() === today.getFullYear()
    );
  };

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
          onAction={() => fetchProjects()}
        />
      </SafeAreaView>
    );
  }

  const panelTitle = panelDate
    ? `Day ${panelDate}`
    : 'Project Details';

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} activeOpacity={0.7}>
            <Ionicons name="arrow-back" size={24} color={Colors.text} />
          </TouchableOpacity>
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text style={styles.screenTitle}>Project Availability</Text>
            <Text style={styles.screenSubtitle}>
              View and manage project schedule across months
            </Text>
          </View>
          <View style={{ width: 24 }} />
        </View>

        {/* Calendar card */}
        <Card style={styles.calendarCard} glass={false}>
          {/* Month nav */}
          <View style={styles.monthNav}>
            <TouchableOpacity onPress={goToPrevMonth} style={styles.navBtn} activeOpacity={0.7}>
              <Ionicons name="chevron-back" size={22} color={Colors.textTertiary} />
            </TouchableOpacity>
            <View style={styles.monthLabelWrap}>
              <Text style={styles.monthLabel}>{monthLabel}</Text>
              <Text style={styles.yearLabel}>{yearLabel}</Text>
            </View>
            <TouchableOpacity onPress={goToNextMonth} style={styles.navBtn} activeOpacity={0.7}>
              <Ionicons name="chevron-forward" size={22} color={Colors.textTertiary} />
            </TouchableOpacity>
          </View>

          {/* Weekday headers */}
          <View style={styles.weekdayRow}>
            {DAYS.map((d) => (
              <View key={d} style={styles.weekdayCell}>
                <Text style={styles.weekdayText}>{d}</Text>
              </View>
            ))}
          </View>

          {/* Calendar grid */}
          <View style={styles.calendarGrid}>
            {calendarCells.map((cell, idx) => {
              const projectStatus = cell.project?.status;
              const cfg = projectStatus ? STATUS_CONFIG[projectStatus] : null;
              const todayFlag = isTodayCell(cell);

              return (
                <TouchableOpacity
                  key={`${cell.muted ? 'm' : 'd'}-${cell.d}-${idx}`}
                  style={[
                    styles.dayCell,
                    idx % 7 === 6 && styles.lastColCell,
                    cell.muted && styles.dayCellMuted,
                    cfg?.bg ? { backgroundColor: cfg.bg } : undefined,
                    todayFlag && styles.todayCell,
                  ]}
                  onPress={() => onPressCell(cell)}
                  activeOpacity={0.6}
                >
                  <Text
                    style={[
                      styles.dayNumber,
                      cfg?.text ? { color: cfg.text } : undefined,
                      todayFlag && styles.todayNumber,
                      cell.muted && { color: Colors.textTertiary },
                    ]}
                    numberOfLines={1}
                  >
                    {cell.d}
                  </Text>

                  {cell.project && !cell.muted ? (
                    <Text
                      style={[
                        styles.projectTitle,
                        { color: cfg?.text ?? Colors.textSecondary },
                      ]}
                      numberOfLines={2}
                    >
                      {cell.project.title}
                    </Text>
                  ) : null}

                  {todayFlag && !cell.project ? (
                    <View style={styles.todayDot} />
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Legend */}
          <View style={styles.legendRow}>
            {Object.entries(STATUS_CONFIG).map(([key, cfg]) => (
              <View key={key} style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: cfg.text }]} />
                <Text style={styles.legendLabel}>{cfg.label}</Text>
              </View>
            ))}
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: Colors.textTertiary }]} />
              <Text style={styles.legendLabel}>No Project</Text>
            </View>
          </View>
        </Card>

        {/* Modal panel */}
        <Modal
          visible={panelDate != null}
          animationType="slide"
          presentationStyle="pageSheet"
          onRequestClose={() => {
            setPanelDate(null);
            setPanelProject(null);
          }}
        >
          <SafeAreaView style={styles.modalSafeArea}>
            <View style={styles.modalHeader}>
              <TouchableOpacity
                onPress={() => {
                  setPanelDate(null);
                  setPanelProject(null);
                }}
                activeOpacity={0.7}
              >
                <Ionicons name="close" size={24} color={Colors.text} />
              </TouchableOpacity>
              <Text style={styles.modalTitle}>{panelTitle}</Text>
              <View style={{ width: 24 }} />
            </View>

            <ScrollView contentContainerStyle={styles.modalBody}>
              {panelProject ? (
                <>
                  {(() => {
                    const cfg = STATUS_CONFIG[panelProject.status];
                    return (
                      <View
                        style={[
                          styles.modalProjectCard,
                          { backgroundColor: cfg.bg, borderColor: Colors.border },
                        ]}
                      >
                        <View style={styles.modalStatusRow}>
                          <View style={[styles.modalStatusDot, { backgroundColor: cfg.text }]} />
                          <Text style={[styles.modalStatusText, { color: cfg.text }]}>
                            {cfg.label}
                          </Text>
                        </View>
                        <Text style={styles.modalProjectTitle}>
                          {panelProject.title}
                        </Text>
                        {panelProject.productionHouseName ? (
                          <Text style={styles.modalProjectSub}>
                            {panelProject.productionHouseName}
                          </Text>
                        ) : null}
                        <Text style={styles.modalProjectDates}>
                          {formatShortDate(panelProject.startDate)} -{' '}
                          {formatShortDate(panelProject.endDate)}
                        </Text>
                      </View>
                    );
                  })()}
                </>
              ) : (
                <Card style={styles.modalNoProjectCard} glass={false}>
                  <Text style={styles.modalNoProjectTitle}>No Project</Text>
                  <Text style={styles.modalNoProjectText}>
                    This day has no project scheduled.
                  </Text>
                </Card>
              )}

              <TouchableOpacity
                style={styles.modalCloseBtn}
                activeOpacity={0.7}
                onPress={() => {
                  setPanelDate(null);
                  setPanelProject(null);
                }}
              >
                <Text style={styles.modalCloseBtnText}>Close</Text>
              </TouchableOpacity>
            </ScrollView>
          </SafeAreaView>
        </Modal>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    padding: Spacing.screenPadding,
    paddingBottom: 120,
    gap: Spacing.xl,
  },
  center: { alignItems: 'center', justifyContent: 'center', padding: 40 },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  screenTitle: {
    ...Typography.h2,
    color: Colors.text,
    textAlign: 'center',
  },
  screenSubtitle: {
    ...Typography.body,
    color: Colors.textSecondary,
    marginTop: 6,
    textAlign: 'center',
  },

  calendarCard: {
    padding: Spacing.lg,
    borderColor: Colors.border,
    ...Shadows.md,
  },
  monthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  navBtn: {
    width: 44,
    height: 44,
    borderRadius: Spacing.borderRadiusLg,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthLabelWrap: { flex: 1, alignItems: 'center' },
  monthLabel: { ...Typography.h3, color: Colors.text, textTransform: 'none' },
  yearLabel: { ...Typography.h3, color: Colors.primary, marginLeft: 10, fontWeight: '800' },

  weekdayRow: {
    flexDirection: 'row',
    marginBottom: Spacing.sm,
  },
  weekdayCell: { flex: 1, alignItems: 'center' },
  weekdayText: { ...Typography.captionBold, color: Colors.textTertiary, textTransform: 'uppercase' },

  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 2,
    marginBottom: Spacing.md,
  },
  dayCell: {
    width: '14.285%', // 7 columns
    aspectRatio: 1,
    borderRadius: Spacing.borderRadius,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: 8,
    paddingHorizontal: 4,
    marginBottom: 2,
  },
  lastColCell: {},
  dayCellMuted: { opacity: 0.35 },
  todayCell: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight,
  },
  dayNumber: {
    ...Typography.small,
    fontWeight: '800',
  },
  todayNumber: { color: Colors.primary },
  projectTitle: {
    ...Typography.caption,
    marginTop: 6,
    textAlign: 'center',
    fontWeight: '700',
  },
  todayDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.primary,
    marginTop: 6,
  },

  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
    paddingTop: Spacing.md,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendLabel: { ...Typography.caption, color: Colors.textTertiary, fontWeight: '700' },

  modalSafeArea: { flex: 1, backgroundColor: Colors.background },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.screenPadding,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
    gap: Spacing.md,
  },
  modalTitle: { ...Typography.h3, color: Colors.text, flex: 1, textAlign: 'center' },
  modalBody: { padding: Spacing.screenPadding, gap: Spacing.lg, paddingBottom: 80 },
  modalProjectCard: {
    borderRadius: Spacing.borderRadiusLg,
    borderWidth: 1,
    padding: Spacing.lg,
  },
  modalStatusRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: Spacing.sm },
  modalStatusDot: { width: 8, height: 8, borderRadius: 4 },
  modalStatusText: { ...Typography.captionBold, fontWeight: '800' },
  modalProjectTitle: { ...Typography.h2, color: Colors.text, marginBottom: 6, textAlign: 'left' },
  modalProjectSub: { ...Typography.body, color: Colors.textSecondary, marginBottom: 8 },
  modalProjectDates: { ...Typography.captionBold, color: Colors.textSecondary },

  modalNoProjectCard: { padding: Spacing.lg },
  modalNoProjectTitle: { ...Typography.h3, color: Colors.text, marginBottom: Spacing.sm },
  modalNoProjectText: { ...Typography.body, color: Colors.textSecondary, lineHeight: 20 },

  modalCloseBtn: {
    marginTop: Spacing.sm,
    backgroundColor: Colors.primary,
    borderRadius: Spacing.borderRadiusLg,
    paddingVertical: 14,
    paddingHorizontal: 18,
    alignItems: 'center',
  },
  modalCloseBtnText: { ...Typography.button, color: Colors.surface, fontWeight: '800' },
});

