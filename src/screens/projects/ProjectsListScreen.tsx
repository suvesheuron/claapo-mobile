import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, Shadows } from '../../theme';
import { Project, ProjectStatus } from '../../types/models';
import { getProjects } from '../../api/endpoints/projects';
import { formatPaise } from '../../utils/currency';
import Card from '../../components/ui/Card';
import StatusBadge from '../../components/ui/StatusBadge';
import EmptyState from '../../components/ui/EmptyState';
import { useAuthStore } from '../../stores/authStore';

type TabFilter = 'all' | 'draft' | 'open' | 'active' | 'completed';

const TABS: { key: TabFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'draft', label: 'Draft' },
  { key: 'open', label: 'Open' },
  { key: 'active', label: 'Active' },
  { key: 'completed', label: 'Completed' },
];

const tabStatusMap: Record<TabFilter, ProjectStatus | null> = {
  all: null,
  draft: 'draft',
  open: 'open',
  active: 'active',
  completed: 'completed',
};

function formatDateRange(project: Project): string {
  const start = new Date(project.startDate).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
  const end = new Date(project.endDate).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  return `${start} - ${end}`;
}

function formatBudget(project: Project): string {
  if (!project.budgetMin && !project.budgetMax) return '--';
  if (project.budgetMin && project.budgetMax) {
    return `${formatPaise(project.budgetMin)} - ${formatPaise(project.budgetMax)}`;
  }
  return formatPaise(project.budgetMin || project.budgetMax);
}

function getProjectLocation(project: Project): string | null {
  if (project.shootLocations && project.shootLocations.length > 0) {
    return project.shootLocations.join(', ');
  }
  return project.locationCity || null;
}

// Map project statuses for the StatusBadge which expects booking statuses
const projectStatusDisplay: Record<ProjectStatus, string> = {
  draft: 'Draft',
  open: 'Open',
  active: 'Active',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

interface Props {
  navigation: any;
}

const ProjectsListScreen: React.FC<Props> = ({ navigation }) => {
  const userRole = useAuthStore((s) => s.user?.role);
  const [activeTab, setActiveTab] = useState<TabFilter>('all');
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchProjects = useCallback(async () => {
    try {
      setError(null);
      const data = await getProjects();
      setProjects(data);
    } catch (err: any) {
      setError(err?.message || 'Failed to load projects.');
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    fetchProjects().finally(() => setLoading(false));
  }, [fetchProjects]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchProjects();
    setRefreshing(false);
  }, [fetchProjects]);

  const filteredProjects = projects.filter((p) => {
    const status = tabStatusMap[activeTab];
    if (!status) return true;
    return p.status === status;
  });

  const renderProjectCard = ({ item }: { item: Project }) => {
    const locationText = getProjectLocation(item);
    return (
      <Card
        style={styles.card}
        onPress={() =>
          navigation.navigate('ProjectDetail', {
            projectId: item.id,
            project: item,
          })
        }
      >
        <View style={styles.cardHeader}>
          <Text style={styles.projectTitle} numberOfLines={2}>
            {item.title}
          </Text>
          <StatusBadge status={item.status} />
        </View>

        <View style={styles.cardBody}>
          <View style={styles.infoRow}>
            <Ionicons
              name="calendar-outline"
              size={16}
              color={Colors.textSecondary}
            />
            <Text style={styles.infoText}>{formatDateRange(item)}</Text>
          </View>

          {locationText && (
            <View style={styles.infoRow}>
              <Ionicons
                name="location-outline"
                size={16}
                color={Colors.textSecondary}
              />
              <Text style={styles.infoText}>{locationText}</Text>
            </View>
          )}

          <View style={styles.infoRow}>
            <Ionicons
              name="cash-outline"
              size={16}
              color={Colors.textSecondary}
            />
            <Text style={styles.infoText}>{formatBudget(item)}</Text>
          </View>

          {item.roles && item.roles.length > 0 && (
            <View style={styles.infoRow}>
              <Ionicons
                name="people-outline"
                size={16}
                color={Colors.textSecondary}
              />
              <Text style={styles.infoText}>
                {item.roles.length} role{item.roles.length > 1 ? 's' : ''}
              </Text>
            </View>
          )}
        </View>
      </Card>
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
          onAction={() => {
            setLoading(true);
            fetchProjects().finally(() => setLoading(false));
          }}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Text style={styles.screenTitle}>Projects</Text>
      </View>

      <View style={styles.tabBar}>
        {TABS.map((tab) => (
          <TouchableOpacity
            key={tab.key}
            style={[styles.tab, activeTab === tab.key && styles.tabActive]}
            onPress={() => setActiveTab(tab.key)}
            activeOpacity={0.7}
          >
            <Text
              style={[
                styles.tabText,
                activeTab === tab.key && styles.tabTextActive,
              ]}
            >
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <FlatList
        data={filteredProjects}
        keyExtractor={(item) => item.id}
        renderItem={renderProjectCard}
        contentContainerStyle={
          filteredProjects.length === 0
            ? styles.emptyContainer
            : styles.listContent
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[Colors.primary]}
            tintColor={Colors.primary}
          />
        }
        ListEmptyComponent={
          <EmptyState
            icon="folder-outline"
            title="No Projects"
            subtitle="Create a project to get started."
          />
        }
      />

      {/* FAB - only for company role */}
      {userRole === 'company' && (
        <TouchableOpacity
          style={styles.fab}
          onPress={() => navigation.navigate('CreateProject')}
          activeOpacity={0.8}
        >
          <Ionicons name="add" size={28} color={Colors.surface} />
        </TouchableOpacity>
      )}
    </SafeAreaView>
  );
};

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
  header: {
    paddingHorizontal: Spacing.screenPadding,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  screenTitle: {
    ...Typography.h1,
    color: Colors.text,
  },
  tabBar: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.screenPadding,
    marginBottom: Spacing.md,
  },
  tab: {
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: Spacing.borderRadiusFull,
    backgroundColor: Colors.surface,
    marginRight: Spacing.sm,
    ...Shadows.sm,
  },
  tabActive: {
    backgroundColor: Colors.primary,
  },
  tabText: {
    ...Typography.captionBold,
    color: Colors.textSecondary,
  },
  tabTextActive: {
    color: '#FFFFFF',
  },
  listContent: {
    paddingHorizontal: Spacing.screenPadding,
    paddingBottom: 80,
  },
  emptyContainer: {
    flexGrow: 1,
  },
  card: {
    marginBottom: Spacing.md,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.md,
  },
  projectTitle: {
    ...Typography.bodyBold,
    color: Colors.text,
    flex: 1,
    marginRight: Spacing.sm,
  },
  cardBody: {
    gap: Spacing.sm,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  infoText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginLeft: Spacing.sm,
  },
  fab: {
    position: 'absolute',
    bottom: Spacing.xxl,
    right: Spacing.screenPadding,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.lg,
  },
});

export default ProjectsListScreen;
