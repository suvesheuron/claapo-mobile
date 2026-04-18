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
import { Colors, Typography, Spacing } from '../../theme';
import { BookingRequest } from '../../types/models';
import { getPastBookings } from '../../api/endpoints/bookings';
import { formatPaise } from '../../utils/currency';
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

function formatDateRange(booking: BookingRequest): string {
  const dates = booking.shootDates;
  if (!dates || dates.length === 0) return '--';
  if (dates.length === 1) {
    return new Date(dates[0]).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }
  const sorted = [...dates].sort();
  const start = new Date(sorted[0]).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
  const end = new Date(sorted[sorted.length - 1]).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  return `${start} - ${end}`;
}

interface Props {
  navigation: any;
}

const PastProjectsScreen: React.FC<Props> = ({ navigation }) => {
  const [bookings, setBookings] = useState<BookingRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchPast = useCallback(async () => {
    try {
      setError(null);
      const data = await getPastBookings();
      setBookings(data);
    } catch (err: any) {
      setError(err?.message || 'Failed to load past projects.');
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    fetchPast().finally(() => setLoading(false));
  }, [fetchPast]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchPast();
    setRefreshing(false);
  }, [fetchPast]);

  const renderCard = ({ item }: { item: BookingRequest }) => {
    const name = getRequesterName(item);
    const avatar = getRequesterAvatar(item);
    const projectTitle = item.project?.title || 'Untitled Project';
    const isCancelled = item.status === 'cancelled';

    return (
      <Card
        style={styles.card}
        onPress={() =>
          navigation.navigate('ProjectDetail', {
            projectId: item.projectId,
            project: item.project,
          })
        }
      >
        <View style={styles.cardHeader}>
          <Avatar src={avatar} name={name} size="md" />
          <View style={styles.cardHeaderText}>
            <Text style={styles.projectTitle} numberOfLines={1}>
              {projectTitle}
            </Text>
            <Text style={styles.companyName} numberOfLines={1}>
              {name}
            </Text>
          </View>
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

          <View style={styles.infoRow}>
            <Ionicons
              name="cash-outline"
              size={16}
              color={Colors.textSecondary}
            />
            <Text style={styles.infoText}>
              {formatPaise(item.rateOffered)}
            </Text>
          </View>

          {item.projectRole && (
            <View style={styles.infoRow}>
              <Ionicons
                name="person-outline"
                size={16}
                color={Colors.textSecondary}
              />
              <Text style={styles.infoText}>
                {item.projectRole.roleName}
              </Text>
            </View>
          )}

          {item.shootLocations && item.shootLocations.length > 0 && (
            <View style={styles.infoRow}>
              <Ionicons
                name="location-outline"
                size={16}
                color={Colors.textSecondary}
              />
              <Text style={styles.infoText}>
                {item.shootLocations.join(', ')}
              </Text>
            </View>
          )}
        </View>

        {!isCancelled && (
          <TouchableOpacity
            style={styles.reviewButton}
            onPress={() =>
              navigation.navigate('BookingDetail', {
                bookingId: item.id,
                booking: item,
              })
            }
            activeOpacity={0.7}
          >
            <Ionicons name="star-outline" size={16} color={Colors.primary} />
            <Text style={styles.reviewButtonText}>Leave a Review</Text>
          </TouchableOpacity>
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
            fetchPast().finally(() => setLoading(false));
          }}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} activeOpacity={0.7}>
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.screenTitle}>Past Projects</Text>
        <View style={{ width: 24 }} />
      </View>

      <FlatList
        data={bookings}
        keyExtractor={(item) => item.id}
        renderItem={renderCard}
        contentContainerStyle={
          bookings.length === 0 ? styles.emptyContainer : styles.listContent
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
            icon="time-outline"
            title="No Past Projects"
            subtitle="Your completed and cancelled projects will appear here."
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.screenPadding,
    paddingVertical: Spacing.md,
  },
  screenTitle: {
    ...Typography.h3,
    color: Colors.text,
  },
  listContent: {
    paddingHorizontal: Spacing.screenPadding,
    paddingBottom: TAB_BAR_HEIGHT + Spacing.xxxl,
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
  projectTitle: {
    ...Typography.bodyBold,
    color: Colors.text,
  },
  companyName: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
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
  reviewButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Spacing.borderRadius,
    backgroundColor: Colors.primaryLight,
    gap: Spacing.xs,
  },
  reviewButtonText: {
    ...Typography.button,
    color: Colors.primary,
  },
});

export default PastProjectsScreen;
