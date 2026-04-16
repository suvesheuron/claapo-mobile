import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Platform,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useToast } from '../../contexts/ToastContext';
import { Colors, Typography, Spacing, Shadows } from '../../theme';
import Avatar from '../../components/ui/Avatar';
import {
  getConversations,
  type ConversationListItem,
} from '../../api/endpoints/chat';
import { getProjectsWithStats, type ProjectWithStats } from '../../api/endpoints/projects';
import { useAuthStore } from '../../stores/authStore';
import { timeSince } from '../../utils/date';
import DateTimePicker from '@react-native-community/datetimepicker';

type FilterTab = 'all' | 'unread';

const ConversationsListScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const currentUser = useAuthStore((s) => s.user);
  const isCompanyUser = currentUser?.role === 'company';

  const [conversations, setConversations] = useState<ConversationListItem[]>([]);
  const [projects, setProjects] = useState<ProjectWithStats[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchVisible, setSearchVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [showFromPicker, setShowFromPicker] = useState(false);
  const [showToPicker, setShowToPicker] = useState(false);
  const searchInputRef = useRef<TextInput>(null);

  // ── Fetch conversations ─────────────────────────────────────────────────

  const fetchConversations = useCallback(async (isRefresh = false) => {
    if (!isRefresh) setLoading(true);
    try {
      const data = await getConversations(
        100,
        isCompanyUser ? (selectedProjectId ?? undefined) : undefined,
      );
      setConversations(data);
    } catch (err: any) {
      toast.show({
        type: 'error',
        text1: 'Error',
        text2: err?.message ?? 'Failed to load conversations',
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedProjectId, isCompanyUser]);

  const fetchProjects = useCallback(async () => {
    try {
      const data = await getProjectsWithStats(100);
      setProjects(data);
    } catch {
      setProjects([]);
    }
  }, []);

  useEffect(() => {
    if (!isCompanyUser) {
      setProjects([]);
      setSelectedProjectId(null);
      return;
    }
    fetchProjects();
  }, [fetchProjects, isCompanyUser]);

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    Promise.all([fetchConversations(true), fetchProjects()]).finally(() => {
      setRefreshing(false);
    });
  }, [fetchConversations, fetchProjects]);

  // ── Filter & search ────────────────────────────────────────────────────

  const filteredConversations = conversations.filter((conv) => {
    // Tab filter
    if (activeTab === 'unread' && conv.unreadCount === 0) return false;
    // Date range filter
    if (dateFrom || dateTo) {
      const ts = conv.lastMessage?.createdAt ?? conv.lastMessageAt;
      if (!ts) return false;
      const convDate = new Date(ts).setHours(0, 0, 0, 0);
      const from = dateFrom ? new Date(dateFrom + 'T00:00:00').getTime() : 0;
      const to = dateTo ? new Date(dateTo + 'T23:59:59').getTime() : Infinity;
      if (convDate < from || convDate > to) return false;
    }
    // Search filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const name = conv.otherUser.displayName.toLowerCase();
      const lastMsg = conv.lastMessage?.content?.toLowerCase() ?? '';
      return name.includes(q) || lastMsg.includes(q);
    }
    return true;
  });

  // ── Toggle search ─────────────────────────────────────────────────────

  const toggleSearch = () => {
    setSearchVisible((v) => {
      if (!v) {
        setTimeout(() => searchInputRef.current?.focus(), 100);
      } else {
        setSearchQuery('');
      }
      return !v;
    });
  };

  // ── Navigate to chat ──────────────────────────────────────────────────

  const openChat = (conv: ConversationListItem) => {
    setConversations((prev) =>
      prev.map((item) => (item.id === conv.id ? { ...item, unreadCount: 0 } : item)),
    );
    navigation.navigate('ChatScreen', {
      userId: conv.otherUser.id,
      displayName: conv.otherUser.displayName,
      avatarUrl: conv.otherUser.avatarUrl,
      role: conv.otherUser.role,
      companyName: conv.otherUser.companyName,
      projectId: selectedProjectId ?? conv.project?.id,
      projectTitle: conv.project?.title ?? projects.find((p) => p.id === selectedProjectId)?.title,
    });
  };

  // ── Last message preview ──────────────────────────────────────────────

  const getPreview = (conv: ConversationListItem): string => {
    if (!conv.lastMessage) return 'No messages yet';
    if (conv.lastMessage.type === 'image') return '📷 Photo';
    if (conv.lastMessage.type === 'file') return '📎 File';
    if (conv.lastMessage.type === 'invoice_link') return '📄 Invoice';
    return conv.lastMessage.content ?? '';
  };

  // ── Render conversation item ──────────────────────────────────────────

  const renderItem = ({ item }: { item: ConversationListItem }) => {
    const isUnread = item.unreadCount > 0;
    const preview = getPreview(item);

    // Get role badge text
    const getRoleBadge = () => {
      const role = item.otherUser.role;
      if (!role) return null;
      if (role === 'individual') return 'Crew';
      if (role === 'vendor') return 'Vendor';
      if (role === 'company') return 'Company';
      return role.charAt(0).toUpperCase() + role.slice(1);
    };

    const roleBadge = getRoleBadge();
    const companyName = item.otherUser.companyName;

    return (
      <TouchableOpacity
        style={styles.conversationItem}
        onPress={() => openChat(item)}
        activeOpacity={0.6}
      >
        <Avatar
          src={item.otherUser.avatarUrl ?? undefined}
          name={item.otherUser.displayName}
          size="md"
        />

        <View style={styles.conversationContent}>
          <View style={styles.conversationRow}>
            <View style={styles.nameRow}>
              <Text
                style={[
                  styles.displayName,
                  isUnread && styles.displayNameUnread,
                ]}
                numberOfLines={1}
              >
                {item.otherUser.displayName}
              </Text>
              {roleBadge && (
                <View style={[styles.roleBadge, styles.roleBadgeIndividual]}>
                  <Text style={styles.roleBadgeText}>{roleBadge}</Text>
                </View>
              )}
            </View>
            <Text
              style={[
                styles.timestamp,
                isUnread && styles.timestampUnread,
              ]}
            >
              {item.lastMessageAt ? timeSince(item.lastMessageAt) : ''}
            </Text>
          </View>
          {item.project?.title && (
            <Text style={styles.projectName} numberOfLines={1}>
              {item.project.title}
            </Text>
          )}
          {companyName && !item.project?.title && (
            <Text style={styles.companyName} numberOfLines={1}>
              {companyName}
            </Text>
          )}
          <View style={styles.conversationRow}>
            <Text
              style={[
                styles.messagePreview,
                isUnread && styles.messagePreviewUnread,
              ]}
              numberOfLines={1}
            >
              {preview}
            </Text>
            {isUnread && (
              <View style={styles.unreadBadge}>
                <Text style={styles.unreadBadgeText}>
                  {item.unreadCount > 99 ? '99+' : item.unreadCount}
                </Text>
              </View>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  // ── Empty state ───────────────────────────────────────────────────────

  const renderEmpty = () => {
    if (loading) return null;
    return (
      <View style={styles.emptyContainer}>
        <Ionicons
          name="chatbubbles-outline"
          size={64}
          color={Colors.textTertiary}
        />
        <Text style={styles.emptyTitle}>
          {activeTab === 'unread' ? 'No unread messages' : 'No conversations yet'}
        </Text>
        <Text style={styles.emptySubtitle}>
          {activeTab === 'unread'
            ? 'You\'re all caught up!'
            : 'Inquiry and booking chats will appear here'}
        </Text>
      </View>
    );
  };

  // ── Main render ───────────────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
            {isCompanyUser && selectedProjectId ? (
              <TouchableOpacity
                onPress={() => setSelectedProjectId(null)}
                activeOpacity={0.7}
                style={{ marginRight: Spacing.sm, paddingVertical: 2 }}
              >
                <Ionicons name="arrow-back" size={20} color={Colors.text} />
              </TouchableOpacity>
            ) : null}
            <Text style={styles.headerTitle}>
              {isCompanyUser && selectedProjectId ? 'Project Chats' : 'Chats'}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.headerIconBtn}
            onPress={toggleSearch}
            activeOpacity={0.7}
          >
            <Ionicons
              name={searchVisible ? 'close' : 'search'}
              size={22}
              color={Colors.text}
            />
          </TouchableOpacity>
        </View>

        {/* Search bar */}
        {searchVisible && (
          <View style={styles.searchBarContainer}>
            <View style={styles.searchBar}>
              <Ionicons name="search" size={18} color={Colors.textTertiary} />
              <TextInput
                ref={searchInputRef}
                style={styles.searchInput}
                placeholder="Search conversations..."
                placeholderTextColor={Colors.textTertiary}
                value={searchQuery}
                onChangeText={setSearchQuery}
                returnKeyType="search"
                autoCapitalize="none"
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Ionicons
                    name="close-circle"
                    size={18}
                    color={Colors.textTertiary}
                  />
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}

        {/* Filter tabs */}
        <View style={styles.tabRow}>
          {(['all', 'unread'] as FilterTab[]).map((tab) => (
            <TouchableOpacity
              key={tab}
              style={[styles.tab, activeTab === tab && styles.tabActive]}
              onPress={() => setActiveTab(tab)}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.tabText,
                  activeTab === tab && styles.tabTextActive,
                ]}
              >
                {tab === 'all' ? 'All' : 'Unread'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Date range filters */}
        <View style={styles.dateFilterRow}>
          <TouchableOpacity style={styles.dateFilterBtn} onPress={() => setShowFromPicker(true)} activeOpacity={0.7}>
            <Text style={styles.dateFilterLabel}>From</Text>
            <Text style={styles.dateFilterValue}>
              {dateFrom ? new Date(dateFrom + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : 'Select'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.dateFilterBtn} onPress={() => setShowToPicker(true)} activeOpacity={0.7}>
            <Text style={styles.dateFilterLabel}>To</Text>
            <Text style={styles.dateFilterValue}>
              {dateTo ? new Date(dateTo + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : 'Select'}
            </Text>
          </TouchableOpacity>
          {(dateFrom || dateTo) && (
            <TouchableOpacity
              onPress={() => {
                setDateFrom('');
                setDateTo('');
              }}
              style={styles.clearDateBtn}
            >
              <Text style={styles.clearDateText}>Clear</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Project picker view */}
      {isCompanyUser && !selectedProjectId ? (
        <FlatList
          data={projects}
          keyExtractor={(item) => item.id}
          contentContainerStyle={projects.length ? styles.listContent : styles.listEmptyContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={Colors.primary}
              colors={[Colors.primary]}
            />
          }
          renderItem={({ item }) => {
            const count = item.conversationCount ?? 0;
            return (
              <TouchableOpacity
                style={styles.conversationItem}
                activeOpacity={count > 0 ? 0.7 : 1}
                onPress={() => {
                  if (count > 0) setSelectedProjectId(item.id);
                }}
              >
                <View style={[styles.unreadBadge, { backgroundColor: Colors.primaryLight }]}>
                  <Ionicons name="chatbubbles-outline" size={14} color={Colors.primary} />
                </View>
                <View style={styles.conversationContent}>
                  <Text style={styles.displayName} numberOfLines={1}>{item.title}</Text>
                  <Text style={styles.messagePreview} numberOfLines={1}>
                    {count > 0 ? `${count} chats` : 'No conversations yet'}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          }}
          ListEmptyComponent={renderEmpty}
        />
      ) : loading && !refreshing ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : (
        <FlatList
          data={filteredConversations}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          ListEmptyComponent={renderEmpty}
          contentContainerStyle={
            filteredConversations.length === 0
              ? styles.listEmptyContent
              : [styles.listContent, { paddingBottom: 90 + insets.bottom }]
          }
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={Colors.primary}
              colors={[Colors.primary]}
            />
          }
          showsVerticalScrollIndicator={false}
        />
      )}

      {showFromPicker && (
        <DateTimePicker
          value={dateFrom ? new Date(dateFrom + 'T00:00:00') : new Date()}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(_, selected) => {
            setShowFromPicker(false);
            if (!selected) return;
            const y = selected.getFullYear();
            const m = String(selected.getMonth() + 1).padStart(2, '0');
            const d = String(selected.getDate()).padStart(2, '0');
            setDateFrom(`${y}-${m}-${d}`);
          }}
        />
      )}
      {showToPicker && (
        <DateTimePicker
          value={dateTo ? new Date(dateTo + 'T00:00:00') : new Date()}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(_, selected) => {
            setShowToPicker(false);
            if (!selected) return;
            const y = selected.getFullYear();
            const m = String(selected.getMonth() + 1).padStart(2, '0');
            const d = String(selected.getDate()).padStart(2, '0');
            setDateTo(`${y}-${m}-${d}`);
          }}
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    backgroundColor: Colors.surface,
    ...Shadows.sm,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 56,
    paddingHorizontal: Spacing.screenPadding,
  },
  headerTitle: {
    ...Typography.h2,
    color: Colors.text,
  },
  headerIconBtn: {
    padding: Spacing.sm,
  },

  // Search
  searchBarContainer: {
    paddingHorizontal: Spacing.screenPadding,
    paddingBottom: Spacing.sm,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background,
    borderRadius: Spacing.borderRadius,
    paddingHorizontal: Spacing.md,
    height: 40,
  },
  searchInput: {
    flex: 1,
    ...Typography.body,
    color: Colors.text,
    marginLeft: Spacing.sm,
    paddingVertical: 0,
  },

  // Tabs
  tabRow: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.screenPadding,
    paddingBottom: Spacing.sm,
    gap: Spacing.sm,
  },
  tab: {
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.lg,
    borderRadius: Spacing.borderRadiusFull,
    backgroundColor: Colors.background,
  },
  tabActive: {
    backgroundColor: Colors.primaryLight,
  },
  tabText: {
    ...Typography.captionBold,
    color: Colors.textSecondary,
  },
  tabTextActive: {
    color: Colors.primary,
  },
  dateFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.screenPadding,
    paddingBottom: Spacing.sm,
  },
  dateFilterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadius,
    backgroundColor: Colors.background,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  dateFilterLabel: {
    ...Typography.small,
    color: Colors.textSecondary,
  },
  dateFilterValue: {
    ...Typography.small,
    color: Colors.text,
    fontWeight: '600',
  },
  clearDateBtn: {
    marginLeft: 'auto',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  clearDateText: {
    ...Typography.captionBold,
    color: Colors.primary,
  },

  // Loading
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // List
  listContent: {
    paddingBottom: 90,
  },
  listEmptyContent: {
    flexGrow: 1,
  },

  // Conversation item
  conversationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.screenPadding,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.borderLight,
  },
  conversationContent: {
    flex: 1,
    marginLeft: Spacing.md,
  },
  conversationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: Spacing.sm,
  },
  displayName: {
    ...Typography.body,
    fontWeight: '500',
    color: Colors.text,
    flex: 1,
    marginRight: Spacing.sm,
  },
  displayNameUnread: {
    fontWeight: '700',
  },
  timestamp: {
    ...Typography.small,
    color: Colors.textTertiary,
  },
  timestampUnread: {
    color: Colors.primary,
    fontWeight: '600',
  },
  projectName: {
    ...Typography.small,
    color: Colors.textTertiary,
    marginTop: 2,
    marginBottom: 2,
    fontWeight: '500',
  },
  companyName: {
    ...Typography.small,
    color: Colors.textTertiary,
    marginTop: 2,
    marginBottom: 2,
    fontWeight: '500',
  },
  roleBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    marginLeft: Spacing.xs,
  },
  roleBadgeIndividual: {
    backgroundColor: Colors.primaryLight,
  },
  roleBadgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: Colors.primary,
  },
  messagePreview: {
    ...Typography.caption,
    color: Colors.textSecondary,
    flex: 1,
    marginTop: 2,
    marginRight: Spacing.sm,
  },
  messagePreviewUnread: {
    color: Colors.text,
    fontWeight: '500',
  },
  unreadBadge: {
    backgroundColor: Colors.primary,
    borderRadius: 12,
    minWidth: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    marginTop: 2,
  },
  unreadBadgeText: {
    color: Colors.surface,
    fontSize: 11,
    fontWeight: '700',
  },

  // Empty state
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xxxl,
  },
  emptyTitle: {
    ...Typography.h3,
    color: Colors.text,
    marginTop: Spacing.lg,
    textAlign: 'center',
  },
  emptySubtitle: {
    ...Typography.body,
    color: Colors.textSecondary,
    marginTop: Spacing.sm,
    textAlign: 'center',
  },
});

export default ConversationsListScreen;
