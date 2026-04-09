import React, { useCallback, useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Colors } from '../../theme/colors';
import { Spacing } from '../../theme/spacing';
import { Shadows } from '../../theme/shadows';
import { formatPaise } from '../../utils/currency';
import { getMyProfile } from '../../api/endpoints/profile';
import { getProjects } from '../../api/endpoints/projects';
import { getOutgoingBookings } from '../../api/endpoints/bookings';
import { api } from '../../api/client';
import type { Project, BookingRequest } from '../../types/models';
import CalendarWidget from '../../components/CalendarWidget';

interface DayChatMessage {
  id: string;
  content: string | null;
  createdAt: string;
  senderLabel: string;
  conversationId: string;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const statusConfig = {
  draft: { bg: '#F3F4F6', border: '#E5E7EB', text: '#6B7280', dot: '#9CA3AF', label: 'Draft' },
  open: { bg: '#DBEAFE', border: '#93C5FD', text: '#1D4ED8', dot: '#3B5BDB', label: 'Open' },
  active: { bg: '#DBEAFE', border: '#93C5FD', text: '#1D4ED8', dot: '#3B5BDB', label: 'Active' },
  in_progress: { bg: '#FEF9E6', border: '#FDE68A', text: '#92400E', dot: '#F4C430', label: 'In Progress' },
  completed: { bg: '#D1FAE5', border: '#6EE7B7', text: '#065F46', dot: '#22C55E', label: 'Completed' },
  cancelled: { bg: '#FEE2E2', border: '#FCA5A5', text: '#B91C1C', dot: '#EF4444', label: 'Cancelled' },
} as const;

export default function CompanyDashboard() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const [refreshing, setRefreshing] = useState(false);
  const [companyName, setCompanyName] = useState('Company');
  const [projects, setProjects] = useState<Project[]>([]);
  const [bookings, setBookings] = useState<BookingRequest[]>([]);
  const [loading, setLoading] = useState(true);

  // Date panel state
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [panelDate, setPanelDate] = useState<{ day: number; month: string; year: number; dateIso: string } | null>(null);
  const [dayChatsForProject, setDayChatsForProject] = useState<string | null>(null);
  const [dayChatsLoading, setDayChatsLoading] = useState(false);
  const [dayChatsItems, setDayChatsItems] = useState<DayChatMessage[]>([]);
  const [dayChatsError, setDayChatsError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const profile: any = await getMyProfile();
      if (profile?.companyProfile?.companyName) {
        setCompanyName(profile.companyProfile.companyName);
      } else if (profile?.email) {
        setCompanyName(profile.email.split('@')[0]);
      }
    } catch {
      // Profile fetch failed — use defaults
    }

    try {
      const data = await getProjects();
      setProjects(data);
    } catch {
      // Projects fetch failed
    }

