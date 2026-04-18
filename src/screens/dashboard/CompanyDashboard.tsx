import React, { useCallback, useState, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  Animated,
  Dimensions,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Colors } from '../../theme/colors';
import { Typography } from '../../theme/typography';
import { Spacing } from '../../theme/spacing';
import { Shadows } from '../../theme/shadows';
import { formatPaise } from '../../utils/currency';
import { getMyProfile } from '../../api/endpoints/profile';
import { getProjects } from '../../api/endpoints/projects';
import { getOutgoingBookings } from '../../api/endpoints/bookings';
import { api } from '../../api/client';
import { getProjectDayMessages, getConversationWithUserForProject } from '../../api/endpoints/chat';
import type { Project, BookingRequest } from '../../types/models';
import CalendarWidget from '../../components/CalendarWidget';
import { useAuthStore } from '../../stores/authStore';
import { navigateToChatList, navigateToChatThread } from '../../navigation/chatNavigation';
import { TAB_BAR_HEIGHT } from '../../navigation/tabConfig';

// ─── Types ──────────────────────────────────────────────────────────────────

interface DayChatMessage {
  id: string;
  content: string | null;
  createdAt: string;
  senderId: string;
  senderLabel: string;
  conversationId: string;
  otherParticipantId?: string;
  otherParticipantName?: string;
}

interface ChatParticipant {
  id: string;
  name: string;
  role?: string;
  companyName?: string;
  messageCount: number;
  lastAt: string;
  lastContent: string | null;
  sampleMessage: DayChatMessage;
  otherParticipantName?: string;
}

interface PersonChatMessage {
  id: string;
  senderId: string;
  senderLabel: string;
  content: string | null;
  createdAt: string;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const statusConfig = {
  draft: { bg: '#F3F4F6', border: '#E5E7EB', text: '#6B7280', dot: '#9CA3AF', label: 'Draft' },
  open: { bg: '#DCFCE7', border: '#86EFAC', text: '#15803D', dot: '#16A34A', label: 'Open' },
  active: { bg: '#FEF9E6', border: '#FDE68A', text: '#92400E', dot: '#F59E0B', label: 'Ongoing' },
  in_progress: { bg: '#FEF9E6', border: '#FDE68A', text: '#92400E', dot: '#F59E0B', label: 'Ongoing' },
  completed: { bg: Colors.primaryLight, border: '#8DB2FA', text: Colors.primaryDarker, dot: Colors.primary, label: 'Completed' },
  cancelled: { bg: '#FEE2E2', border: '#FCA5A5', text: '#B91C1C', dot: '#EF4444', label: 'Cancelled' },
} as const;

export default function CompanyDashboard() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const authUser = useAuthStore((s) => s.user);
  const isSubUser = !!authUser?.mainUserId;
  const [refreshing, setRefreshing] = useState(false);
  const [companyName, setCompanyName] = useState('Company');
  const [projects, setProjects] = useState<Project[]>([]);
  const [bookings, setBookings] = useState<BookingRequest[]>([]);
  const [loading, setLoading] = useState(true);

  // Date panel state
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [panelDate, setPanelDate] = useState<{ day: number; month: string; year: number; dateIso: string } | null>(null);

  // Chat state — grouped by project
  const [allProjectChats, setAllProjectChats] = useState<Record<string, DayChatMessage[]>>({});
  const [chatsLoading, setChatsLoading] = useState(false);
  const [chatsError, setChatsError] = useState<string | null>(null);
  const [expandedChatProject, setExpandedChatProject] = useState<string | null>(null);
  const [expandedChatPerson, setExpandedChatPerson] = useState<string | null>(null);
  const [personChatMessages, setPersonChatMessages] = useState<PersonChatMessage[]>([]);
  const [personChatLoading, setPersonChatLoading] = useState(false);
  const [personChatError, setPersonChatError] = useState<string | null>(null);
  
  // Lazy loading state for projects
  const [loadedProjectIds, setLoadedProjectIds] = useState<Set<string>>(new Set());
  const [loadingProjectIds, setLoadingProjectIds] = useState<Set<string>>(new Set());
  const [hasMoreProjects, setHasMoreProjects] = useState(false);
  const [visibleProjectCount, setVisibleProjectCount] = useState(5); // Load 5 projects at a time
  const BATCH_SIZE = 5;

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

  const activeProjects = projects.filter((p) => p.status === 'active' || p.status === 'open').length;
  const crewHired = bookings.length;

  const stats = [
    { label: 'Active Projects', value: String(activeProjects), icon: 'folder' as const, color: Colors.warning, bg: Colors.warningLight, iconColor: Colors.warning },
    { label: 'Crew Hired', value: String(crewHired), icon: 'people' as const, color: Colors.success, bg: Colors.successLight, iconColor: Colors.success },
  ];

  const ongoingProjects = projects.filter(p => p.status !== 'completed' && p.status !== 'cancelled').slice(0, 4);

  const quickActions = [
    ...(!isSubUser ? [{ label: 'New Project', icon: 'add-circle-outline' as keyof typeof Ionicons.glyphMap, onPress: () => navigation.navigate('Projects', { screen: 'CreateProject' }), primary: true }] : []),
    { label: 'Find Crew', icon: 'people-outline' as keyof typeof Ionicons.glyphMap, onPress: () => navigation.navigate('Search'), primary: false },
    { label: 'Find Vendors', icon: 'storefront-outline' as keyof typeof Ionicons.glyphMap, onPress: () => navigation.navigate('Search', { type: 'vendors' }), primary: false },
  ];

  const getProjectStatusColor = (status: string) => {
    switch (status) {
      case 'active': case 'in_progress': return Colors.warning;
      case 'planning': case 'open': return Colors.info;
      case 'completed': return Colors.success;
      case 'draft': return Colors.textSecondary;
      default: return Colors.textSecondary;
    }
  };

  const getProjectStatusBg = (status: string) => {
    switch (status) {
      case 'active': case 'in_progress': return Colors.warningLight;
      case 'planning': case 'open': return Colors.infoLight;
      case 'completed': return Colors.successLight;
      case 'draft': return Colors.borderLight;
      default: return Colors.borderLight;
    }
  };

