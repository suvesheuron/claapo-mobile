import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
  StyleSheet,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, Shadows } from '../../theme';
import { BookingRequest } from '../../types/models';
import {
  getCancelRequests,
  acceptCancellation,
  denyCancellation,
} from '../../api/endpoints/bookings';
import Card from '../../components/ui/Card';
import StatusBadge from '../../components/ui/StatusBadge';
import Avatar from '../../components/ui/Avatar';
import EmptyState from '../../components/ui/EmptyState';
import { TAB_BAR_HEIGHT } from '../../navigation/tabConfig';

function getRequesterName(booking: BookingRequest): string {
  const user = booking.requester;
  if (!user) return 'Unknown';
  if (user.companyProfile) return user.companyProfile.companyName;
  if (user.vendorProfile) return user.vendorProfile.companyName;
  if (user.individualProfile) return user.individualProfile.displayName;
  return user.email;
}

function getRequesterAvatar(booking: BookingRequest): string | undefined {
  const user = booking.requester;
  if (!user) return undefined;
  if (user.companyProfile?.logoKey) return user.companyProfile.logoKey;
  if (user.vendorProfile?.logoKey) return user.vendorProfile.logoKey;
  if (user.individualProfile?.avatarKey)
    return user.individualProfile.avatarKey;
  return undefined;
}

interface Props {
  navigation: any;
}

const CancelRequestsScreen: React.FC<Props> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const [requests, setRequests] = useState<BookingRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const fetchRequests = useCallback(async () => {
    try {
      setError(null);
      const data = await getCancelRequests();
      setRequests(data);
    } catch (err: any) {
      setError(err?.message || 'Failed to load cancellation requests.');
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    fetchRequests().finally(() => setLoading(false));
  }, [fetchRequests]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchRequests();
    setRefreshing(false);
  }, [fetchRequests]);

  const handleAcceptCancel = useCallback(
    async (id: string) => {
      Alert.alert(
        'Accept Cancellation',
        'Are you sure you want to accept this cancellation request?',
        [
          { text: 'No', style: 'cancel' },
          {
            text: 'Yes, Accept',
            style: 'destructive',
            onPress: async () => {
              try {
                setActionLoading(id);
                await acceptCancellation(id);
                await fetchRequests();
              } catch (err: any) {
                Alert.alert(
                  'Error',
                  err?.message || 'Failed to accept cancellation.',
                );
              } finally {
                setActionLoading(null);
              }
            },
          },
        ],
      );
    },
    [fetchRequests],
  );

  const handleDenyCancel = useCallback(
    async (id: string) => {
      Alert.alert(
        'Deny Cancellation',
        'Are you sure you want to deny this cancellation request?',
        [
          { text: 'No', style: 'cancel' },
          {
            text: 'Yes, Deny',
            onPress: async () => {
              try {
                setActionLoading(id);
                await denyCancellation(id);
                await fetchRequests();
              } catch (err: any) {
                Alert.alert(
                  'Error',
                  err?.message || 'Failed to deny cancellation.',
                );
              } finally {
                setActionLoading(null);
              }
            },
          },
        ],
      );
    },
    [fetchRequests],
  );

  const renderCard = ({ item }: { item: BookingRequest }) => {
    const name = getRequesterName(item);
    const avatar = getRequesterAvatar(item);
    const projectTitle = item.project?.title || 'Untitled Project';
    const reason = item.cancelRequestReason || 'No reason provided';
    const isActionable = item.status === 'cancel_requested';
    const isProcessing = actionLoading === item.id;

    return (
      <Card style={styles.card}>
        <View style={styles.cardHeader}>
          <Avatar src={avatar} name={name} size="md" />
          <View style={styles.cardHeaderText}>
            <Text style={styles.requesterName} numberOfLines={1}>
              {name}
            </Text>
            <Text style={styles.projectTitle} numberOfLines={1}>
              {projectTitle}
            </Text>
          </View>
          <StatusBadge status={item.status} />
        </View>

        <View style={styles.cardBody}>
          <View style={styles.reasonContainer}>
            <Ionicons
              name="chatbubble-ellipses-outline"
              size={16}
              color={Colors.textSecondary}
            />
            <Text style={styles.reasonLabel}>Reason:</Text>
          </View>
          <Text style={styles.reasonText}>{reason}</Text>
        </View>

        {isActionable && (
          <View style={styles.actionRow}>
            <TouchableOpacity
              style={[styles.actionButton, styles.denyButton]}
              onPress={() => handleDenyCancel(item.id)}
              disabled={isProcessing}
              activeOpacity={0.7}
            >
              {isProcessing ? (
                <ActivityIndicator size="small" color={Colors.error} />
              ) : (
                <>
                  <Ionicons name="close-circle-outline" size={18} color={Colors.error} />
                  <Text style={styles.denyButtonText}>Deny Cancel</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionButton, styles.acceptButton]}
              onPress={() => handleAcceptCancel(item.id)}
              disabled={isProcessing}
              activeOpacity={0.7}
            >
              {isProcessing ? (
                <ActivityIndicator size="small" color={Colors.surface} />
              ) : (
                <>
                  <Ionicons name="checkmark-circle-outline" size={18} color={Colors.surface} />
                  <Text style={styles.acceptButtonText}>Accept Cancel</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}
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
            fetchRequests().finally(() => setLoading(false));
          }}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Text style={styles.screenTitle}>Cancellation Requests</Text>
      </View>

      <FlatList
        data={requests}
        keyExtractor={(item) => item.id}
        renderItem={renderCard}
        contentContainerStyle={
          requests.length === 0 ? styles.emptyContainer : [styles.listContent, { paddingBottom: TAB_BAR_HEIGHT + 90 + insets.bottom }]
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
            icon="close-circle-outline"
            title="No Cancellation Requests"
            subtitle="Cancellation requests from crew and vendors will appear here."
          />
        }
      />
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
  listContent: {
    paddingHorizontal: Spacing.screenPadding,
    paddingBottom: 90,
  },
  emptyContainer: {
    flexGrow: 1,
  },
  card: {
    marginBottom: Spacing.md,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  cardHeaderText: {
    flex: 1,
    marginLeft: Spacing.md,
    marginRight: Spacing.sm,
  },
  requesterName: {
    ...Typography.bodyBold,
    color: Colors.text,
  },
  projectTitle: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  cardBody: {
    marginBottom: Spacing.md,
  },
  reasonContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  reasonLabel: {
    ...Typography.captionBold,
    color: Colors.textSecondary,
    marginLeft: Spacing.sm,
  },
  reasonText: {
    ...Typography.body,
    color: Colors.text,
    paddingLeft: Spacing.xxl,
  },
  actionRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.sm,
    borderRadius: Spacing.borderRadius,
    gap: Spacing.xs,
  },
  denyButton: {
    backgroundColor: Colors.errorLight,
  },
  acceptButton: {
    backgroundColor: Colors.primary,
  },
  denyButtonText: {
    ...Typography.button,
    color: Colors.error,
  },
  acceptButtonText: {
    ...Typography.button,
    color: '#FFFFFF',
  },
});

export default CancelRequestsScreen;
