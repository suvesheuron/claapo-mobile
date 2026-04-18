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
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, Shadows } from '../../theme';
import { BookingRequest, BookingStatus } from '../../types/models';
import {
  getIncomingBookings,
  getOutgoingBookings,
} from '../../api/endpoints/bookings';
import { formatPaise } from '../../utils/currency';
import Card from '../../components/ui/Card';
import StatusBadge from '../../components/ui/StatusBadge';
import Avatar from '../../components/ui/Avatar';
import EmptyState from '../../components/ui/EmptyState';
import { useAuthStore } from '../../stores/authStore';
import { TAB_BAR_HEIGHT } from '../../navigation/tabConfig';

type TabFilter = 'all' | 'pending' | 'accepted' | 'completed';

const TABS: { key: TabFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'completed', label: 'Completed' },
];

const tabStatusMap: Record<TabFilter, BookingStatus[] | null> = {
  all: null,
  pending: ['pending'],
  accepted: ['accepted', 'locked'],
  completed: ['completed'],
};

function getUserName(user: any): string {
  if (!user) return 'Unknown';
  if (user.companyProfile) return user.companyProfile.companyName;
  if (user.vendorProfile) return user.vendorProfile.companyName;
  if (user.individualProfile) return user.individualProfile.displayName;
  return user.email ?? 'Unknown';
}

function getUserAvatar(user: any): string | undefined {
  if (!user) return undefined;
  if (user.companyProfile?.logoKey) return user.companyProfile.logoKey;
  if (user.vendorProfile?.logoKey) return user.vendorProfile.logoKey;
  if (user.individualProfile?.avatarKey) return user.individualProfile.avatarKey;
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

const emptyMessages: Record<TabFilter, { title: string; subtitle: string }> = {
  all: {
    title: 'No Bookings Yet',
    subtitle: 'Your booking requests will appear here.',
  },
  pending: {
    title: 'No Pending Bookings',
    subtitle: 'You have no pending booking requests.',
  },
  accepted: {
    title: 'No Accepted Bookings',
    subtitle: 'Accepted bookings will show up here.',
  },
  completed: {
    title: 'No Completed Bookings',
    subtitle: 'Completed bookings will be listed here.',
  },
};

interface Props {
  navigation: any;
}

const BookingsListScreen: React.FC<Props> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<TabFilter>('all');
  const [bookings, setBookings] = useState<BookingRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const userRole = useAuthStore((s) => s.user?.role);

  const fetchBookings = useCallback(async () => {
    try {
      setError(null);
      if (!userRole) {
        setBookings([]);
        return;
      }
      const data =
        userRole?.toString().toLowerCase() === 'company'
          ? await getOutgoingBookings()
          : await getIncomingBookings();
      setBookings(data);
    } catch (err: any) {
      setError(err?.message || 'Failed to load bookings.');
    }
  }, [userRole]);

  useEffect(() => {
    setLoading(true);
    fetchBookings().finally(() => setLoading(false));
  }, [fetchBookings]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchBookings();
    setRefreshing(false);
  }, [fetchBookings]);

  const filteredBookings = bookings.filter((b) => {
    const statuses = tabStatusMap[activeTab];
    if (!statuses) return true;
    const normalizedStatus = (b.status ?? '')
      .toString()
      .toLowerCase()
      .trim() as BookingStatus;
    return statuses.includes(normalizedStatus);
  });

  const renderBookingCard = ({ item }: { item: BookingRequest }) => {
    const normalizedStatus = (item.status ?? '')
      .toString()
      .toLowerCase()
      .trim() as BookingStatus;
    const normalizedRole = userRole?.toString().toLowerCase();
    const displayUser =
      normalizedRole === 'company'
        ? item.target ?? item.requester
        : item.requester ?? item.target;
    const name = getUserName(displayUser);
    const avatar = getUserAvatar(displayUser);
    const projectTitle = item.project?.title || 'Untitled Project';
    const equipmentName = item.vendorEquipment?.name;

    return (
      <Card
        style={styles.card}
        onPress={() =>
          navigation.navigate('BookingDetail', { bookingId: item.id, booking: item })
        }
      >
        <View style={styles.cardHeader}>
          <Avatar src={avatar} name={name} size="md" />
          <View style={styles.cardHeaderText}>
            <Text style={styles.companyName} numberOfLines={1}>
              {name}
            </Text>
            <Text style={styles.projectTitle} numberOfLines={1}>
              {projectTitle}
            </Text>
          </View>
          <StatusBadge status={normalizedStatus} />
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

          {equipmentName && (
            <View style={styles.infoRow}>
              <Ionicons
                name="videocam-outline"
                size={16}
                color={Colors.textSecondary}
              />
              <Text style={styles.infoText}>{equipmentName}</Text>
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
            fetchBookings().finally(() => setLoading(false));
          }}
        />
      </SafeAreaView>
    );
  }

  const empty = emptyMessages[activeTab];

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Text style={styles.screenTitle}>Bookings</Text>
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
        data={filteredBookings}
        keyExtractor={(item) => item.id}
        renderItem={renderBookingCard}
        contentContainerStyle={
          filteredBookings.length === 0
            ? styles.emptyContainer
            : [styles.listContent, { paddingBottom: TAB_BAR_HEIGHT + 30 + insets.bottom }]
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
            icon="calendar-outline"
            title={empty.title}
            subtitle={empty.subtitle}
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
  tabBar: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.screenPadding,
    marginBottom: Spacing.md,
    gap: Spacing.sm,
  },
  tab: {
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    borderRadius: Spacing.borderRadiusFull,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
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
    color: Colors.surface,
  },
  listContent: {
    paddingBottom: 30,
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
  companyName: {
    ...Typography.bodyBold,
    color: Colors.text,
  },
  projectTitle: {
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
});

export default BookingsListScreen;