  // Load conversation for a specific participant (filtered to selected date)
  const loadPersonChat = useCallback(async (participantId: string, projectId: string, _conversationId: string) => {
    setPersonChatLoading(true);
    setPersonChatError(null);
    setPersonChatMessages([]);

    try {
      const res = await getConversationWithUserForProject(participantId, projectId, 200);
      // Filter messages to only show those from the selected date
      const selectedDateIso = panelDate?.dateIso;
      const filteredAndSorted: PersonChatMessage[] = (res.messages ?? [])
        .filter((m) => {
          // If no date selected, show all messages (fallback)
          if (!selectedDateIso) return true;
          // Compare date portions only (YYYY-MM-DD)
          const msgDate = new Date(m.createdAt);
          const selectedDate = new Date(selectedDateIso);
          return msgDate.getFullYear() === selectedDate.getFullYear() &&
                 msgDate.getMonth() === selectedDate.getMonth() &&
                 msgDate.getDate() === selectedDate.getDate();
        })
        .slice()
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
        .map((m) => ({
          id: m.id,
          senderId: m.senderId,
          senderLabel: ((m as any).sender?.displayName ?? (m as any).senderLabel ?? '—') as string,
          content: m.content ?? null,
          createdAt: m.createdAt,
        }));
      setPersonChatMessages(filteredAndSorted);
    } catch (err: any) {
      setPersonChatError(err?.message ?? 'Could not load conversation.');
    } finally {
      setPersonChatLoading(false);
    }
  }, [panelDate?.dateIso]);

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

  // Fetch chat messages for projects on the selected date - LAZY LOADING
  const fetchProjectChatsBatch = useCallback(async (projectIds: string[], dateIso: string) => {
    const results: Record<string, DayChatMessage[]> = {};
    
    await Promise.all(
      projectIds.map(async (projectId) => {
        try {
          const res = await getProjectDayMessages(projectId, dateIso);
          const items: DayChatMessage[] = (res.items ?? []).map((m) => ({
            id: m.id,
            content: m.content,
            createdAt: m.createdAt,
            senderId: m.senderId,
            senderLabel: m.senderLabel ?? '—',
            conversationId: m.conversationId,
            otherParticipantId: m.otherParticipantId,
            otherParticipantName: m.otherParticipantName,
          }));
          if (items.length > 0) {
            results[projectId] = items;
          }
        } catch {
          // Skip projects that fail to load
        }
      }),
    );
    
    return results;
  }, []);

  const fetchAllProjectDayChats = useCallback(async (dateIso: string) => {
    if (!projects.length) return;
    
    setChatsLoading(true);
    setChatsError(null);
    setAllProjectChats({});
    setExpandedChatProject(null);
    setExpandedChatPerson(null);
    setPersonChatMessages([]);
    setLoadedProjectIds(new Set());
    setLoadingProjectIds(new Set());
    
    try {
      // Load first batch of projects
      const firstBatch = projects.slice(0, BATCH_SIZE);
      const firstBatchIds = firstBatch.map(p => p.id);
      
      setLoadingProjectIds(new Set(firstBatchIds));
      const firstResults = await fetchProjectChatsBatch(firstBatchIds, dateIso);
      
      setAllProjectChats(firstResults);
      setLoadedProjectIds(new Set(firstBatchIds));
      setLoadingProjectIds(new Set());
      
      // Check if there are more projects to load
      setHasMoreProjects(projects.length > BATCH_SIZE);
      setVisibleProjectCount(BATCH_SIZE);
      
      // Load remaining batches in background if needed
      if (projects.length > BATCH_SIZE) {
        const remainingProjects = projects.slice(BATCH_SIZE);
        const remainingIds = remainingProjects.map(p => p.id);
        
        // Load next batch after a short delay
        setTimeout(async () => {
          setLoadingProjectIds(new Set(remainingIds.slice(0, BATCH_SIZE)));
          const nextResults = await fetchProjectChatsBatch(remainingIds.slice(0, BATCH_SIZE), dateIso);
          
          setAllProjectChats(prev => ({ ...prev, ...nextResults }));
          setLoadedProjectIds(prev => new Set([...Array.from(prev), ...remainingIds.slice(0, BATCH_SIZE)]));
          setLoadingProjectIds(new Set());
          setVisibleProjectCount(Math.min(remainingIds.length + BATCH_SIZE, projects.length));
        }, 500);
      }
    } catch (err: any) {
      setChatsError(err?.message ?? 'Could not load project chats for this date.');
    } finally {
      setChatsLoading(false);
    }
  }, [projects, fetchProjectChatsBatch]);

  // Load more projects on demand
  const loadMoreProjects = useCallback(async () => {
    if (!projects.length || !panelDate?.dateIso) return;
    
    const startIdx = visibleProjectCount;
    const endIdx = Math.min(startIdx + BATCH_SIZE, projects.length);
    const nextBatch = projects.slice(startIdx, endIdx);
    const nextBatchIds = nextBatch.map(p => p.id);
    
    setLoadingProjectIds(new Set(nextBatchIds));
    
    try {
      const results = await fetchProjectChatsBatch(nextBatchIds, panelDate.dateIso);
      
      setAllProjectChats(prev => ({ ...prev, ...results }));
      setLoadedProjectIds(prev => new Set([...Array.from(prev), ...nextBatchIds]));
      setVisibleProjectCount(endIdx);
      setHasMoreProjects(endIdx < projects.length);
    } catch (err: any) {
      setChatsError(err?.message ?? 'Could not load more project chats.');
    } finally {
      setLoadingProjectIds(new Set());
    }
  }, [projects, panelDate?.dateIso, visibleProjectCount, fetchProjectChatsBatch]);

  const handleDatePress = useCallback((dateStr: string) => {
    const date = new Date(dateStr);
    const day = date.getDate();
    const month = MONTHS[date.getMonth()];
    const year = date.getFullYear();

    setSelectedDate(dateStr);
    setPanelDate({ day, month, year, dateIso: dateStr });
    setAllProjectChats({});
    setChatsError(null);
    setExpandedChatProject(null);
    setExpandedChatPerson(null);
    setPersonChatMessages([]);
    setPersonChatError(null);
    setPersonChatLoading(false);
  }, []);

