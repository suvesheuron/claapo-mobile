/**
 * EnhancedBookingCard - Premium booking card with better visual hierarchy
 * Aligned with modern design systems
 */
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, Shadows } from '../theme';
import Card from './ui/Card';
import Avatar from './ui/Avatar';
import { BookingRequest, BookingStatus } from '../types/models';
import { formatPaise } from '../utils/currency';

interface EnhancedBookingCardProps {
  booking: BookingRequest;
  isCompany?: boolean;
  onPress?: () => void;
  onAccept?: () => void;
  onDecline?: () => void;
  showActions?: boolean;
  loading?: boolean;
}

const STATUS_CONFIG: Record<BookingStatus, { gradient: string; label: string }> = {
  pending: { gradient: 'warning', label: 'Pending' },
  accepted: { gradient: 'success', label: 'Accepted' },
  locked: { gradient: 'brand', label: 'Locked' },
  completed: { gradient: 'success', label: 'Completed' },
  declined: { gradient: 'error', label: 'Declined' },
  cancelled: { gradient: 'default', label: 'Cancelled' },
  expired: { gradient: 'default', label: 'Expired' },
  cancel_requested: { gradient: 'warning', label: 'Cancel Requested' },
};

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

export default function EnhancedBookingCard({
  booking,
  isCompany = false,
  onPress,
  onAccept,
  onDecline,
  showActions = false,
  loading = false,
}: EnhancedBookingCardProps) {
  const status = (booking.status ?? 'pending') as BookingStatus;
  const statusConfig = STATUS_CONFIG[status] ?? STATUS_CONFIG.pending;
  
  const displayUser = isCompany
    ? booking.target ?? booking.requester
    : booking.requester ?? booking.target;
  const name = getUserName(displayUser);
  const avatar = getUserAvatar(displayUser);
  const projectTitle = booking.project?.title || 'Untitled Project';
  const equipmentName = booking.vendorEquipment?.name;

  return (
    <Card style={styles.card} onPress={onPress}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.avatarContainer}>
          <Avatar src={avatar} name={name} size="md" />
          <View style={styles.avatarRing} />
        </View>

        <View style={styles.headerText}>
          <Text style={styles.companyName} numberOfLines={1}>
            {name}
          </Text>
          <Text style={styles.projectTitle} numberOfLines={1}>
            {projectTitle}
          </Text>
        </View>

        <View style={[
          styles.statusBadge,
          statusConfig.gradient === 'warning' ? styles.statusBadge_warning :
          statusConfig.gradient === 'success' ? styles.statusBadge_success :
          statusConfig.gradient === 'brand' ? styles.statusBadge_brand :
          statusConfig.gradient === 'error' ? styles.statusBadge_error :
          styles.statusBadge_default
        ]}>
          <Text style={[
            styles.statusText,
            statusConfig.gradient === 'warning' ? styles.statusText_warning :
            statusConfig.gradient === 'success' ? styles.statusText_success :
            statusConfig.gradient === 'brand' ? styles.statusText_brand :
            statusConfig.gradient === 'error' ? styles.statusText_error :
            styles.statusText_default
          ]}>
            {statusConfig.label}
          </Text>
        </View>
      </View>

      {/* Details */}
      <View style={styles.detailsContainer}>
        <View style={styles.detailRow}>
          <View style={styles.detailIconContainer}>
            <Ionicons name="calendar-outline" size={14} color={Colors.primary} />
          </View>
          <Text style={styles.detailText}>{formatDateRange(booking)}</Text>
        </View>

        {booking.rateOffered && (
          <View style={styles.detailRow}>
            <View style={styles.detailIconContainer}>
              <Ionicons name="cash-outline" size={14} color={Colors.success} />
            </View>
            <Text style={styles.detailText}>{formatPaise(booking.rateOffered)}</Text>
          </View>
        )}

        {equipmentName && (
          <View style={styles.detailRow}>
            <View style={styles.detailIconContainer}>
              <Ionicons name="videocam-outline" size={14} color={Colors.info} />
            </View>
            <Text style={styles.detailText}>{equipmentName}</Text>
          </View>
        )}
      </View>

      {/* Actions */}
      {showActions && status === 'pending' && (
        <View style={styles.actionsContainer}>
          <View style={styles.actionDivider} />
          <View style={styles.actionButtons}>
            <TouchableOpacity
              style={styles.acceptButton}
              onPress={onAccept}
              disabled={loading}
            >
              <Ionicons name="checkmark" size={20} color={Colors.surface} />
              <Text style={styles.acceptButtonText}>Accept</Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={styles.declineButton}
              onPress={onDecline}
              disabled={loading}
            >
              <Ionicons name="close" size={20} color={Colors.error} />
              <Text style={styles.declineButtonText}>Decline</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: Spacing.md,
    ...Shadows.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  avatarContainer: {
    position: 'relative',
  },
  avatarRing: {
    position: 'absolute',
    top: -2,
    left: -2,
    right: -2,
    bottom: -2,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: Colors.primaryLight,
  },
  headerText: {
    flex: 1,
    marginLeft: Spacing.md,
    marginRight: Spacing.sm,
  },
  companyName: {
    ...Typography.bodyBold,
    color: Colors.text,
    fontSize: 16,
  },
  projectTitle: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
    fontSize: 13,
  },
  statusBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: Spacing.borderRadiusFull,
  },
  statusBadge_warning: {
    backgroundColor: Colors.warningLight,
    borderWidth: 1,
    borderColor: Colors.warning,
  },
  statusBadge_success: {
    backgroundColor: Colors.successLight,
    borderWidth: 1,
    borderColor: Colors.success,
  },
  statusBadge_brand: {
    backgroundColor: Colors.primaryLighter,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  statusBadge_error: {
    backgroundColor: Colors.errorLight,
    borderWidth: 1,
    borderColor: Colors.error,
  },
  statusBadge_default: {
    backgroundColor: Colors.borderLight,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
  },
  statusText_warning: {
    color: Colors.warning,
  },
  statusText_success: {
    color: Colors.success,
  },
  statusText_brand: {
    color: Colors.primary,
  },
  statusText_error: {
    color: Colors.error,
  },
  statusText_default: {
    color: Colors.textSecondary,
  },
  detailsContainer: {
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  detailIconContainer: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm,
  },
  detailText: {
    ...Typography.caption,
    color: Colors.text,
    fontSize: 13,
    flex: 1,
  },
  actionsContainer: {
    marginTop: Spacing.md,
  },
  actionDivider: {
    height: 1,
    backgroundColor: Colors.borderLight,
    marginBottom: Spacing.md,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  acceptButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.success,
    paddingVertical: Spacing.md,
    borderRadius: Spacing.borderRadius,
    gap: Spacing.xs,
  },
  acceptButtonText: {
    ...Typography.captionBold,
    color: Colors.surface,
    fontSize: 14,
  },
  declineButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surface,
    paddingVertical: Spacing.md,
    borderRadius: Spacing.borderRadius,
    borderWidth: 1,
    borderColor: Colors.error,
    gap: Spacing.xs,
  },
  declineButtonText: {
    ...Typography.captionBold,
    color: Colors.error,
    fontSize: 14,
  },
});
