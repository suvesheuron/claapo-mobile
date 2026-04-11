import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  RefreshControl,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, Shadows } from '../../theme';
import Avatar from '../../components/ui/Avatar';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import { getCancelRequests, acceptCancellation, denyCancellation } from '../../api/endpoints/bookings';
import { formatPaise } from '../../utils/currency';
import type { BookingRequest } from '../../types/models';

export default function CancelRequestsScreen({ navigation }: any) {
  const [requests, setRequests] = useState<BookingRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actioning, setActioning] = useState<string | null>(null);

  const fetchRequests = useCallback(async () => {
    try {
      const data = await getCancelRequests();
      setRequests(data);
    } catch (error: any) {
      console.error('Failed to load cancellation requests:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchRequests();
    setRefreshing(false);
  }, [fetchRequests]);

  const handleApprove = async (bookingId: string) => {
    setActioning(bookingId);
    try {
      await acceptCancellation(bookingId);
      await fetchRequests();
      Alert.alert('Success', 'Cancellation approved');
    } catch (error: any) {
      Alert.alert('Error', error?.message || 'Failed to approve cancellation');
    } finally {
      setActioning(null);
    }
  };

  const handleDeny = async (bookingId: string) => {
    setActioning(bookingId);
    try {
      await denyCancellation(bookingId);
      await fetchRequests();
      Alert.alert('Denied', 'Booking remains active');
    } catch (error: any) {
      Alert.alert('Error', error?.message || 'Failed to deny cancellation');
    } finally {
      setActioning(null);
    }
  };

  const getRequesterName = (booking: BookingRequest) => {
    return (
      booking.target?.individualProfile?.displayName ??
      booking.target?.vendorProfile?.companyName ??
      booking.target?.email ??
      'Unknown'
    );
  };

  const getRequesterAvatar = (booking: BookingRequest) => {
    if (booking.target?.individualProfile?.avatarKey) {
      return booking.target.individualProfile.avatarKey;
    }
    if (booking.target?.vendorProfile?.logoKey) {
      return booking.target.vendorProfile.logoKey;
    }
    return undefined;
  };

  const renderRequestCard = ({ item }: { item: BookingRequest }) => {
    const projectName = item.project?.title ?? 'Unknown Project';
    const roleName = item.projectRole?.roleName ?? (item.target?.role === 'vendor' ? 'Vendor' : 'Crew');
    const reason = item.cancellationReason || 'No reason provided';

    return (
      <View style={styles.requestCard}>
        {/* Header */}
        <View style={styles.cardHeader}>
          <Avatar
            src={getRequesterAvatar(item)}
            name={getRequesterName(item)}
            size="md"
          />
          <View style={styles.headerInfo}>
            <Text style={styles.requesterName}>{getRequesterName(item)}</Text>
            <Text style={styles.roleText}>{roleName}</Text>
          </View>
          <Badge text="Cancel Requested" variant="warning" size="sm" />
        </View>

        {/* Project */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="briefcase-outline" size={16} color={Colors.primary} />
            <Text style={styles.projectName}>{projectName}</Text>
          </View>
        </View>

        {/* Rate */}
        {item.rateOffered && (
          <View style={styles.rateRow}>
            <Ionicons name="cash-outline" size={16} color={Colors.textTertiary} />
            <Text style={styles.rateText}>
              {formatPaise(item.rateOffered)}/day
            </Text>
          </View>
        )}

        {/* Reason */}
        <View style={styles.reasonContainer}>
          <Text style={styles.reasonLabel}>Reason:</Text>
          <Text style={styles.reasonText}>{reason}</Text>
        </View>

        {/* Shoot Dates */}
        {item.shootDates && item.shootDates.length > 0 && (
          <View style={styles.datesContainer}>
            <Ionicons name="calendar-outline" size={16} color={Colors.textTertiary} />
            <Text style={styles.datesText}>
              {item.shootDates
                .map((d) =>
                  new Date(d).toLocaleDateString('en-IN', {
                    month: 'short',
                    day: 'numeric',
                  })
                )
                .join(', ')}
            </Text>
          </View>
        )}

        {/* Actions */}
        <View style={styles.actionsRow}>
          <Button
            title="Deny - Keep Booked"
            onPress={() => handleDeny(item.id)}
            loading={actioning === item.id}
            variant="outline"
            size="sm"
            style={styles.actionButton}
            icon="close-circle-outline"
          />
          <Button
            title="Approve Cancellation"
            onPress={() => handleApprove(item.id)}
            loading={actioning === item.id}
            size="sm"
            style={styles.actionButton}
            icon="checkmark-circle-outline"
          />
        </View>
      </View>
    );
  };

  const renderEmpty = () => (
    <View style={styles.emptyState}>
      <Ionicons name="checkmark-circle-outline" size={64} color={Colors.textTertiary} />
      <Text style={styles.emptyTitle}>No cancellation requests</Text>
      <Text style={styles.emptySubtitle}>
        All bookings are running smoothly
      </Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} activeOpacity={0.7}>
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Cancellation Requests</Text>
        <View style={{ width: 24 }} />
      </View>

      {/* List */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>Loading requests...</Text>
        </View>
      ) : (
        <FlatList
          data={requests}
          keyExtractor={(item) => item.id}
          renderItem={renderRequestCard}
          ListEmptyComponent={renderEmpty}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={Colors.primary}
            />
          }
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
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
  listContent: {
    padding: Spacing.screenPadding,
    gap: Spacing.md,
  },
  requestCard: {
    backgroundColor: Colors.surface,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.lg,
    ...Shadows.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  headerInfo: {
    flex: 1,
    marginLeft: Spacing.md,
  },
  requesterName: {
    ...Typography.bodyBold,
    color: Colors.text,
    marginBottom: 2,
  },
  roleText: {
    ...Typography.small,
    color: Colors.textSecondary,
  },
  section: {
    marginBottom: Spacing.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  projectName: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '600',
  },
  rateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  rateText: {
    ...Typography.smallBold,
    color: Colors.primary,
  },
  reasonContainer: {
    marginBottom: Spacing.sm,
  },
  reasonLabel: {
    ...Typography.captionBold,
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
  },
  reasonText: {
    ...Typography.body,
    color: Colors.text,
    lineHeight: 20,
  },
  datesContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  datesText: {
    ...Typography.small,
    color: Colors.textSecondary,
    flex: 1,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  actionButton: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xxxl,
    gap: Spacing.md,
  },
  loadingText: {
    ...Typography.body,
    color: Colors.textSecondary,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xxxl,
    paddingHorizontal: Spacing.xxl,
  },
  emptyTitle: {
    ...Typography.h3,
    color: Colors.textSecondary,
    marginTop: Spacing.lg,
  },
  emptySubtitle: {
    ...Typography.body,
    color: Colors.textTertiary,
    marginTop: Spacing.sm,
    textAlign: 'center',
  },
});