  const closePanel = () => {
    setSelectedDate(null);
    setPanelDate(null);
    setAllProjectChats({});
    setChatsError(null);
    setExpandedChatProject(null);
    setExpandedChatPerson(null);
    setPersonChatMessages([]);
    setPersonChatError(null);
    setPersonChatLoading(false);
  };

  const fmtChatTime = (iso: string) =>
    new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

  // Build participants from project chat messages - matching web UI logic
  const buildParticipants = useCallback((messages: DayChatMessage[]): ChatParticipant[] => {
    const participantMap = new Map<string, ChatParticipant>();
    for (const m of messages) {
      const pid = m.otherParticipantId;
      if (!pid) continue;
      
      // Get participant name - prefer otherParticipantName from backend (most reliable)
      const participantName = m.otherParticipantName ??
                             (m.senderId === pid ? m.senderLabel : null) ??
                             '—';
      
      const existing = participantMap.get(pid);
      if (!existing) {
        participantMap.set(pid, {
          id: pid,
          name: participantName,
          messageCount: 1,
          lastAt: m.createdAt,
          lastContent: m.content,
          sampleMessage: m,
          otherParticipantName: m.otherParticipantName,
        });
      } else {
        existing.messageCount += 1;
        // Update name if we found a better one (from otherParticipantName)
        if (m.otherParticipantName && existing.name === '—') {
          existing.name = m.otherParticipantName;
          existing.otherParticipantName = m.otherParticipantName;
        }
        if (new Date(m.createdAt).getTime() > new Date(existing.lastAt).getTime()) {
          existing.lastAt = m.createdAt;
          existing.lastContent = m.content;
          existing.sampleMessage = m;
        }
      }
    }
    return Array.from(participantMap.values()).sort(
      (a, b) => new Date(b.lastAt).getTime() - new Date(a.lastAt).getTime(),
    );
  }, []);

  // Fetch chats when panel opens
  useEffect(() => {
    if (!panelDate?.dateIso) return;
    void fetchAllProjectDayChats(panelDate.dateIso);
  }, [panelDate?.dateIso, fetchAllProjectDayChats]);

  // Load person chat when expanded
  useEffect(() => {
    if (!expandedChatPerson || !expandedChatProject) {
      setPersonChatMessages([]);
      setPersonChatError(null);
      setPersonChatLoading(false);
      return;
    }
    const msgs = allProjectChats[expandedChatProject] ?? [];
    const sample = msgs.find((m) => m.otherParticipantId === expandedChatPerson);
    if (!sample) return;
    void loadPersonChat(expandedChatPerson, expandedChatProject, sample.conversationId);
  }, [expandedChatPerson, expandedChatProject, allProjectChats, loadPersonChat]);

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
          <View style={styles.headerContent}>
            <View style={styles.headerIconCircle}>
              <Text style={styles.headerIconText}>{companyName.charAt(0).toUpperCase()}</Text>
            </View>
            <View style={styles.headerText}>
              <Text style={styles.greeting}>Welcome back,</Text>
              <Text style={styles.displayName}>{companyName}</Text>
            </View>
          </View>
          <TouchableOpacity style={styles.bellContainer} onPress={() => navigation.navigate('Notifications')}>
            <View style={styles.bellIconContainer}>
              <Ionicons name="notifications-outline" size={22} color={Colors.primary} />
            </View>
            <View style={styles.bellBadge} />
          </TouchableOpacity>
        </View>

        {/* Quick Action Cards - 3 cards at top (matching web) */}
        <View style={styles.quickActionCards}>
          {quickActions.map((action, index) => (
            <TouchableOpacity
              key={index}
              style={[
                styles.quickActionCard,
                quickActions.length === 3 ? styles.quickActionCardThreeUp : styles.quickActionCardTwoUp,
                action.primary && styles.quickActionCardPrimary,
              ]}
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
              </View>
            </TouchableOpacity>
          ))}
        </View>

        {/* Calendar Widget */}
        <View style={styles.calendarSection}>
          <Text style={styles.sectionTitle}>Schedule</Text>
          <CalendarWidget
            onPressViewSchedule={() => navigation.navigate('CompanyAvailability')}
            onDatePress={handleDatePress}
          />
        </View>

        {/* Stats — 2 cards matching web */}
        <View style={styles.statsGrid}>
          {loading ? (
            <>
              {[1, 2].map(i => (
                <View key={i} style={styles.statCardLoading}>
                  <ActivityIndicator size="small" color={Colors.primary} />
                </View>
              ))}
            </>
          ) : (
            stats.map((stat, index) => (
              <View key={index} style={styles.statCard}>
                <View style={[styles.statIconContainer, { backgroundColor: stat.bg }]}>
                  <Ionicons name={stat.icon} size={24} color={stat.iconColor} />
                </View>
                <View style={styles.statContent}>
                  <Text style={styles.statValue}>{stat.value}</Text>
                  <Text style={styles.statLabel}>{stat.label}</Text>
                </View>
              </View>
            ))
          )}
        </View>

