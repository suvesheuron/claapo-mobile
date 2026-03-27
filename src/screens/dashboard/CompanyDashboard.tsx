import React, { useCallback, useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  RefreshControl,
  TouchableOpacity,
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
import type { Project, BookingRequest } from '../../types/models';
import CalendarWidget from '../../components/CalendarWidget';

export default function CompanyDashboard() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const [refreshing, setRefreshing] = useState(false);
  const [companyName, setCompanyName] = useState('Company');
  const [projects, setProjects] = useState<Project[]>([]);
  const [bookings, setBookings] = useState<BookingRequest[]>([]);

  const fetchData = useCallback(async () => {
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

  const activeProjects = projects.filter((p) => p.status === 'active');
  const pendingBookings = bookings.filter((b) => b.status === 'pending');
  const totalSpent = bookings
    .filter((b) => b.status === 'accepted' || b.status === 'locked' || b.status === 'completed')
    .reduce((sum, b) => sum + (b.rateOffered ?? 0), 0);

  const stats = [
    { label: 'Active Projects', value: String(activeProjects.length), icon: 'folder' as const, color: Colors.primary },
    { label: 'Pending Bookings', value: String(pendingBookings.length), icon: 'time' as const, color: Colors.statusPending },
    { label: 'Total Projects', value: String(projects.length), icon: 'people' as const, color: Colors.info },
    { label: 'Total Spent', value: formatPaise(totalSpent), icon: 'wallet' as const, color: Colors.warning },
  ];

  const recentProjects = projects.slice(0, 3);

  const quickActions = [
    { label: 'New Project', icon: 'add-circle-outline' as keyof typeof Ionicons.glyphMap, onPress: () => navigation.navigate('Projects', { screen: 'CreateProject' }) },
    { label: 'Search Crew', icon: 'search-outline' as keyof typeof Ionicons.glyphMap, onPress: () => navigation.navigate('Search') },
    // Booking requests (outgoing from company) - used to lock accepted bookings
    { label: 'My Bookings', icon: 'calendar-outline' as keyof typeof Ionicons.glyphMap, onPress: () => navigation.navigate('BookingsList') },
    { label: 'View Invoices', icon: 'document-text-outline' as keyof typeof Ionicons.glyphMap, onPress: () => navigation.navigate('InvoicesList') },
    { label: 'Cancel Requests', icon: 'close-circle-outline' as keyof typeof Ionicons.glyphMap, onPress: () => navigation.navigate('CancelRequests') },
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

        {/* Calendar Widget (kept prominently visible) */}
        <View style={styles.calendarSection}>
          <Text style={styles.sectionTitle}>Calendar</Text>
          <CalendarWidget onPressViewSchedule={() => navigation.navigate('CompanyAvailability')} />
        </View>

        {/* Stats Grid (2x2) */}
        <View style={styles.statsGrid}>
          {stats.map((stat, index) => (
            <View key={index} style={styles.statCard}>
              <Ionicons name={stat.icon} size={20} color={stat.color} />
              <Text style={styles.statValue}>{stat.value}</Text>
              <Text style={styles.statLabel}>{stat.label}</Text>
            </View>
          ))}
        </View>

        {/* Recent Projects */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent Projects</Text>
            <TouchableOpacity
              onPress={() => navigation.navigate('Projects', { screen: 'ProjectsList' })}
            >
              <Text style={styles.seeAll}>See All</Text>
            </TouchableOpacity>
          </View>
          {recentProjects.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>No projects yet. Create your first project!</Text>
            </View>
          ) : (
            recentProjects.map((project) => (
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

        {/* Quick Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.actionsRow}>
            {quickActions.map((action, index) => (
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
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  calendarSection: {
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
  sectionTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: Colors.text,
  },
  seeAll: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.primary,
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
});
