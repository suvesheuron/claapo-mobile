import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing } from '../../theme';
import EmptyState from '../../components/ui/EmptyState';
import {
  getNotifications,
  markNotificationRead,
  markAllRead,
} from '../../api/endpoints/notifications';
import { getIncomingBookings, getOutgoingBookings } from '../../api/endpoints/bookings';
import { useAuthStore } from '../../stores/authStore';
import type { Notification } from '../../types/models';

const typeIcons: Record<string, keyof typeof Ionicons.glyphMap> = {
  booking: 'calendar-outline',
  booking_locked: 'lock-closed-outline',
  booking_accepted: 'checkmark-circle-outline',
  booking_declined: 'close-circle-outline',
  booking_request: 'mail-unread-outline',
  booking_counter_offer: 'swap-horizontal-outline',
  booking_cancelled: 'close-circle-outline',
  invoice: 'receipt-outline',
  message: 'chatbubble-outline',
  project: 'film-outline',
  cancel_requested: 'alert-circle-outline',
  cancel_accepted: 'checkmark-done-outline',
  cancel_denied: 'ban-outline',
  review: 'star-outline',
  system: 'information-circle-outline',
};

function getNotificationIcon(type: string): keyof typeof Ionicons.glyphMap {
  return typeIcons[type] ?? 'notifications-outline';
}

function formatTimeAgo(dateStr: string): string {
  const now = new Date();
  const date = new Date(dateStr);
  const diffMs = now.getTime() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  const diffHr = Math.floor(diffMs / 3600000);
  const diffDay = Math.floor(diffMs / 86400000);

  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHr < 24) return `${diffHr}h ago`;
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
  });
}

export default function NotificationsScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const userRole = useAuthStore((s) => s.user?.role);

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getNotifications();
      setNotifications(data);
    } catch (err: any) {
      setError(err?.message ?? 'Failed to load notifications');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const handleMarkRead = async (id: string) => {
    try {
      await markNotificationRead(id);
      setNotifications((prev) =>
        prev.map((n) =>
          n.id === id ? { ...n, readAt: new Date().toISOString() } : n,
        ),
      );
    } catch {
      // silently fail
    }
  };

  const handleOpenBookingFromNotification = async (item: Notification) => {
    const data = item.data ?? {};
    const bookingId = typeof (data as any).bookingId === 'string' ? (data as any).bookingId : null;
    if (!bookingId) return;

    try {
      const isCompany = userRole?.toString().toLowerCase() === 'company';
      const list = isCompany ? await getOutgoingBookings() : await getIncomingBookings();
      const booking = list.find((b) => b.id === bookingId);

      if (!booking) {
        // Fallback: at least take them to the bookings list.
        if (isCompany) navigation.navigate('BookingsList');
        else navigation.navigate('Bookings');
        return;
      }

      if (isCompany) {
        navigation.navigate('BookingDetail', { bookingId, booking });
      } else {
        navigation.navigate('Bookings', {
          screen: 'BookingDetail',
          params: { bookingId, booking },
        });
      }
    } catch {
      if (userRole?.toString().toLowerCase() === 'company') navigation.navigate('BookingsList');
      else navigation.navigate('Bookings');
    }
  };

  const handleNotificationPress = async (item: Notification) => {
    if (!item.readAt) {
      await handleMarkRead(item.id);
    }

    switch (item.type) {
      case 'booking_locked':
      case 'booking_accepted':
      case 'booking_counter_offer':
      case 'booking_declined':
      case 'booking_request':
      case 'booking_cancelled':
      case 'cancel_accepted':
      case 'cancel_denied':
        await handleOpenBookingFromNotification(item);
        return;
      case 'cancel_requested':
        // Companies see cancellation requests from crew/vendors
        if (userRole?.toString().toLowerCase() === 'company') {
          navigation.navigate('CancelRequests');
        } else {
          // For crew/vendors, navigate to their booking detail
          await handleOpenBookingFromNotification(item);
        }
        return;
      default:
        return;
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllRead();
      setNotifications((prev) =>
        prev.map((n) => ({
          ...n,
          readAt: n.readAt ?? new Date().toISOString(),
        })),
      );
    } catch {
      // silently fail
    }
  };

  const hasUnread = notifications.some((n) => !n.readAt);

  // Header is rendered inline above

  const renderItem = ({ item }: { item: Notification }) => {
    const isUnread = !item.readAt;
    return (
      <TouchableOpacity
        style={[styles.notificationItem, isUnread && styles.notificationUnread]}
        onPress={() => handleNotificationPress(item)}
        activeOpacity={0.7}
      >
        <View style={styles.iconContainer}>
          <Ionicons
            name={getNotificationIcon(item.type)}
            size={22}
            color={isUnread ? Colors.primary : Colors.textTertiary}
          />
        </View>
        <View style={styles.notificationContent}>
          <View style={styles.notificationHeader}>
            <Text
              style={[
                styles.notificationTitle,
                isUnread && styles.notificationTitleUnread,
              ]}
              numberOfLines={1}
            >
              {item.title}
            </Text>
            {isUnread && <View style={styles.unreadDot} />}
          </View>
          {item.body && (
            <Text style={styles.notificationBody} numberOfLines={2}>
              {item.body}
            </Text>
          )}
          <Text style={styles.notificationTime}>
            {formatTimeAgo(item.createdAt)}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} activeOpacity={0.7}>
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Notifications</Text>
        {hasUnread ? (
          <TouchableOpacity onPress={handleMarkAllRead} activeOpacity={0.7}>
            <Text style={styles.markAllText}>Mark all read</Text>
          </TouchableOpacity>
        ) : (
          <View style={{ width: 24 }} />
        )}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity onPress={fetchNotifications} style={styles.retryBtn}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : notifications.length === 0 ? (
        <EmptyState
          icon="notifications-outline"
          title="No notifications"
          subtitle="You're all caught up!"
        />
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.list, { paddingBottom: 90 + insets.bottom }]}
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
  markAllText: {
    ...Typography.captionBold,
    color: Colors.primary,
  },
  list: {
    paddingBottom: 90,
    // Will be overridden dynamically with insets.bottom in the component
  },
  headerBtn: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  headerBtnText: {
    ...Typography.captionBold,
    color: Colors.primary,
  },
  notificationItem: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.screenPadding,
    paddingVertical: Spacing.lg,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  notificationUnread: {
    backgroundColor: Colors.primaryLight,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  notificationContent: {
    flex: 1,
  },
  notificationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.xs,
  },
  notificationTitle: {
    ...Typography.bodyBold,
    color: Colors.text,
    flex: 1,
    marginRight: Spacing.sm,
  },
  notificationTitleUnread: {
    color: Colors.primary,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.primary,
  },
  notificationBody: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
  },
  notificationTime: {
    ...Typography.small,
    color: Colors.textTertiary,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    ...Typography.body,
    color: Colors.error,
    marginBottom: Spacing.md,
  },
  retryBtn: {
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
  },
  retryText: {
    ...Typography.bodyBold,
    color: Colors.primary,
  },
});
