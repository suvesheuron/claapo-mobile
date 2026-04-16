import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, Shadows } from '../../theme';
import Avatar from '../../components/ui/Avatar';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import { getIncomingBookings, acceptBooking, declineBooking } from '../../api/endpoints/bookings';
import { formatPaise } from '../../utils/currency';
import type { BookingRequest } from '../../types/models';

type TabFilter = 'all' | 'pending' | 'accepted' | 'completed';

export default function IncomingBookingsScreen({ navigation }: any) {
  const [bookings, setBookings] = useState<BookingRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actioning, setActioning] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabFilter>('all');

  const fetchBookings = useCallback(async () => {
    try {
      const data = await getIncomingBookings();
      setBookings(data);
    } catch (error: any) {
      console.error('Failed to load bookings:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchBookings();
    setRefreshing(false);
  }, [fetchBookings]);

  const handleAccept = async (bookingId: string) => {
    setActioning(bookingId);
    try {
      await acceptBooking(bookingId);
      await fetchBookings();
    } catch (error: any) {
      console.error('Failed to accept booking:', error);
    } finally {
      setActioning(null);
    }
  };

  const handleDecline = async (bookingId: string) => {
    setActioning(bookingId);
    try {
      await declineBooking(bookingId);
      await fetchBookings();
    } catch (error: any) {
      console.error('Failed to decline booking:', error);
    } finally {
      setActioning(null);
    }
  };

  const filteredBookings = bookings.filter((b) => {
    if (activeTab === 'all') return true;
    if (activeTab === 'pending') return b.status === 'pending';
    if (activeTab === 'accepted') return ['accepted', 'locked'].includes(b.status);
    if (activeTab === 'completed') return b.status === 'completed';
    return true;
  });

  const formatDateRange = (dates: string[] | undefined) => {
    if (!dates || dates.length === 0) return '';
    const formatted = dates.map((d) =>
      new Date(d).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })
    );
    return formatted.join(', ');
  };

  const getStatusBadge = (status: string) => {
    const s = status.toLowerCase();
    if (s === 'locked') return <Badge text="Locked" variant="success" size="sm" />;
    if (s === 'accepted') return <Badge text="Accepted" variant="info" size="sm" />;
    if (s === 'pending') return <Badge text="Pending" variant="warning" size="sm" />;
    if (s === 'declined') return <Badge text="Declined" variant="error" size="sm" />;
    if (s === 'completed') return <Badge text="Completed" variant="success" size="sm" />;
    return <Badge text={status} variant="neutral" size="sm" />;
  };

  const renderBookingCard = ({ item }: { item: BookingRequest }) => {
    const companyName =
      item.requester?.companyProfile?.companyName ??
      item.requester?.email ??
      'Unknown Company';

    const projectName = item.project?.title ?? 'Unknown Project';
    const shootDatesStr = formatDateRange(item.shootDates);
    const locationsStr = item.shootLocations?.join(', ') ?? '';
    const equipmentName = item.vendorEquipment?.name;

    return (
      <View style={styles.bookingCard}>
        {/* Header */}
        <View style={styles.cardHeader}>
          <Avatar
            src={item.requester?.companyProfile?.logoKey ?? undefined}
            name={companyName || 'Unknown'}
            size="sm"
          />
          <View style={styles.headerInfo}>
            <Text style={styles.companyName}>{companyName}</Text>
            <Text style={styles.timeAgo}>
              {item.createdAt
                ? getTimeAgo(new Date(item.createdAt))
                : ''}
            </Text>
          </View>
          {getStatusBadge(item.status)}
        </View>

        {/* Project */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="briefcase-outline" size={16} color={Colors.primary} />
            <Text style={styles.projectName}>{projectName}</Text>
          </View>
        </View>

        {/* Dates & Locations */}
        {(shootDatesStr || locationsStr) && (
          <View style={styles.detailsSection}>
            {shootDatesStr && (
              <View style={styles.detailRow}>
                <Ionicons name="calendar-outline" size={16} color={Colors.textTertiary} />
                <Text style={styles.detailText}>{shootDatesStr}</Text>
              </View>
            )}
            {locationsStr && (
              <View style={styles.detailRow}>
                <Ionicons name="location-outline" size={16} color={Colors.textTertiary} />
                <Text style={styles.detailText}>{locationsStr}</Text>
              </View>
            )}
          </View>
        )}

        {/* Rate & Equipment */}
        <View style={styles.rateEquipment}>
          {item.rateOffered && (
            <View style={styles.rateRow}>
              <Ionicons name="cash-outline" size={16} color={Colors.textTertiary} />
              <Text style={styles.rateText}>
                {formatPaise(item.rateOffered)}/day
              </Text>
            </View>
          )}
          {equipmentName && (
            <View style={styles.equipmentRow}>
              <Ionicons name="cube-outline" size={16} color={Colors.textTertiary} />
              <Text style={styles.equipmentText}>{equipmentName}</Text>
            </View>
          )}
        </View>

        {/* Message */}
        {item.message && (
          <View style={styles.messageContainer}>
            <Ionicons name="chatbubble-outline" size={16} color={Colors.textTertiary} />
            <Text style={styles.messageText}>{item.message}</Text>
          </View>
        )}

        {/* Actions */}
        {item.status === 'pending' && (
          <View style={styles.actionsRow}>
            <Button
              title="Decline"
              onPress={() => handleDecline(item.id)}
              loading={actioning === item.id}
              variant="outline"
              size="sm"
              style={styles.actionButton}
            />
            <Button
              title="Accept"
              onPress={() => handleAccept(item.id)}
              loading={actioning === item.id}
              size="sm"
              style={styles.actionButton}
            />
          </View>
        )}

        {/* View Details Button */}
        <TouchableOpacity
          style={styles.viewDetailsBtn}
          onPress={() =>
            navigation.navigate('BookingDetail', { bookingId: item.id })
          }
        >
          <Text style={styles.viewDetailsText}>View Details</Text>
          <Ionicons name="chevron-forward" size={16} color={Colors.primary} />
        </TouchableOpacity>
      </View>
    );
  };

  const renderEmpty = () => (
    <View style={styles.emptyState}>
      <Ionicons name="calendar-outline" size={64} color={Colors.textTertiary} />
      <Text style={styles.emptyTitle}>No bookings yet</Text>
      <Text style={styles.emptySubtitle}>
        Booking requests from companies will appear here
      </Text>
    </View>
  );

  const renderHeader = () => (
    <View style={styles.tabsContainer}>
      {(['all', 'pending', 'accepted', 'completed'] as TabFilter[]).map((tab) => (
        <TouchableOpacity
          key={tab}
          style={[
            styles.tabButton,
            activeTab === tab && styles.tabButtonActive,
          ]}
          onPress={() => setActiveTab(tab)}
        >
          <Text
            style={[
              styles.tabText,
              activeTab === tab && styles.tabTextActive,
            ]}
          >
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} activeOpacity={0.7}>
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Bookings</Text>
        <View style={{ width: 24 }} />
      </View>

      {/* Tabs */}
      {renderHeader()}

      {/* Bookings List */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>Loading bookings...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredBookings}
          keyExtractor={(item) => item.id}
          renderItem={renderBookingCard}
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

function getTimeAgo(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffHours < 1) return 'Just now';
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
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
  tabsContainer: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.screenPadding,
    paddingBottom: Spacing.md,
    gap: Spacing.sm,
  },
  tabButton: {
    flex: 1,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
    borderRadius: Spacing.borderRadius,
    backgroundColor: Colors.surface,
  },
  tabButtonActive: {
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
    padding: Spacing.screenPadding,
    gap: Spacing.md,
  },
  bookingCard: {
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
  companyName: {
    ...Typography.bodyBold,
    color: Colors.text,
    marginBottom: 2,
  },
  timeAgo: {
    ...Typography.small,
    color: Colors.textTertiary,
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
  detailsSection: {
    marginBottom: Spacing.sm,
    gap: Spacing.xs,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  detailText: {
    ...Typography.small,
    color: Colors.textSecondary,
    flex: 1,
  },
  rateEquipment: {
    marginBottom: Spacing.sm,
    gap: Spacing.xs,
  },
  rateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  rateText: {
    ...Typography.smallBold,
    color: Colors.primary,
  },
  equipmentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  equipmentText: {
    ...Typography.small,
    color: Colors.textSecondary,
    flex: 1,
  },
  messageContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    backgroundColor: Colors.primaryLight,
    padding: Spacing.md,
    borderRadius: Spacing.borderRadius,
    marginBottom: Spacing.md,
  },
  messageText: {
    ...Typography.small,
    color: Colors.text,
    flex: 1,
    lineHeight: 20,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  actionButton: {
    flex: 1,
  },
  viewDetailsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.md,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
    gap: Spacing.xs,
  },
  viewDetailsText: {
    ...Typography.bodyBold,
    color: Colors.primary,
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
