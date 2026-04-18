import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
  StyleSheet,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { Colors, Typography, Spacing, Shadows } from '../../theme';
import { Project } from '../../types/models';
import { getProjectDetail, deleteProject } from '../../api/endpoints/projects';
import { listSubUsers, type SubUser } from '../../api/endpoints/profile';
import { api } from '../../api/client';
import { formatPaise } from '../../utils/currency';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import StatusBadge from '../../components/ui/StatusBadge';
import Badge from '../../components/ui/Badge';
import Avatar from '../../components/ui/Avatar';
import EmptyState from '../../components/ui/EmptyState';
import { useAuthStore } from '../../stores/authStore';
import { getOutgoingBookings, lockBooking, lockAllProjectBookings, cancelBooking } from '../../api/endpoints/bookings';
import type { BookingRequest } from '../../types/models';
import { navigateToChatThread } from '../../navigation/chatNavigation';
import { TAB_BAR_HEIGHT } from '../../navigation/tabConfig';

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

const ACTIVE_STATUSES = ['pending', 'accepted', 'locked'] as const;

interface Props {
  route: any;
  navigation: any;
}

const ProjectDetailScreen: React.FC<Props> = ({ route, navigation }) => {
  const userRole = useAuthStore((s) => s.user?.role);
  const projectParam = route.params?.project as Project | undefined;
  const projectId = route.params?.projectId as string | undefined;

  const [project, setProject] = useState<Project | null>(projectParam || null);
  const [loading, setLoading] = useState(!projectParam && !!projectId);
  const [error, setError] = useState<string | null>(null);
  const [outgoingBookings, setOutgoingBookings] = useState<BookingRequest[]>([]);
  const [loadingBookings, setLoadingBookings] = useState(false);
  const [lockingAll, setLockingAll] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [assignedSubUsers, setAssignedSubUsers] = useState<SubUser[]>([]);

  // Edit / Delete / Activate / Complete
  const [deletingProject, setDeletingProject] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [activatingProject, setActivatingProject] = useState(false);
  const [showActivateModal, setShowActivateModal] = useState(false);
  const [completingProject, setCompletingProject] = useState(false);
  const [showCompleteModal, setShowCompleteModal] = useState(false);
  const [completeError, setCompleteError] = useState<string | null>(null);

  const canDeleteProject = project && (project.status === 'draft' || project.status === 'cancelled');
  const canActivateProject = project && (project.status === 'draft' || project.status === 'cancelled');
  const allLocked = outgoingBookings.length > 0 && outgoingBookings.every((b) => b.status === 'locked');
  const canCompleteProject = project && (project.status === 'active' || project.status === 'open') && allLocked;

  const fetchProject = useCallback(async () => {
    if (!projectId) return;
    try {
      setError(null);
      const data = await getProjectDetail(projectId);
      setProject(data);
    } catch (err: any) {
      setError(err?.message || 'Failed to load project.');
    }
  }, [projectId]);

  useEffect(() => {
    if (!projectParam && projectId) {
      setLoading(true);
      fetchProject().finally(() => setLoading(false));
    }
  }, [projectParam, projectId, fetchProject]);

  const fetchOutgoing = useCallback(async () => {
    if (userRole !== 'company') return;
    if (!projectId) return;

    setLoadingBookings(true);
    try {
      const all = await getOutgoingBookings();
      setOutgoingBookings(
        all.filter(
          (b) =>
            b.projectId === projectId && ACTIVE_STATUSES.includes(b.status as any),
        ),
      );
    } catch {
      setOutgoingBookings([]);
    } finally {
      setLoadingBookings(false);
    }
  }, [projectId, userRole]);

  useEffect(() => {
    fetchOutgoing();
  }, [fetchOutgoing]);

  const fetchAssignedSubUsers = useCallback(async () => {
    if (userRole !== 'company' || !projectId) return;
    try {
      const all = await listSubUsers();
      const assigned = all.filter((u) =>
        (u.assignedProjects ?? []).some((p) => p.id === projectId),
      );
      setAssignedSubUsers(assigned);
    } catch {
      setAssignedSubUsers([]);
    }
  }, [projectId, userRole]);

  useEffect(() => {
    fetchAssignedSubUsers();
  }, [fetchAssignedSubUsers]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.allSettled([fetchProject(), fetchOutgoing(), fetchAssignedSubUsers()]);
    } finally {
      setRefreshing(false);
    }
  }, [fetchProject, fetchOutgoing, fetchAssignedSubUsers]);

  // Refresh when coming back to this screen after accepting bookings elsewhere.
  useFocusEffect(
    useCallback(() => {
      fetchOutgoing();
      return () => {};
    }, [fetchOutgoing]),
  );

  if (!projectId && !projectParam) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <EmptyState
          icon="folder-open-outline"
          title="Project unavailable"
          subtitle="This project could not be opened."
          actionLabel="Go to Projects"
          onAction={() => navigation.navigate('ProjectsList')}
        />
      </SafeAreaView>
    );
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (error || !project) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <EmptyState
          icon="alert-circle-outline"
          title="Something went wrong"
          subtitle={error || 'Project not found.'}
          actionLabel="Retry"
          onAction={() => {
            setLoading(true);
            fetchProject().finally(() => setLoading(false));
          }}
        />
      </SafeAreaView>
    );
  }

  const shootDatesStr =
    project.shootDates && project.shootDates.length > 0
      ? project.shootDates.map(formatDate).join(', ')
      : '--';

  const locationsStr =
    project.shootLocations && project.shootLocations.length > 0
      ? project.shootLocations.join(', ')
      : project.locationCity || '--';

  const budgetStr =
    project.budget
      ? formatPaise(project.budget)
      : '--';

  const crewBookings = outgoingBookings.filter(
    (b) => b.target?.role === 'individual',
  );
  const vendorBookings = outgoingBookings.filter(
    (b) => b.target?.role === 'vendor',
  );

  const getMemberName = (b: BookingRequest) =>
    b.target?.individualProfile?.displayName ??
    b.target?.vendorProfile?.companyName ??
    b.target?.email ??
    'Unknown';

  const getMemberAvatar = (b: BookingRequest): string | undefined => {
    if (b.target?.individualProfile?.avatarKey) return b.target.individualProfile.avatarKey;
    if (b.target?.vendorProfile?.logoKey) return b.target.vendorProfile.logoKey;
    if (b.target?.companyProfile?.logoKey) return b.target.companyProfile.logoKey;
    return undefined;
  };

  const formatBookingShootMeta = (b: BookingRequest): string => {
    const dates =
      b.shootDates?.length
        ? b.shootDates
            .map((d) =>
              new Date(d).toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'short',
              }),
            )
            .join(', ')
        : '';
    const loc =
      b.shootLocations?.length ? b.shootLocations.join(', ') : '';
    const joined = [dates, loc].filter(Boolean).join(' · ');
    return joined || '';
  };

  const getRoleLabel = (b: BookingRequest): string =>
    b.projectRole?.roleName ?? (b.target?.role === 'vendor' ? 'Vendor' : 'Crew');

  const renderBookingStatusPill = (status: string) => {
    const s = status?.toLowerCase?.() ?? status;
    if (s === 'locked') return <Badge text="Locked" variant="success" size="sm" />;
    if (s === 'accepted') return <Badge text="Accepted" variant="info" size="sm" />;
    if (s === 'pending') return <Badge text="Pending" variant="warning" size="sm" />;
    return <Badge text={String(status ?? 'Unknown')} variant="neutral" size="sm" />;
  };

  const handleLockProject = async () => {
    if (!project || !projectId) return;
    const accepted = outgoingBookings.filter((b) => b.status === 'accepted');
    if (accepted.length === 0) {
      Alert.alert(
        'Lock not possible',
        'Crew/vendors must accept their requests first.',
      );
      return;
    }
    setLockingAll(true);
    try {
      // Use the new lock-all endpoint
      await lockAllProjectBookings(projectId, {
        shootDates: project.shootDates,
        shootLocations: project.shootLocations,
      });
      await fetchOutgoing();
      Alert.alert('Success', `Locked ${accepted.length} booking(s)`);
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Could not lock bookings.');
    } finally {
      setLockingAll(false);
    }
  };

  const handleCancelBooking = async (bookingId: string) => {
    if (!project) return;
    setCancellingId(bookingId);
    try {
      await cancelBooking(bookingId);
      await fetchOutgoing();
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Failed to cancel booking.');
    } finally {
      setCancellingId(null);
    }
  };

  const handleEditProject = () => {
    if (!project) return;
    navigation.navigate('CreateProject', { project });
  };

  const handleDeleteProject = async () => {
    if (!project || !projectId) return;
    setDeletingProject(true);
    try {
      await deleteProject(projectId);
      setShowDeleteModal(false);
      Alert.alert('Success', 'Project deleted successfully.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Failed to delete project.');
    } finally {
      setDeletingProject(false);
    }
  };

  const handleActivateProject = async () => {
    if (!project || !projectId) return;
    setActivatingProject(true);
    try {
      await api.patch(`/projects/${projectId}`, { status: 'open' });
      setShowActivateModal(false);
      await fetchProject();
      Alert.alert('Success', 'Project activated successfully.');
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Failed to activate project.');
    } finally {
      setActivatingProject(false);
    }
  };

  const handleCompleteProject = async () => {
    if (!project || !projectId) return;
    setCompleteError(null);
    setCompletingProject(true);
    try {
      await api.patch(`/projects/${projectId}`, { status: 'completed' });
      setShowCompleteModal(false);
      await fetchProject();
      Alert.alert('Success', 'Project marked as completed!', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (e: any) {
      const msg = e?.message ?? 'Could not complete project.';
      setCompleteError(msg);
    } finally {
      setCompletingProject(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Header with back button, title, and actions */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} activeOpacity={0.7}>
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Project Details</Text>
        <View style={styles.headerActions}>
          {userRole === 'company' && (
            <>
              <TouchableOpacity
                onPress={handleEditProject}
                activeOpacity={0.7}
                style={styles.headerActionBtn}
              >
                <Ionicons name="create-outline" size={20} color={Colors.primary} />
              </TouchableOpacity>
              {canDeleteProject && (
                <TouchableOpacity
                  onPress={() => setShowDeleteModal(true)}
                  activeOpacity={0.7}
                  style={styles.headerActionBtn}
                >
                  <Ionicons name="trash-outline" size={20} color={Colors.error} />
                </TouchableOpacity>
              )}
              {canActivateProject && (
                <TouchableOpacity
                  onPress={() => setShowActivateModal(true)}
                  activeOpacity={0.7}
                  style={styles.headerActionBtn}
                >
                  <Ionicons name="play-outline" size={20} color={Colors.success} />
                </TouchableOpacity>
              )}
            </>
          )}
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.primary}
          />
        }
      >
        {/* Project Info */}
        <Card style={styles.section}>
          <View style={styles.titleRow}>
            <Text style={styles.projectTitle}>{project.title}</Text>
            <StatusBadge status={project.status} />
          </View>

          {project.productionHouseName && (
            <Text style={styles.productionHouse}>
              {project.productionHouseName}
            </Text>
          )}

          {project.description && (
            <Text style={styles.description}>{project.description}</Text>
          )}

          {userRole === 'company' ? (
            <View style={styles.projectActions}>
              <Button
                title={allLocked ? 'All Locked' : lockingAll ? 'Locking...' : 'Lock Project'}
                onPress={handleLockProject}
                icon="lock-closed-outline"
                fullWidth
                disabled={allLocked || lockingAll}
                variant={allLocked ? 'secondary' : 'primary'}
              />
            </View>
          ) : null}
        </Card>

        {/* Complete Project Banner */}
        {userRole === 'company' && canCompleteProject && (
          <View style={styles.completeBanner}>
            <View style={styles.completeBannerIcon}>
              <Ionicons name="checkmark-circle" size={24} color="#D97706" />
            </View>
            <View style={styles.completeBannerContent}>
              <Text style={styles.completeBannerTitle}>Ready to complete this project?</Text>
              <Text style={styles.completeBannerSubtitle}>
                All bookings are locked. Marking as complete will finalize the project and move it to Past Projects.
              </Text>
            </View>
            <TouchableOpacity
              style={styles.completeButton}
              onPress={() => setShowCompleteModal(true)}
              activeOpacity={0.7}
            >
              <Ionicons name="checkmark-circle" size={16} color={Colors.surface} />
              <Text style={styles.completeButtonText}>Mark as Complete</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Details */}
        <Card style={styles.section}>
          <Text style={styles.sectionTitle}>Details</Text>

          <View style={styles.detailRow}>
            <View style={styles.detailIcon}>
              <Ionicons
                name="calendar-outline"
                size={18}
                color={Colors.primary}
              />
            </View>
            <View style={styles.detailContent}>
              <Text style={styles.detailLabel}>Duration</Text>
              <Text style={styles.detailValue}>
                {formatDate(project.startDate)} - {formatDate(project.endDate)}
              </Text>
            </View>
          </View>

          <View style={styles.detailRow}>
            <View style={styles.detailIcon}>
              <Ionicons
                name="film-outline"
                size={18}
                color={Colors.primary}
              />
            </View>
            <View style={styles.detailContent}>
              <Text style={styles.detailLabel}>Shoot Dates</Text>
              <Text style={styles.detailValue}>{shootDatesStr}</Text>
            </View>
          </View>

          <View style={styles.detailRow}>
            <View style={styles.detailIcon}>
              <Ionicons
                name="location-outline"
                size={18}
                color={Colors.primary}
              />
            </View>
            <View style={styles.detailContent}>
              <Text style={styles.detailLabel}>Locations</Text>
              <Text style={styles.detailValue}>{locationsStr}</Text>
            </View>
          </View>

          {userRole === 'company' && (
            <View style={styles.detailRow}>
              <View style={styles.detailIcon}>
                <Ionicons
                  name="people-outline"
                  size={18}
                  color={Colors.primary}
                />
              </View>
              <View style={styles.detailContent}>
                <Text style={styles.detailLabel}>Project Assigned To</Text>
                <Text style={styles.detailValue}>
                  {assignedSubUsers.length
                    ? assignedSubUsers
                        .map((u) => u.email.split('@')[0] || u.email)
                        .join(', ')
                    : '--'}
                </Text>
              </View>
            </View>
          )}

          <View style={styles.detailRow}>
            <View style={styles.detailIcon}>
              <Ionicons
                name="cash-outline"
                size={18}
                color={Colors.primary}
              />
            </View>
            <View style={styles.detailContent}>
              <Text style={styles.detailLabel}>Budget Range</Text>
              <Text style={styles.detailValue}>{budgetStr}</Text>
            </View>
          </View>
        </Card>

        {/* Roles */}
        {project.roles && project.roles.length > 0 && (
          <Card style={styles.section}>
            <Text style={styles.sectionTitle}>Roles</Text>
            {project.roles.map((role) => (
              <View key={role.id} style={styles.roleRow}>
                <View style={styles.roleInfo}>
                  <Text style={styles.roleName}>{role.roleName}</Text>
                  <Text style={styles.roleQty}>Qty: {role.qty}</Text>
                </View>
                {(role.rateMin || role.rateMax) && (
                  <Text style={styles.roleRate}>
                    {formatPaise(role.rateMin)} - {formatPaise(role.rateMax)}
                  </Text>
                )}
              </View>
            ))}
          </Card>
        )}

        {/* Crew / Vendors */}
        {userRole === 'company' ? (
          <View style={styles.crewVendorsWrap}>
            {/* Crew */}
            <Card style={styles.section} glass={false}>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.cardTitle}>
                  Crew ({crewBookings.length})
                </Text>
                <TouchableOpacity
                  onPress={() =>
                    navigation.navigate('Search', {
                      screen: 'SearchMain',
                    })
                  }
                >
                  <Text style={styles.addLink}>+ Add Crew</Text>
                </TouchableOpacity>
              </View>

              {loadingBookings ? (
                <View style={styles.cardLoading}>
                  <ActivityIndicator size="small" color={Colors.primary} />
                </View>
              ) : crewBookings.length === 0 ? (
                <EmptyState
                  icon="people-outline"
                  title="No crew assigned"
                  subtitle="Search for crew"
                  actionLabel="Search for crew"
                  onAction={() => navigation.navigate('Search')}
                />
              ) : (
                <View style={styles.memberList}>
                  {crewBookings.map((b) => (
                    <View key={b.id} style={styles.memberRow}>
                      <Avatar
                        src={getMemberAvatar(b)}
                        name={getMemberName(b)}
                        size="md"
                      />
                      <View style={styles.memberInfo}>
                        <Text style={styles.memberName} numberOfLines={1}>
                          {getMemberName(b)}
                        </Text>
                        <Text style={styles.memberMeta} numberOfLines={1}>
                          {getRoleLabel(b)}
                          {b.rateOffered != null ? ` · ${formatPaise(b.rateOffered)}/day` : ''}
                        </Text>
                        {formatBookingShootMeta(b) ? (
                          <Text style={styles.memberSubMeta} numberOfLines={2}>
                            {formatBookingShootMeta(b)}
                          </Text>
                        ) : null}
                      </View>

                      <View style={styles.memberActions}>
                        {renderBookingStatusPill(b.status)}

                        <TouchableOpacity
                          style={styles.iconBtn}
                          onPress={() =>
                            b.target?.id &&
                            navigateToChatThread(navigation, {
                              userId: b.target.id,
                              displayName: getMemberName(b),
                              avatarUrl: getMemberAvatar(b),
                              role: b.target?.role,
                              companyName: b.target?.individualProfile?.displayName ?? b.target?.vendorProfile?.companyName,
                              projectId: projectId ?? project.id,
                              projectTitle: project.title,
                            })
                          }
                          activeOpacity={0.7}
                          disabled={!b.target?.id}
                        >
                          <Ionicons
                            name="chatbubble-outline"
                            size={18}
                            color={Colors.textTertiary}
                          />
                        </TouchableOpacity>

                        {b.status === 'locked' ? (
                          <TouchableOpacity
                            style={styles.iconBtn}
                            onPress={() => navigation.navigate('InvoicesList')}
                            activeOpacity={0.7}
                          >
                            <Ionicons
                              name="document-text-outline"
                              size={18}
                              color={Colors.textTertiary}
                            />
                          </TouchableOpacity>
                        ) : null}

                        {b.status !== 'locked' ? (
                          <TouchableOpacity
                            style={styles.iconBtn}
                            onPress={() => {
                              Alert.alert(
                                'Cancel booking',
                                `Cancel booking for ${getMemberName(b)}?`,
                                [
                                  { text: 'Keep', style: 'cancel' },
                                  {
                                    text: 'Cancel booking',
                                    style: 'destructive',
                                    onPress: () => handleCancelBooking(b.id),
                                  },
                                ],
                              );
                            }}
                            activeOpacity={0.7}
                            disabled={cancellingId === b.id}
                          >
                            {cancellingId === b.id ? (
                              <ActivityIndicator size="small" color={Colors.error} />
                            ) : (
                              <Ionicons
                                name="trash-outline"
                                size={18}
                                color={Colors.error}
                              />
                            )}
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </Card>

            {/* Vendors */}
            <Card style={styles.section} glass={false}>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.cardTitle}>
                  Vendors ({vendorBookings.length})
                </Text>
                <TouchableOpacity
                  onPress={() =>
                    navigation.navigate('Search', {
                      screen: 'SearchMain',
                    })
                  }
                >
                  <Text style={styles.addLink}>+ Add Vendor</Text>
                </TouchableOpacity>
              </View>

              {loadingBookings ? (
                <View style={styles.cardLoading}>
                  <ActivityIndicator size="small" color={Colors.primary} />
                </View>
              ) : vendorBookings.length === 0 ? (
                <EmptyState
                  icon="cube-outline"
                  title="No vendors assigned"
                  subtitle="Search for vendors"
                  actionLabel="Search for vendors"
                  onAction={() => navigation.navigate('Search')}
                />
              ) : (
                <View style={styles.memberList}>
                  {vendorBookings.map((b) => (
                    <View key={b.id} style={styles.memberRow}>
                      <Avatar
                        src={getMemberAvatar(b)}
                        name={getMemberName(b)}
                        size="md"
                      />
                      <View style={styles.memberInfo}>
                        <Text style={styles.memberName} numberOfLines={1}>
                          {getMemberName(b)}
                        </Text>
                        <Text style={styles.memberMeta} numberOfLines={1}>
                          {getRoleLabel(b)}
                          {b.rateOffered != null ? ` · ${formatPaise(b.rateOffered)}/day` : ''}
                        </Text>
                        {formatBookingShootMeta(b) ? (
                          <Text style={styles.memberSubMeta} numberOfLines={2}>
                            {formatBookingShootMeta(b)}
                          </Text>
                        ) : null}
                      </View>

                      <View style={styles.memberActions}>
                        {renderBookingStatusPill(b.status)}

                        <TouchableOpacity
                          style={styles.iconBtn}
                          onPress={() =>
                            b.target?.id &&
                            navigateToChatThread(navigation, {
                              userId: b.target.id,
                              displayName: getMemberName(b),
                              avatarUrl: getMemberAvatar(b),
                              role: b.target?.role,
                              companyName: b.target?.individualProfile?.displayName ?? b.target?.vendorProfile?.companyName,
                              projectId: projectId ?? project.id,
                              projectTitle: project.title,
                            })
                          }
                          activeOpacity={0.7}
                          disabled={!b.target?.id}
                        >
                          <Ionicons
                            name="chatbubble-outline"
                            size={18}
                            color={Colors.textTertiary}
                          />
                        </TouchableOpacity>

                        {b.status === 'locked' ? (
                          <TouchableOpacity
                            style={styles.iconBtn}
                            onPress={() => navigation.navigate('InvoicesList')}
                            activeOpacity={0.7}
                          >
                            <Ionicons
                              name="document-text-outline"
                              size={18}
                              color={Colors.textTertiary}
                            />
                          </TouchableOpacity>
                        ) : null}

                        {b.status !== 'locked' ? (
                          <TouchableOpacity
                            style={styles.iconBtn}
                            onPress={() => {
                              Alert.alert(
                                'Cancel booking',
                                `Cancel booking for ${getMemberName(b)}?`,
                                [
                                  { text: 'Keep', style: 'cancel' },
                                  {
                                    text: 'Cancel booking',
                                    style: 'destructive',
                                    onPress: () => handleCancelBooking(b.id),
                                  },
                                ],
                              );
                            }}
                            activeOpacity={0.7}
                            disabled={cancellingId === b.id}
                          >
                            {cancellingId === b.id ? (
                              <ActivityIndicator size="small" color={Colors.error} />
                            ) : (
                              <Ionicons
                                name="trash-outline"
                                size={18}
                                color={Colors.error}
                              />
                            )}
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </Card>
          </View>
        ) : null}

        {/* Delete Confirmation Modal */}
        <Modal
          visible={showDeleteModal}
          transparent
          animationType="fade"
          onRequestClose={() => setShowDeleteModal(false)}
        >
          <TouchableOpacity
            style={styles.modalBackdrop}
            activeOpacity={1}
            onPress={() => setShowDeleteModal(false)}
          >
            <TouchableOpacity activeOpacity={1} onPress={(e) => e.stopPropagation()}>
              <View style={styles.modalCard}>
                <View style={styles.modalIconRow}>
                  <View style={styles.modalIconCircle}>
                    <Ionicons name="trash-outline" size={24} color={Colors.error} />
                  </View>
                  <Text style={styles.modalTitle}>Delete project permanently?</Text>
                  <Text style={styles.modalDesc}>
                    This action cannot be undone. All bookings, crew assignments, and data associated with this project will be removed.
                  </Text>
                </View>
                <View style={styles.modalActions}>
                  <Button
                    title="Keep Project"
                    onPress={() => setShowDeleteModal(false)}
                    variant="outline"
                    fullWidth
                    disabled={deletingProject}
                  />
                  <Button
                    title={deletingProject ? 'Deleting...' : 'Delete Project'}
                    onPress={handleDeleteProject}
                    variant="danger"
                    fullWidth
                    loading={deletingProject}
                    style={{ marginTop: Spacing.sm }}
                  />
                </View>
              </View>
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>

        {/* Activate Confirmation Modal */}
        <Modal
          visible={showActivateModal}
          transparent
          animationType="fade"
          onRequestClose={() => setShowActivateModal(false)}
        >
          <TouchableOpacity
            style={styles.modalBackdrop}
            activeOpacity={1}
            onPress={() => setShowActivateModal(false)}
          >
            <TouchableOpacity activeOpacity={1} onPress={(e) => e.stopPropagation()}>
              <View style={styles.modalCard}>
                <View style={styles.modalIconRow}>
                  <View style={[styles.modalIconCircle, { backgroundColor: Colors.successLight }]}>
                    <Ionicons name="play" size={24} color={Colors.success} />
                  </View>
                  <Text style={styles.modalTitle}>Activate this project?</Text>
                  <Text style={styles.modalDesc}>
                    This will set the project status to "open" and make it visible for crew and vendor bookings.
                  </Text>
                </View>
                <View style={styles.modalActions}>
                  <Button
                    title="Cancel"
                    onPress={() => setShowActivateModal(false)}
                    variant="outline"
                    fullWidth
                    disabled={activatingProject}
                  />
                  <Button
                    title={activatingProject ? 'Activating...' : 'Activate Project'}
                    onPress={handleActivateProject}
                    variant="primary"
                    fullWidth
                    loading={activatingProject}
                    style={{ marginTop: Spacing.sm }}
                  />
                </View>
              </View>
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>

        {/* Complete Project Confirmation Modal */}
        <Modal
          visible={showCompleteModal}
          transparent
          animationType="fade"
          onRequestClose={() => setShowCompleteModal(false)}
        >
          <TouchableOpacity
            style={styles.modalBackdrop}
            activeOpacity={1}
            onPress={() => setShowCompleteModal(false)}
          >
            <TouchableOpacity activeOpacity={1} onPress={(e) => e.stopPropagation()}>
              <View style={styles.modalCard}>
                <View style={styles.modalIconRow}>
                  <View style={[styles.modalIconCircle, { backgroundColor: '#FEF3C7' }]}>
                    <Ionicons name="checkmark-circle" size={24} color="#D97706" />
                  </View>
                  <Text style={styles.modalTitle}>Complete project?</Text>
                  <Text style={styles.modalDesc}>
                    {project?.title ? `"${project.title}"` : 'This project'} will be marked as completed. All booked crew and vendors will be notified, and the project will move to your Past Projects.
                  </Text>
                  <Text style={styles.modalNote}>
                    Invoices can still be created and managed after completion.
                  </Text>
                </View>
                {completeError && (
                  <View style={styles.modalErrorBox}>
                    <Ionicons name="alert-circle" size={14} color={Colors.error} />
                    <Text style={styles.modalErrorText}>{completeError}</Text>
                  </View>
                )}
                <View style={styles.modalActions}>
                  <Button
                    title="Cancel"
                    onPress={() => setShowCompleteModal(false)}
                    variant="outline"
                    fullWidth
                    disabled={completingProject}
                  />
                  <Button
                    title={completingProject ? 'Completing...' : 'Mark as Complete'}
                    onPress={handleCompleteProject}
                    variant="primary"
                    fullWidth
                    loading={completingProject}
                    icon="checkmark-circle-outline"
                    style={{ marginTop: Spacing.sm, backgroundColor: '#D97706' }}
                  />
                </View>
              </View>
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.screenPadding,
    paddingVertical: Spacing.md,
  },
  headerTitle: {
    ...Typography.h3,
    color: Colors.text,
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
    padding: Spacing.screenPadding,
    paddingBottom: TAB_BAR_HEIGHT + Spacing.xxxl,
  },
  section: {
    marginBottom: Spacing.lg,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  projectTitle: {
    ...Typography.h2,
    color: Colors.text,
    flex: 1,
    marginRight: Spacing.sm,
  },
  productionHouse: {
    ...Typography.body,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
  },
  description: {
    ...Typography.body,
    color: Colors.text,
    marginTop: Spacing.md,
  },
  sectionTitle: {
    ...Typography.bodyBold,
    color: Colors.text,
    marginBottom: Spacing.md,
  },
  projectActions: {
    marginTop: Spacing.md,
  },
  crewVendorsWrap: {
    gap: Spacing.lg,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  cardTitle: {
    ...Typography.bodyBold,
    color: Colors.text,
  },
  addLink: {
    ...Typography.captionBold,
    color: Colors.primary,
  },
  cardLoading: {
    marginTop: Spacing.md,
    marginBottom: Spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberList: {
    gap: Spacing.sm,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Spacing.borderRadiusLg,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    backgroundColor: Colors.surface,
  },
  memberInfo: {
    flex: 1,
    minWidth: 0,
  },
  memberName: {
    ...Typography.small,
    color: Colors.text,
    fontWeight: '800',
  },
  memberMeta: {
    ...Typography.captionBold,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  memberSubMeta: {
    ...Typography.caption,
    color: Colors.textTertiary,
    marginTop: 2,
    lineHeight: 18,
  },
  memberActions: {
    alignItems: 'flex-end',
    gap: Spacing.xs,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: Spacing.borderRadiusLg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: Spacing.md,
  },
  detailIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  detailContent: {
    flex: 1,
  },
  detailLabel: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  detailValue: {
    ...Typography.bodyBold,
    color: Colors.text,
    marginTop: 2,
  },
  roleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  roleInfo: {
    flex: 1,
  },
  roleName: {
    ...Typography.bodyBold,
    color: Colors.text,
  },
  roleQty: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  roleRate: {
    ...Typography.caption,
    color: Colors.primary,
  },
  teamRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.lg,
  },
  teamLoading: {
    marginTop: Spacing.sm,
  },
  teamMember: {
    alignItems: 'center',
    width: 64,
  },
  teamName: {
    ...Typography.small,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
    textAlign: 'center',
  },
  actionsContainer: {
    marginTop: Spacing.md,
  },
  actionButton: {
    marginBottom: Spacing.md,
  },

  // Header actions
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  headerActionBtn: {
    width: 36,
    height: 36,
    borderRadius: Spacing.borderRadius,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Modals
  modalBackdrop: {
    flex: 1,
    backgroundColor: Colors.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xxl,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: Colors.surface,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.xl,
    ...Shadows.lg,
  },
  modalIconRow: {
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  modalIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.errorLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  modalTitle: {
    ...Typography.h3,
    color: Colors.text,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  modalDesc: {
    ...Typography.caption,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  modalNote: {
    ...Typography.small,
    color: Colors.textTertiary,
    textAlign: 'center',
    marginTop: Spacing.xs,
    fontStyle: 'italic',
  },
  modalErrorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: Spacing.borderRadius,
    padding: Spacing.sm,
    marginBottom: Spacing.md,
    gap: Spacing.xs,
  },
  modalErrorText: {
    ...Typography.small,
    color: '#B91C1C',
    flex: 1,
  },
  modalActions: {
    marginTop: Spacing.md,
  },

  // Complete Project Banner
  completeBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FCD34D',
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
    gap: Spacing.md,
  },
  completeBannerIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  completeBannerContent: {
    flex: 1,
  },
  completeBannerTitle: {
    ...Typography.bodyBold,
    color: '#78350F',
    marginBottom: 4,
  },
  completeBannerSubtitle: {
    ...Typography.small,
    color: '#92400E',
    lineHeight: 18,
  },
  completeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#D97706',
    borderRadius: Spacing.borderRadius,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    gap: Spacing.xs,
    flexShrink: 0,
  },
  completeButtonText: {
    ...Typography.captionBold,
    color: Colors.surface,
    fontSize: 12,
  },
});

export default ProjectDetailScreen;