    try {
      const data = await getOutgoingBookings();
      setBookings(data);
    } catch {
      // Bookings fetch failed
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  }, [fetchData]);

  const activeProjects = projects.filter((p) => p.status === 'active' || p.status === 'open');
  const pendingBookings = bookings.filter((b) => b.status === 'pending');
  const totalSpent = bookings
    .filter((b) => b.status === 'accepted' || b.status === 'locked' || b.status === 'completed')
    .reduce((sum, b) => sum + (b.rateOffered ?? 0), 0);

  const stats = [
    { label: 'Active Projects', value: String(activeProjects.length), icon: 'folder' as const, color: Colors.primary },
    { label: 'Pending Bookings', value: String(pendingBookings.length), icon: 'time' as const, color: Colors.warning },
    { label: 'Total Projects', value: String(projects.length), icon: 'people' as const, color: Colors.info },
    { label: 'Total Spent', value: formatPaise(totalSpent), icon: 'wallet' as const, color: Colors.success },
  ];

  const ongoingProjects = projects.filter(p => p.status !== 'completed' && p.status !== 'cancelled').slice(0, 4);

  const quickActions = [
    { label: 'New Project', icon: 'add-circle-outline' as keyof typeof Ionicons.glyphMap, onPress: () => navigation.navigate('Projects', { screen: 'CreateProject' }), primary: true },
    { label: 'Find Crew', icon: 'search-outline' as keyof typeof Ionicons.glyphMap, onPress: () => navigation.navigate('Search'), primary: false },
    { label: 'Find Vendors', icon: 'truck-outline' as keyof typeof Ionicons.glyphMap, onPress: () => navigation.navigate('Search', { type: 'vendors' }), primary: false },
  ];

  const additionalActions = [
    { label: 'My Bookings', icon: 'calendar-outline' as keyof typeof Ionicons.glyphMap, onPress: () => navigation.navigate('BookingsList') },
    { label: 'Invoices', icon: 'document-text-outline' as keyof typeof Ionicons.glyphMap, onPress: () => navigation.navigate('InvoicesList') },
    { label: 'Cancel Requests', icon: 'close-circle-outline' as keyof typeof Ionicons.glyphMap, onPress: () => navigation.navigate('CancelRequests') },
    { label: 'Team', icon: 'people-outline' as keyof typeof Ionicons.glyphMap, onPress: () => navigation.navigate('Team') },
  ];

  const getProjectStatusColor = (status: string) => {
    switch (status) {
      case 'active': return Colors.success;
      case 'planning': case 'open': return Colors.info;
      case 'completed': return Colors.textTertiary;
      case 'draft': return Colors.textSecondary;
      default: return Colors.textSecondary;
    }
  };

  const getProjectStatusBg = (status: string) => {
    switch (status) {
      case 'active': return Colors.successLight;
      case 'planning': case 'open': return Colors.infoLight;
      case 'completed': return Colors.borderLight;
      case 'draft': return Colors.borderLight;
      default: return Colors.borderLight;
    }
  };

  // Fetch chat messages for a specific project and date
  const fetchProjectDayChats = useCallback(async (projectId: string, dateIso: string) => {
    type ConvRow = { id: string; project?: { id: string } | null };
    type MsgRow = {
      id: string;
      content: string | null;
      createdAt: string;
      sender?: { displayName?: string };
    };

    try {
      const convRes = await api.get<{ items: ConvRow[] }>('/conversations?page=1&limit=100');
      const convs = (convRes.items ?? []).filter((c) => c.project?.id === projectId);
      const out: DayChatMessage[] = [];

      for (const c of convs) {
        let cursor: string | undefined;
        for (let page = 0; page < 20; page++) {
          const q = cursor ? `?limit=100&cursor=${encodeURIComponent(cursor)}` : '?limit=100';
          const msgRes = await api.get<{ items: MsgRow[]; nextCursor: string | null }>(`/conversations/${c.id}/messages${q}`);
          const batch = msgRes.items ?? [];

          for (const m of batch) {
            const msgDate = new Date(m.createdAt);
            const msgDateKey = `${msgDate.getFullYear()}-${String(msgDate.getMonth() + 1).padStart(2, '0')}-${String(msgDate.getDate()).padStart(2, '0')}`;
            if (msgDateKey === dateIso) {
              out.push({
                id: m.id,
                content: m.content,
                createdAt: m.createdAt,
                senderLabel: m.sender?.displayName ?? '—',
                conversationId: c.id,
              });
            }
          }

          cursor = msgRes.nextCursor ?? undefined;
          if (!cursor || batch.length === 0) break;
        }
      }

      out.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
      return out;
    } catch (err: any) {
      throw new Error(err?.payload?.message ?? 'Could not load chats');
    }
  }, []);

  const toggleDayChats = useCallback(
    (projectId: string, dateIso: string) => {
      if (dayChatsForProject === projectId) {
        setDayChatsForProject(null);
        setDayChatsItems([]);
        setDayChatsError(null);
        return;
      }
      setDayChatsForProject(projectId);
      setDayChatsLoading(true);
      setDayChatsError(null);
      setDayChatsItems([]);

      fetchProjectDayChats(projectId, dateIso)
        .then(setDayChatsItems)
        .catch((err) => {
          setDayChatsError(err.message ?? 'Could not load chats');
          setDayChatsItems([]);
        })
        .finally(() => setDayChatsLoading(false));
    },
    [dayChatsForProject, fetchProjectDayChats],
  );

  const handleDatePress = useCallback((dateStr: string) => {
    const date = new Date(dateStr);
    const day = date.getDate();
    const month = MONTHS[date.getMonth()];
    const year = date.getFullYear();

    setSelectedDate(dateStr);
    setPanelDate({ day, month, year, dateIso: dateStr });
    setDayChatsForProject(null);
    setDayChatsItems([]);
    setDayChatsError(null);
  }, []);

  const closePanel = () => {
    setSelectedDate(null);
    setPanelDate(null);
    setDayChatsForProject(null);
    setDayChatsItems([]);
    setDayChatsError(null);
  };

  const fmtChatTime = (iso: string) =>
    new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

  const projectsForSelectedDate = useMemo(() => {
    if (!panelDate?.dateIso) return [];
    return projects.filter((p) => {
      if (!p.startDate || !p.endDate) return false;
      const start = new Date(p.startDate);
      const end = new Date(p.endDate);
      const selected = new Date(panelDate.dateIso);
      return selected >= start && selected <= end;
    });
  }, [projects, panelDate]);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <ScrollView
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

        {/* Quick Action Cards - 3 cards at top (matching web) */}
        <View style={styles.quickActionCards}>
          {quickActions.map((action, index) => (
            <TouchableOpacity
              key={index}
              style={[styles.quickActionCard, action.primary && styles.quickActionCardPrimary]}
              onPress={action.onPress}
              activeOpacity={0.7}
            >
              <View style={[styles.quickActionIcon, action.primary ? styles.quickActionIconPrimary : styles.quickActionIconSecondary]}>
                <Ionicons name={action.icon} size={24} color={action.primary ? Colors.surface : Colors.primary} />
              </View>
              <View style={styles.quickActionInfo}>
                <Text style={[styles.quickActionTitle, action.primary && styles.quickActionTitlePrimary]}>
                  {action.label}
                </Text>
                <Text style={[styles.quickActionDesc, action.primary && styles.quickActionDescPrimary]}>
                  {action.label === 'New Project' ? 'Start a production' : action.label === 'Find Crew' ? 'Hire freelancers' : 'Equipment & services'}
                </Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>

        {/* Calendar Widget */}
        <View style={styles.calendarSection}>
          <Text style={styles.sectionTitle}>Project Calendar</Text>
          <CalendarWidget
            onPressViewSchedule={() => navigation.navigate('CompanyAvailability')}
            onDatePress={handleDatePress}
          />
        </View>

        {/* Stats Grid (2x2) */}
        <View style={styles.statsGrid}>
          {loading ? (
            <>
              {[1, 2, 3, 4].map(i => (
                <View key={i} style={styles.statCardLoading}>
                  <ActivityIndicator size="small" color={Colors.primary} />
                </View>
              ))}
            </>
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

        {/* Ongoing Projects */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Ongoing Projects</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Projects', { screen: 'ProjectsList' })}>
              <Text style={styles.seeAll}>See All</Text>
            </TouchableOpacity>
          </View>
          {loading ? (
            <View style={styles.loadingCard}>
              <ActivityIndicator size="small" color={Colors.primary} />
            </View>
          ) : ongoingProjects.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>No ongoing projects. Create your first project!</Text>
            </View>
          ) : (
            ongoingProjects.map((project) => (
              <TouchableOpacity
                key={project.id}
                style={styles.projectCard}
                onPress={() => navigation.navigate('Projects', { screen: 'ProjectDetail', params: { projectId: project.id, project } })}
                activeOpacity={0.7}
              >
                <View style={styles.projectTop}>
                  <Text style={styles.projectTitle}>{project.title}</Text>
                  <View style={[styles.statusBadge, { backgroundColor: getProjectStatusBg(project.status) }]}>
                    <Text style={[styles.statusText, { color: getProjectStatusColor(project.status) }]}>
                      {project.status.charAt(0).toUpperCase() + project.status.slice(1)}
                    </Text>
                  </View>
                </View>
                <View style={styles.projectMeta}>
                  {project.roles && project.roles.length > 0 && (
                    <View style={styles.metaItem}>
                      <Ionicons name="people-outline" size={14} color={Colors.textTertiary} />
                      <Text style={styles.metaText}>{project.roles.length} role{project.roles.length > 1 ? 's' : ''}</Text>
                    </View>
                  )}
                  <View style={styles.metaItem}>
                    <Ionicons name="calendar-outline" size={14} color={Colors.textTertiary} />
                    <Text style={styles.metaText}>
                      {new Date(project.startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            ))
          )}
        </View>

        {/* Additional Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.actionsRow}>
            {additionalActions.map((action, index) => (
              <TouchableOpacity key={index} style={styles.actionButton} onPress={action.onPress}>
                <Ionicons name={action.icon} size={20} color={Colors.primary} />
                <Text style={styles.actionLabel}>{action.label}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        <View style={{ height: 90 }} />
      </ScrollView>

      {/* FAB for New Project */}
      <TouchableOpacity
        style={[styles.fab, { bottom: insets.bottom + 80 }]}
        activeOpacity={0.8}
        onPress={() => navigation.navigate('Projects', { screen: 'CreateProject' })}
      >
        <Ionicons name="add" size={28} color={Colors.surface} />
      </TouchableOpacity>

      {/* Date Detail Modal (matching web side panel) */}
      <Modal
        visible={!!panelDate}
        animationType="slide"
        transparent
        onRequestClose={closePanel}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalDateLabel}>Selected Day</Text>
                <Text style={styles.modalDateTitle}>
                  {panelDate ? `${panelDate.month} ${panelDate.day}, ${panelDate.year}` : ''}
                </Text>
              </View>
              <TouchableOpacity onPress={closePanel} style={styles.closeButton}>
                <Ionicons name="close" size={24} color={Colors.text} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalScroll} showsVerticalScrollIndicator={false}>
              {/* Projects List */}
              <View style={styles.modalSection}>
                <Text style={styles.modalSectionTitle}>Projects on this day</Text>
                {projectsForSelectedDate.length === 0 ? (
                  <View style={styles.emptyModalCard}>
                    <Ionicons name="calendar-outline" size={32} color={Colors.textTertiary} />
                    <Text style={styles.emptyModalText}>No projects scheduled</Text>
                  </View>
                ) : (
                  projectsForSelectedDate.map((project) => {
                    const cfg = statusConfig[project.status as keyof typeof statusConfig] ?? statusConfig.draft;
                    const isChatOpen = dayChatsForProject === project.id;

                    return (
                      <View key={project.id} style={styles.modalProjectCard}>
                        <View style={styles.modalProjectHeader}>
                          <View style={styles.modalProjectInfo}>
                            <Text style={styles.modalProjectTitle}>{project.title}</Text>
                            <View style={[styles.modalStatusBadge, { backgroundColor: cfg.bg }]}>
                              <Text style={[styles.modalStatusText, { color: cfg.text }]}>
                                {cfg.label}
                              </Text>
                            </View>
                          </View>
                        </View>

                        {/* Toggle Chat Button */}
                        <TouchableOpacity
                          style={[styles.chatToggleButton, isChatOpen && styles.chatToggleButtonActive]}
                          onPress={() => toggleDayChats(project.id, panelDate!.dateIso)}
                        >
                          <Ionicons
                            name={isChatOpen ? 'chatbubbles' : 'chatbubbles-outline'}
                            size={18}
                            color={isChatOpen ? Colors.surface : Colors.primary}
                          />
                          <Text style={[styles.chatToggleText, isChatOpen && styles.chatToggleTextActive]}>
                            {isChatOpen ? 'Hide Chat' : 'Show Chat'}
                          </Text>
                        </TouchableOpacity>

                        {/* Chat Messages */}
                        {isChatOpen && (
                          <View style={styles.chatSection}>
                            {dayChatsLoading && (
                              <View style={styles.chatLoading}>
                                <ActivityIndicator size="small" color={Colors.primary} />
                                <Text style={styles.chatLoadingText}>Loading messages...</Text>
                              </View>
                            )}

                            {dayChatsError && (
                              <View style={styles.chatError}>
                                <Ionicons name="alert-circle" size={16} color={Colors.error} />
                                <Text style={styles.chatErrorText}>{dayChatsError}</Text>
                              </View>
                            )}

                            {!dayChatsLoading && !dayChatsError && dayChatsItems.length === 0 && (
                              <View style={styles.chatEmpty}>
                                <Ionicons name="chatbox-ellipses-outline" size={24} color={Colors.textTertiary} />
                                <Text style={styles.chatEmptyText}>No messages on this day</Text>
                              </View>
                            )}

                            {!dayChatsLoading && dayChatsItems.length > 0 && (
                              <View style={styles.chatMessages}>
                                {dayChatsItems.map((msg) => (
                                  <View key={msg.id} style={styles.chatMessage}>
                                    <View style={styles.chatMessageHeader}>
                                      <Text style={styles.chatSenderName}>{msg.senderLabel}</Text>
                                      <Text style={styles.chatTime}>{fmtChatTime(msg.createdAt)}</Text>
                                    </View>
                                    {msg.content && (
                                      <Text style={styles.chatContent}>{msg.content}</Text>
                                    )}
                                  </View>
                                ))}
                              </View>
                            )}
                          </View>
                        )}
                      </View>
                    );
                  })
                )}
              </View>
            </ScrollView>

            {/* Modal Footer */}
            <View style={styles.modalFooter}>
              {/* Invoices Issued on This Date Button */}
              <TouchableOpacity
                style={styles.invoiceButton}
                onPress={() => {
                  if (panelDate?.dateIso) {
                    navigation.navigate('InvoicesList', { issuedOn: panelDate.dateIso });
                  }
                }}
              >
                <Ionicons name="document-text-outline" size={20} color={Colors.primary} />
                <Text style={styles.invoiceButtonText}>Invoices issued on this date</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.modalCloseButton} onPress={closePanel}>
                <Text style={styles.modalCloseButtonText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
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
  quickActionCards: {
    marginBottom: Spacing.xl,
  },
  quickActionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.lg,
    marginBottom: Spacing.sm,
    ...Shadows.sm,
  },
  quickActionCardPrimary: {
    backgroundColor: Colors.primary,
  },
  quickActionIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  quickActionIconPrimary: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  quickActionIconSecondary: {
    backgroundColor: Colors.primaryLight,
  },
  quickActionInfo: {
    flex: 1,
  },
  quickActionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
  },
  quickActionTitlePrimary: {
    color: Colors.surface,
  },
  quickActionDesc: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  quickActionDescPrimary: {
    color: 'rgba(255, 255, 255, 0.8)',
  },
  calendarSection: {
    marginBottom: Spacing.xl,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: Spacing.sm,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  statCard: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: Colors.surface,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.lg,
    ...Shadows.sm,
  },
  statCardLoading: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: Colors.surface,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.lg,
    ...Shadows.sm,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 80,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '600',
    color: Colors.text,
    marginTop: Spacing.sm,
  },
  statLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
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
  },
  projectCard: {
    backgroundColor: Colors.surface,
    borderRadius: Spacing.borderRadius,
    padding: Spacing.lg,
    marginBottom: Spacing.sm,
    ...Shadows.sm,
  },
  projectTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  projectTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.text,
    flex: 1,
    marginRight: Spacing.sm,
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
  projectMeta: {
    flexDirection: 'row',
    gap: Spacing.lg,
    marginTop: Spacing.sm,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 12,
    color: Colors.textTertiary,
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
  fab: {
    position: 'absolute',
    right: Spacing.xl,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    ...Shadows.lg,
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '85%',
    ...Shadows.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  modalDateLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  modalDateTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.text,
    marginTop: 2,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.surfaceMuted,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalScroll: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.lg,
  },
  modalSection: {
    marginBottom: Spacing.md,
  },
  modalSectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: Spacing.md,
  },
  emptyModalCard: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.xl,
    alignItems: 'center',
  },
  emptyModalText: {
    fontSize: 14,
    color: Colors.textSecondary,
    marginTop: Spacing.md,
  },
  modalProjectCard: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
  },
  modalProjectHeader: {
    marginBottom: Spacing.md,
  },
  modalProjectInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalProjectTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.text,
    flex: 1,
    marginRight: Spacing.sm,
  },
  modalStatusBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: 6,
  },
  modalStatusText: {
    fontSize: 11,
    fontWeight: '600',
  },
  chatToggleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.primaryLight,
    borderRadius: Spacing.borderRadius,
    marginBottom: Spacing.md,
  },
  chatToggleButtonActive: {
    backgroundColor: Colors.primary,
  },
  chatToggleText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.primary,
  },
  chatToggleTextActive: {
    color: Colors.surface,
  },
  chatSection: {
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
    paddingTop: Spacing.md,
  },
  chatLoading: {
    alignItems: 'center',
    paddingVertical: Spacing.lg,
  },
  chatLoadingText: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: Spacing.sm,
  },
  chatError: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.sm,
  },
  chatErrorText: {
    fontSize: 13,
    color: Colors.error,
  },
  chatEmpty: {
    alignItems: 'center',
    paddingVertical: Spacing.lg,
  },
  chatEmptyText: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: Spacing.sm,
  },
  chatMessages: {
    gap: Spacing.sm,
  },
  chatMessage: {
    backgroundColor: Colors.surface,
    borderRadius: Spacing.borderRadius,
    padding: Spacing.md,
  },
  chatMessageHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  chatSenderName: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.text,
  },
  chatTime: {
    fontSize: 11,
    color: Colors.textTertiary,
  },
  chatContent: {
    fontSize: 13,
    color: Colors.text,
    lineHeight: 18,
  },
  modalFooter: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.lg,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
    gap: Spacing.sm,
  },
  invoiceButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    backgroundColor: Colors.primaryLight,
    borderRadius: Spacing.borderRadius,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  invoiceButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.primary,
  },
  modalCloseButton: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Spacing.borderRadius,
    paddingVertical: Spacing.md,
    alignItems: 'center',
  },
  modalCloseButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
  },
});
