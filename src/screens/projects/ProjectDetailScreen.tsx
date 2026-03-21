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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { Colors, Typography, Spacing } from '../../theme';
import { Project } from '../../types/models';
import { getProjectDetail } from '../../api/endpoints/projects';
import { formatPaise } from '../../utils/currency';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import StatusBadge from '../../components/ui/StatusBadge';
import Badge from '../../components/ui/Badge';
import Avatar from '../../components/ui/Avatar';
import EmptyState from '../../components/ui/EmptyState';
import { useAuthStore } from '../../stores/authStore';
import { getOutgoingBookings, lockBooking, cancelBooking } from '../../api/endpoints/bookings';
import type { BookingRequest } from '../../types/models';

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

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.allSettled([fetchProject(), fetchOutgoing()]);
    } finally {
      setRefreshing(false);
    }
  }, [fetchProject, fetchOutgoing]);

  // Refresh when coming back to this screen after accepting bookings elsewhere.
  useFocusEffect(
    useCallback(() => {
      fetchOutgoing();
      return () => {};
    }, [fetchOutgoing]),
  );

  if (!projectId && !projectParam) {
    if (navigation?.canGoBack?.()) navigation.goBack();
    return null;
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
    project.budgetMin || project.budgetMax
      ? `${formatPaise(project.budgetMin)} - ${formatPaise(project.budgetMax)}`
      : '--';

  const crewBookings = outgoingBookings.filter(
    (b) => b.target?.role === 'individual',
  );
  const vendorBookings = outgoingBookings.filter(
    (b) => b.target?.role === 'vendor',
  );
  const allLocked =
    outgoingBookings.length > 0 &&
    outgoingBookings.every((b) => b.status === 'locked');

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
      await Promise.all(
        accepted.map((b) =>
          lockBooking(b.id, {
            shootDates: project.shootDates,
            shootLocations: project.shootLocations,
          }),
        ),
      );
      await fetchOutgoing();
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

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Header with back button */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} activeOpacity={0.7}>
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Project Details</Text>
        <View style={{ width: 24 }} />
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
                            navigation.navigate('Chat', {
                              screen: 'ChatScreen',
                              params: {
                                userId: b.target?.id,
                                displayName: getMemberName(b),
                                avatarUrl: getMemberAvatar(b),
                              },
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
                            navigation.navigate('Chat', {
                              screen: 'ChatScreen',
                              params: {
                                userId: b.target?.id,
                                displayName: getMemberName(b),
                                avatarUrl: getMemberAvatar(b),
                              },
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
    paddingBottom: Spacing.xxxl,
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
});

export default ProjectDetailScreen;