        {/* Quick Links — Invoices, Chats, Notifications (aligned with web company nav) */}
        <View style={styles.quickLinksGrid}>
          {[
            { label: 'Invoices', icon: 'document-text' as const, desc: 'View and manage invoices', screen: 'InvoicesList' as const },
            { label: 'Chats', icon: 'chatbubble' as const, desc: 'Open conversations', screen: 'Conversations' as const },
            { label: 'Notifications', icon: 'notifications' as const, desc: 'Project updates', screen: 'Notifications' as const },
          ].map((link, i) => (
            <TouchableOpacity
              key={i}
              style={styles.quickLinkCard}
              onPress={() => {
                switch (link.screen) {
                  case 'Conversations':
                    navigateToChatList(navigation);
                    break;
                  case 'InvoicesList':
                    navigation.navigate('InvoicesList');
                    break;
                  case 'Notifications':
                    navigation.navigate('Notifications');
                    break;
                  default:
                    break;
                }
              }}
              activeOpacity={0.7}
            >
              <View style={styles.quickLinkIconContainer}>
                <Ionicons name={link.icon} size={20} color={Colors.primary} />
              </View>
              <Text style={styles.quickLinkLabel}>{link.label}</Text>
              <Text style={styles.quickLinkDesc}>{link.desc}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Ongoing Projects — matching web sidebar */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleRow}>
              <View style={styles.sectionTitleIcon}>
                <Ionicons name="folder-outline" size={10} color={Colors.primary} />
              </View>
              <Text style={styles.sectionTitle}>Ongoing Projects</Text>
            </View>
            <TouchableOpacity onPress={() => navigation.navigate('Projects', { screen: 'ProjectsList' })}>
              <Text style={styles.seeAll}>All</Text>
            </TouchableOpacity>
          </View>
          {loading ? (
            <View style={styles.loadingCard}>
              <ActivityIndicator size="small" color={Colors.primary} />
            </View>
          ) : ongoingProjects.length === 0 ? (
            <View style={styles.ongoingEmpty}>
              <Text style={styles.ongoingEmptyText}>No ongoing projects</Text>
            </View>
          ) : (
            <View style={styles.ongoingList}>
              {ongoingProjects.map((project) => {
                const cfg = statusConfig[project.status as keyof typeof statusConfig] ?? statusConfig.draft;
                return (
                  <TouchableOpacity
                    key={project.id}
                    style={styles.ongoingCard}
                    onPress={() => navigation.navigate('Projects', {
                      screen: 'ProjectDetail',
                      params: { projectId: project.id, project }
                    })}
                    activeOpacity={0.7}
                  >
                    <View style={styles.ongoingCardTop}>
                      <View style={styles.ongoingCardTitleRow}>
                        <Text style={styles.ongoingCardTitle} numberOfLines={1}>{project.title}</Text>
                        <View style={[styles.ongoingStatusBadge, { backgroundColor: cfg.bg, borderColor: cfg.border }]}>
                          <View style={[styles.statusDot, { backgroundColor: cfg.dot }]} />
                          <Text style={[styles.ongoingStatusText, { color: cfg.text }]}>
                            {cfg.label}
                          </Text>
                        </View>
                      </View>
                    </View>
                    {project.productionHouseName && (
                      <Text style={styles.ongoingCardSubtitle} numberOfLines={1}>{project.productionHouseName}</Text>
                    )}
                    {project.shootDates && project.shootDates.length > 0 && (
                      <Text style={styles.ongoingCardMeta} numberOfLines={1}>
                        <Ionicons name="film-outline" size={12} color={Colors.textTertiary} />
                        {' '}{project.shootDates.length} shoot date{project.shootDates.length > 1 ? 's' : ''}
                      </Text>
                    )}
                    {project.locationCity && (
                      <Text style={styles.ongoingCardMeta} numberOfLines={1}>
                        <Ionicons name="location-outline" size={12} color={Colors.textTertiary} />
                        {' '}{project.locationCity}
                      </Text>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>

        <View style={{ height: 24 + insets.bottom }} />
      </ScrollView>

      {/* Date Detail Modal (matching web side panel) */}
      <Modal
        visible={!!panelDate}
        animationType="slide"
        transparent
        onRequestClose={closePanel}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {/* Modal Header — date icon, title, summary pills */}
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderContent}>
                <View style={styles.modalHeaderTop}>
                  <View style={styles.modalDateIconContainer}>
                    <Text style={styles.modalDateIconMonth}>{panelDate?.month.slice(0, 3) ?? ''}</Text>
                    <Text style={styles.modalDateIconDay}>{panelDate?.day ?? ''}</Text>
                  </View>
                  <View style={styles.modalHeaderTitle}>
                    <Text style={styles.modalWeekday}>
                      {panelDate?.dateIso ? new Date(`${panelDate.dateIso}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'long' }) : ''}
                    </Text>
                    <Text style={styles.modalDateTitle}>
                      {panelDate ? `${panelDate.month} ${panelDate.year}` : ''}
                    </Text>
                  </View>
                </View>
                {/* Summary Pills */}
                <View style={styles.summaryPills}>
                  <View style={styles.summaryPill}>
                    <Ionicons name="folder-outline" size={10} color={Colors.primary} />
                    <Text style={styles.summaryPillText}>
                      {Object.keys(allProjectChats).length} {Object.keys(allProjectChats).length === 1 ? 'project' : 'projects'}
                    </Text>
                  </View>
                  {(() => {
                    const totalMsgs = Object.values(allProjectChats).reduce((acc, msgs) => acc + msgs.length, 0);
                    return totalMsgs > 0 ? (
                      <View style={styles.summaryPill}>
                        <Ionicons name="chatbubble-outline" size={10} color={Colors.info} />
                        <Text style={styles.summaryPillText}>
                          {totalMsgs} {totalMsgs === 1 ? 'message' : 'messages'}
                        </Text>
                      </View>
                    ) : null;
                  })()}
                </View>
              </View>
              <TouchableOpacity onPress={closePanel} style={styles.closeButton} activeOpacity={0.7}>
                <Ionicons name="close" size={20} color={Colors.text} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalScroll} showsVerticalScrollIndicator={false}>
              {/* ── Projects Section ─────────────────────────────────────── */}
              <View style={styles.modalSection}>
                <View style={styles.sectionHeaderRow}>
                  <View style={styles.sectionHeaderAccent} />
                  <Text style={styles.sectionHeaderLabel}>Projects</Text>
                </View>

                {/* Loading state - show skeleton loaders */}
                {chatsLoading && Object.keys(allProjectChats).length === 0 ? (
                  <View style={styles.loadingModalCard}>
                    <ActivityIndicator size="large" color={Colors.primary} />
                    <Text style={styles.loadingModalText}>Loading project chats...</Text>
                    <Text style={styles.loadingModalSubtext}>Fetching messages for {projects.length} projects</Text>
                  </View>
                ) : Object.keys(allProjectChats).length === 0 && !hasMoreProjects && !chatsLoading ? (
                  /* Empty state - only show after loading completes and no chats found */
                  <View style={styles.emptyModalCard}>
                    <View style={styles.emptyModalIconContainer}>
                      <Ionicons name="folder-outline" size={28} color={Colors.primary} />
                    </View>
                    <Text style={styles.emptyModalTitle}>No project chats on this date</Text>
                    <Text style={styles.emptyModalSubtitle}>Projects with chat activity will appear here</Text>
                    <TouchableOpacity
                      style={styles.createProjectButton}
                      onPress={() => {
                        closePanel();
                        navigation.navigate('Projects', { screen: 'CreateProject' });
                      }}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="add-circle-outline" size={16} color={Colors.surface} />
                      <Text style={styles.createProjectButtonText}>Create Project</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  /* Projects with chats */
                  <>
                    {projects
                      .filter((p) => allProjectChats[p.id] && allProjectChats[p.id].length > 0)
                      .slice(0, visibleProjectCount)
                      .map((project) => {
                    const cfg = statusConfig[project.status as keyof typeof statusConfig] ?? statusConfig.draft;
                    const isExpanded = expandedChatProject === project.id;
                    const projectMsgs = allProjectChats[project.id] ?? [];
                    const participants = buildParticipants(projectMsgs);
                    const hasChat = projectMsgs.length > 0;
                    const isPersonView = isExpanded && !!expandedChatPerson;

                    return (
                      <View key={project.id} style={styles.modalProjectCard}>
                        {/* Accent Bar */}
                        <View style={[styles.projectAccent, { backgroundColor: cfg.dot }]} />

                        <View style={styles.projectCardInner}>
                          {/* Project Header */}
                          <View style={styles.modalProjectHeader}>
                            <View style={{ flex: 1, marginRight: Spacing.sm }}>
                              <Text style={styles.modalProjectTitle}>{project.title}</Text>
                              {project.productionHouseName && (
                                <Text style={styles.modalProjectSubtitle}>{project.productionHouseName}</Text>
                              )}
                              {project.locationCity && (
                                <View style={styles.locationRow}>
                                  <Ionicons name="location-outline" size={12} color={Colors.textTertiary} />
                                  <Text style={styles.locationText}>{project.locationCity}</Text>
                                </View>
                              )}
                            </View>
                            <View style={[styles.modalStatusBadge, { backgroundColor: cfg.bg, borderColor: cfg.border }]}>
                              <View style={[styles.statusDot, { backgroundColor: cfg.dot }]} />
                              <Text style={[styles.modalStatusText, { color: cfg.text }]}>
                                {cfg.label}
                              </Text>
                            </View>
                          </View>

                          {/* Action Buttons — 3 buttons matching web */}
                          <View style={styles.projectActions}>
                            <TouchableOpacity
                              style={[styles.projectActionButton, { backgroundColor: Colors.primary }]}
                              activeOpacity={0.8}
                              onPress={() => {
                                closePanel();
                                navigation.navigate('Projects', {
                                  screen: 'ProjectDetail',
                                  params: { projectId: project.id, project },
                                });
                              }}
                            >
                              <Ionicons name="eye-outline" size={12} color={Colors.surface} />
                              <Text style={[styles.projectActionButtonText, { color: Colors.surface }]}>View</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={styles.projectActionButton}
                              activeOpacity={0.8}
                              onPress={() => {
                                closePanel();
                                navigation.navigate('Search');
                              }}
                            >
                              <Ionicons name="people-outline" size={12} color={Colors.primary} />
                              <Text style={styles.projectActionButtonText}>Crew</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={[styles.projectActionButton, { borderColor: Colors.warning + '60' }]}
                              activeOpacity={0.8}
                              onPress={() => {
                                closePanel();
                                navigation.navigate('CancelRequests');
                              }}
                            >
                              <Ionicons name="ban-outline" size={12} color={Colors.warning} />
                              <Text style={[styles.projectActionButtonText, { color: Colors.warning }]}>Cancel</Text>
                            </TouchableOpacity>
                          </View>
                        </View>

                        {/* ── Chat Section ───────────────────────────────── */}
                        {hasChat && (
                          <View style={styles.chatSection}>
                            <TouchableOpacity
                              style={[styles.chatProjectHeader, isExpanded && styles.chatProjectHeaderActive]}
                              activeOpacity={0.7}
                              onPress={() => {
                                if (isExpanded) {
                                  setExpandedChatProject(null);
                                  setExpandedChatPerson(null);
                                } else {
                                  setExpandedChatProject(project.id);
                                  setExpandedChatPerson(null);
                                  setPersonChatMessages([]);
                                  setPersonChatError(null);
                                  setPersonChatLoading(false);
                                }
                              }}
                            >
                              <View style={[styles.chatProjectIcon, isExpanded ? { backgroundColor: Colors.primary } : { backgroundColor: Colors.primaryLight }]}>
                                <Ionicons
                                  name="folder-outline"
                                  size={12}
                                  color={isExpanded ? Colors.surface : Colors.primary}
                                />
                              </View>
                              <View style={{ flex: 1 }}>
                                <Text style={styles.chatProjectTitle}>{project.title}</Text>
                                <Text style={styles.chatProjectMeta}>
                                  {participants.length} {participants.length === 1 ? 'person' : 'people'}
                                  {' · '}
                                  {projectMsgs.length} {projectMsgs.length === 1 ? 'msg' : 'msgs'}
                                </Text>
                              </View>
                              <Ionicons
                                name="chevron-forward"
                                size={14}
                                color={Colors.textTertiary}
                                style={isExpanded ? styles.chatChevronRotated : undefined}
                              />
                            </TouchableOpacity>

                            {isExpanded && (
                              <View style={styles.chatBody}>
                                {isPersonView ? (
                                  /* ── Person Chat View ────────────────── */
                                  <View>
                                    {/* Person Header with Back */}
                                    <View style={styles.personHeader}>
                                      <TouchableOpacity
                                        onPress={() => {
                                          setExpandedChatPerson(null);
                                          setPersonChatMessages([]);
                                          setPersonChatError(null);
                                          setPersonChatLoading(false);
                                        }}
                                        style={styles.personBackBtn}
                                        activeOpacity={0.7}
                                      >
                                        <Ionicons name="chevron-back" size={14} color={Colors.text} />
                                      </TouchableOpacity>
                                      {(() => {
                                        const p = participants.find((x) => x.id === expandedChatPerson);
                                        if (!p) return null;
                                        const initial = (p.name?.trim?.()[0] ?? '?').toUpperCase();
                                        return (
                                          <>
                                            <View style={styles.personAvatar}>
                                              <Text style={styles.personAvatarText}>{initial}</Text>
                                            </View>
                                            <View style={{ flex: 1 }}>
                                              <Text style={styles.personName} numberOfLines={1}>{p.name}</Text>
                                              <Text style={styles.personMeta}>
                                                {personChatLoading
                                                  ? 'Loading…'
                                                  : `${personChatMessages.length} ${personChatMessages.length === 1 ? 'message' : 'messages'}`}
                                              </Text>
                                            </View>
                                            <TouchableOpacity
                                              onPress={() => {
                                                navigateToChatThread(navigation, {
                                                  userId: p.id,
                                                  displayName: p.name,
                                                  avatarUrl: null,
                                                  role: p.role,
                                                  companyName: p.companyName,
                                                  projectId: project.id,
                                                  projectTitle: project.title,
                                                });
                                              }}
                                              style={styles.personOpenBtn}
                                              activeOpacity={0.8}
                                            >
                                              <Ionicons name="chatbubble" size={10} color={Colors.surface} />
                                              <Text style={styles.personOpenText}>Open</Text>
                                            </TouchableOpacity>
                                          </>
                                        );
                                      })()}
                                    </View>

                                    {/* Messages */}
                                    <ScrollView
                                      style={styles.personMessages}
                                      showsVerticalScrollIndicator={false}
                                    >
                                      {personChatLoading && (
                                        <View style={styles.personMsgLoading}>
                                          <ActivityIndicator size="small" color={Colors.primary} />
                                        </View>
                                      )}
                                      {personChatError && (
                                        <View style={styles.personMsgError}>
                                          <Text style={styles.personMsgErrorText}>{personChatError}</Text>
                                        </View>
                                      )}
                                      {!personChatLoading && !personChatError && personChatMessages.length === 0 && (
                                        <Text style={styles.personMsgEmpty}>No messages on this date.</Text>
                                      )}
                                      {(() => {
                                        // No need for date dividers since all messages are from the same date
                                        return personChatMessages.map((m) => {
                                          const isFromPerson = m.senderId === expandedChatPerson;
                                          return (
                                            <View key={m.id}>
                                              <View style={[styles.msgBubbleWrapper, isFromPerson ? { alignSelf: 'flex-start' } : { alignSelf: 'flex-end' }]}>
                                                <View style={[styles.msgBubble, isFromPerson ? styles.msgBubbleIncoming : styles.msgBubbleOutgoing]}>
                                                  <Text style={[styles.msgBubbleText, isFromPerson ? { color: Colors.text } : { color: Colors.surface }]}>
                                                    {m.content?.trim() || (
                                                      <Text style={isFromPerson ? { color: Colors.textTertiary } : { color: Colors.primaryLight }}>
                                                        (attachment)
                                                      </Text>
                                                    )}
                                                  </Text>
                                                </View>
                                                <Text style={styles.msgTimeText}>{fmtChatTime(m.createdAt)}</Text>
                                              </View>
                                            </View>
                                          );
                                        });
                                      })()}
                                    </ScrollView>
                                  </View>
                                ) : (
                                  /* ── Participants List ───────────────── */
                                  <View>
                                    {participants.map((person) => {
                                      const initial = (person.name?.trim?.()[0] ?? '?').toUpperCase();
                                      return (
                                        <TouchableOpacity
                                          key={person.id}
                                          style={styles.participantRow}
                                          activeOpacity={0.7}
                                          onPress={() => {
                                            setExpandedChatPerson(person.id);
                                            setPersonChatMessages([]);
                                            setPersonChatError(null);
                                            setPersonChatLoading(false);
                                          }}
                                        >
                                          <View style={styles.participantAvatar}>
                                            <Text style={styles.participantAvatarText}>{initial}</Text>
                                          </View>
                                          <View style={styles.participantInfo}>
                                            <View style={styles.participantTopRow}>
                                              <Text style={styles.participantName} numberOfLines={1}>{person.name}</Text>
                                              <Text style={styles.participantTime}>{fmtChatTime(person.lastAt)}</Text>
                                            </View>
                                            <View style={styles.participantBottomRow}>
                                              <Text style={styles.participantLastMsg} numberOfLines={1}>
                                                {person.lastContent?.trim() || '(attachment)'}
                                              </Text>
                                              <View style={styles.participantMsgCount}>
                                                <Text style={styles.participantMsgCountText}>{person.messageCount}</Text>
                                              </View>
                                            </View>
                                          </View>
                                          <Ionicons name="chevron-forward" size={14} color={Colors.border} />
                                        </TouchableOpacity>
                                      );
                                    })}
                                  </View>
                                )}
                              </View>
                            )}
                          </View>
                        )}
                      </View>
                    );
                  })}
                  
                  {/* Load More Button */}
                  {hasMoreProjects && (
                    <TouchableOpacity
                      style={styles.loadMoreButton}
                      onPress={loadMoreProjects}
                      activeOpacity={0.7}
                    >
                      {loadingProjectIds.size > 0 ? (
                        <React.Fragment>
                          <ActivityIndicator size="small" color={Colors.primary} />
                          <Text style={styles.loadMoreButtonText}>Loading more...</Text>
                        </React.Fragment>
                      ) : (
                        <React.Fragment>
                          <Ionicons name="arrow-down-circle-outline" size={20} color={Colors.primary} />
                          <Text style={styles.loadMoreButtonText}>Load more projects</Text>
                        </React.Fragment>
                      )}
                    </TouchableOpacity>
                  )}
                  
                  {/* Skeleton loaders for loading projects */}
                  {loadingProjectIds.size > 0 && (
                    <View style={styles.skeletonContainer}>
                      {[...Array(2)].map((_, i) => (
                        <View key={i} style={styles.skeletonCard}>
                          <View style={styles.skeletonAccent} />
                          <View style={styles.skeletonInner}>
                            <View style={[styles.skeletonLine, { width: '60%', height: 16 }]} />
                            <View style={[styles.skeletonLine, { width: '40%', height: 12, marginTop: 8 }]} />
                          </View>
                        </View>
                      ))}
                    </View>
                  )}
                </>
                )}
              </View>

              {/* Show projects scheduled on this date but without chats yet */}
              {projectsForSelectedDate.length > 0 && Object.keys(allProjectChats).length > 0 && (
                <View style={[styles.modalSection, { marginTop: Spacing.md }]}>
                  <View style={styles.sectionHeaderRow}>
                    <View style={styles.sectionHeaderAccent} />
                    <Text style={styles.sectionHeaderLabel}>Scheduled Projects (No Chats)</Text>
                  </View>
                  {projectsForSelectedDate
                    .filter((p) => !allProjectChats[p.id] || allProjectChats[p.id].length === 0)
                    .map((project) => {
                      const cfg = statusConfig[project.status as keyof typeof statusConfig] ?? statusConfig.draft;
                      return (
                        <TouchableOpacity
                          key={project.id}
                          style={styles.modalProjectCard}
                          activeOpacity={0.7}
                          onPress={() => navigation.navigate('Projects', {
                            screen: 'ProjectDetail',
                            params: { projectId: project.id, project }
                          })}
                        >
                          <View style={[styles.projectAccent, { backgroundColor: cfg.dot }]} />
                          <View style={styles.projectCardInner}>
                            <Text style={styles.modalProjectTitle}>{project.title}</Text>
                            {project.productionHouseName && (
                              <Text style={styles.modalProjectSubtitle}>{project.productionHouseName}</Text>
                            )}
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                </View>
              )}
            </ScrollView>

            {/* Modal Footer */}
            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.invoiceButton}
                activeOpacity={0.7}
                onPress={() => {
                  if (panelDate?.dateIso) {
                    navigation.navigate('InvoicesList', { issuedOn: panelDate.dateIso });
                  }
                }}
              >
                <Ionicons name="document-text-outline" size={16} color={Colors.primary} />
                <Text style={styles.invoiceButtonText}>Invoices issued on this date</Text>
              </TouchableOpacity>
              {projectsForSelectedDate.length > 0 && (
                <TouchableOpacity
                  style={styles.newProjectButton}
                  activeOpacity={0.8}
                  onPress={() => {
                    closePanel();
                    navigation.navigate('Projects', { screen: 'CreateProject' });
                  }}
                >
                  <Ionicons name="add-circle-outline" size={16} color={Colors.surface} />
                  <Text style={styles.newProjectButtonText}>New Project</Text>
                </TouchableOpacity>
              )}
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
    paddingBottom: TAB_BAR_HEIGHT + Spacing.lg,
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
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.gradients.primary[0],
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.md,
    ...Shadows.sm,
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
  },
  displayName: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.text,
  },
  bellContainer: {
    position: 'relative',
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
  quickActionCards: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  quickActionCard: {
    flexDirection: 'column',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: Spacing.borderRadiusLg,
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.md,
    ...Shadows.sm,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  quickActionCardThreeUp: {
    width: '31.5%',
    minWidth: 100,
  },
  quickActionCardTwoUp: {
    width: '48%',
    minWidth: 140,
  },
  quickActionCardPrimary: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  quickActionIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 0,
    marginBottom: Spacing.sm,
  },
  quickActionIconPrimary: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  quickActionIconSecondary: {
    backgroundColor: Colors.primaryLight,
  },
  quickActionInfo: {
    alignItems: 'center',
  },
  quickActionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
    textAlign: 'center',
  },
  quickActionTitlePrimary: {
    color: Colors.surface,
  },
  quickActionDesc: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
    textAlign: 'center',
  },
  quickActionDescPrimary: {
    color: 'rgba(255, 255, 255, 0.8)',
  },
  calendarSection: {
    marginBottom: Spacing.lg,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  statCard: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
    ...Shadows.sm,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    minHeight: 92,
  },
  statCardLoading: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.lg,
    ...Shadows.sm,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 80,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  statIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  statContent: {
    flex: 1,
    justifyContent: 'center',
    minWidth: 0,
  },
  statValue: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.text,
    letterSpacing: -0.5,
    lineHeight: 26,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    marginTop: 2,
  },
  // Quick links
  quickLinksGrid: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  quickLinkCard: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.lg,
    alignItems: 'center',
    ...Shadows.sm,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  quickLinkIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  quickLinkLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.text,
  },
  quickLinkDesc: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  // Ongoing projects
  ongoingEmpty: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.border,
  },
  ongoingEmptyText: {
    fontSize: 13,
    color: Colors.textTertiary,
    fontWeight: '600',
  },
  ongoingList: {
    gap: Spacing.sm,
  },
  ongoingCard: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Spacing.borderRadius,
    padding: Spacing.md,
    ...Shadows.sm,
    borderWidth: 1,
    borderColor: Colors.border + '99',
  },
  ongoingCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  ongoingCardTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flex: 1,
  },
  ongoingCardTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.text,
    flex: 1,
    marginRight: Spacing.sm,
  },
  ongoingCardSubtitle: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 4,
  },
  ongoingCardMeta: {
    fontSize: 11,
    color: Colors.textTertiary,
    marginTop: 2,
    flexDirection: 'row',
    alignItems: 'center',
  },
  ongoingStatusBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  ongoingStatusText: {
    fontSize: 10,
    fontWeight: '700',
  },
  section: {
    marginBottom: Spacing.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  sectionTitleIcon: {
    width: 24,
    height: 24,
    borderRadius: 8,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.text,
  },
  seeAll: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primary,
  },
  // Remove old unused styles
  loadingCard: {
    backgroundColor: Colors.surface,
    borderRadius: Spacing.borderRadius,
    padding: Spacing.xl,
    alignItems: 'center',
    ...Shadows.sm,
  },
  loadingModalCard: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.xxl,
    alignItems: 'center',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.border,
    marginTop: Spacing.md,
  },
  loadingModalText: {
    ...Typography.bodyBold,
    color: Colors.text,
    marginTop: Spacing.md,
  },
  loadingModalSubtext: {
    ...Typography.small,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
  },
  loadMoreButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primaryLight,
    borderRadius: Spacing.borderRadius,
    paddingVertical: Spacing.md,
    marginTop: Spacing.md,
    gap: Spacing.sm,
  },
  loadMoreButtonText: {
    ...Typography.bodyBold,
    color: Colors.primary,
  },
  skeletonContainer: {
    marginTop: Spacing.md,
    gap: Spacing.md,
  },
  skeletonCard: {
    backgroundColor: Colors.surface,
    borderRadius: Spacing.borderRadiusLg,
    borderWidth: 1,
    borderColor: Colors.border + 'cc',
    overflow: 'hidden',
    flexDirection: 'row',
  },
  skeletonAccent: {
    width: 4,
    backgroundColor: Colors.borderLight,
  },
  skeletonInner: {
    flex: 1,
    padding: Spacing.lg,
  },
  skeletonLine: {
    backgroundColor: Colors.borderLight,
    borderRadius: 4,
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: Colors.overlay,
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '90%',
    ...Shadows.lg,
  },
  // Modal header
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  modalHeaderContent: {
    flex: 1,
    marginRight: Spacing.sm,
  },
  modalHeaderTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  modalDateIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.primary + '25',
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.sm,
  },
  modalDateIconMonth: {
    fontSize: 9,
    fontWeight: '800',
    color: Colors.primary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    lineHeight: 11,
  },
  modalDateIconDay: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.text,
    lineHeight: 22,
  },
  modalHeaderTitle: {
    flex: 1,
  },
  modalWeekday: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  modalDateTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.text,
    marginTop: 1,
    letterSpacing: -0.3,
  },
  summaryPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  summaryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: 12,
    ...Shadows.sm,
  },
  summaryPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.text,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.surfaceMuted,
    justifyContent: 'center',
    alignItems: 'center',
  },
  // Section headers
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginBottom: Spacing.md,
  },
  sectionHeaderAccent: {
    width: 4,
    height: 14,
    borderRadius: 2,
    backgroundColor: Colors.primary,
  },
  sectionHeaderLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  // Modal scroll/section
  modalScroll: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.lg,
  },
  modalSection: {
    marginBottom: Spacing.md,
  },
  // Empty state
  emptyModalCard: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.border,
  },
  emptyModalIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  emptyModalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.text,
    marginTop: Spacing.sm,
  },
  emptyModalSubtitle: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 4,
  },
  createProjectButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.primary,
    borderRadius: Spacing.borderRadius,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    marginTop: Spacing.lg,
  },
  createProjectButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.surface,
  },
  // Project card
  modalProjectCard: {
    backgroundColor: Colors.surface,
    borderRadius: Spacing.borderRadiusLg,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border + 'cc',
    overflow: 'hidden',
    ...Shadows.sm,
  },
  projectCardInner: {
    padding: Spacing.lg,
    paddingLeft: Spacing.lg + 4,
  },
  projectAccent: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
  },
  modalProjectHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  modalProjectTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.text,
    lineHeight: 20,
  },
  modalProjectSubtitle: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  locationText: {
    fontSize: 12,
    color: Colors.textTertiary,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 4,
  },
  modalStatusBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: 12,
    borderWidth: 1,
  },
  modalStatusText: {
    fontSize: 10,
    fontWeight: '700',
  },
  // Project action buttons
  projectActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  projectActionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.sm,
    borderRadius: Spacing.borderRadius,
    borderWidth: 1,
    borderColor: Colors.primary + '30',
  },
  projectActionButtonText: {
    fontSize: 11,
    fontWeight: '700',
  },
  // Chat section
  chatSection: {
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
  chatProjectHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.surfaceMuted + '80',
  },
  chatProjectHeaderActive: {
    backgroundColor: Colors.primaryLight,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  chatProjectIcon: {
    width: 28,
    height: 28,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatProjectTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.text,
  },
  chatProjectMeta: {
    fontSize: 10,
    color: Colors.textSecondary,
    fontWeight: '600',
    marginTop: 1,
  },
  chatChevronRotated: {
    transform: [{ rotate: '90deg' }],
  },
  chatBody: {
    backgroundColor: Colors.surface,
  },
  // Person header
  personHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
    backgroundColor: Colors.surfaceMuted + '80',
  },
  personBackBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  personAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  personAvatarText: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.surface,
  },
  personName: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.text,
  },
  personMeta: {
    fontSize: 10,
    color: Colors.textSecondary,
    fontWeight: '600',
    marginTop: 1,
  },
  personOpenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.primary,
    borderRadius: 8,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
  },
  personOpenText: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.surface,
  },
  // Person messages
  personMessages: {
    maxHeight: 280,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.background,
  },
  personMsgLoading: {
    paddingVertical: Spacing.lg,
    alignItems: 'center',
  },
  personMsgError: {
    backgroundColor: Colors.error + '0D',
    borderColor: Colors.error + '33',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  personMsgErrorText: {
    fontSize: 11,
    color: Colors.error,
    fontWeight: '600',
  },
  personMsgEmpty: {
    fontSize: 11,
    color: Colors.textTertiary,
    textAlign: 'center',
    paddingVertical: Spacing.xl,
  },
  msgDateDivider: {
    alignItems: 'center',
    marginVertical: Spacing.sm,
  },
  msgDateDividerText: {
    fontSize: 9,
    fontWeight: '800',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    ...Shadows.sm,
  },
  msgBubbleWrapper: {
    maxWidth: '85%',
    marginBottom: Spacing.sm,
  },
  msgBubble: {
    borderRadius: 16,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    ...Shadows.sm,
  },
  msgBubbleIncoming: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderTopLeftRadius: 4,
  },
  msgBubbleOutgoing: {
    backgroundColor: Colors.primary,
    borderTopRightRadius: 4,
  },
  msgBubbleText: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '500',
  },
  msgTimeText: {
    fontSize: 9,
    color: Colors.textTertiary,
    fontWeight: '600',
    marginTop: 2,
    paddingHorizontal: Spacing.xs,
  },
  // Participants list
  participantRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  participantAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  participantAvatarText: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.surface,
  },
  participantInfo: {
    flex: 1,
    minWidth: 0,
  },
  participantTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  participantName: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.text,
    flex: 1,
  },
  participantTime: {
    fontSize: 10,
    color: Colors.textTertiary,
    fontWeight: '600',
    flexShrink: 0,
  },
  participantBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    marginTop: 2,
  },
  participantLastMsg: {
    fontSize: 11,
    color: Colors.textSecondary,
    flex: 1,
    lineHeight: 16,
  },
  participantMsgCount: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    flexShrink: 0,
  },
  participantMsgCountText: {
    fontSize: 9,
    fontWeight: '800',
    color: Colors.primary,
  },
  // Modal footer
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
    borderColor: Colors.primary + '30',
  },
  invoiceButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primary,
  },
  newProjectButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    backgroundColor: Colors.primary,
    borderRadius: Spacing.borderRadius,
  },
  newProjectButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.surface,
  },
});
