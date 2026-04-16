/**
 * DateDetailModal - Shows booking details, chat, and actions for a selected date
 * Aligned with web frontend's AvailabilityDateDetailModal and VendorCalendarDayPanel
 */
import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
  Linking,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, Shadows } from '../theme';
import Button from './ui/Button';
import { formatPaise } from '../utils/currency';
import type { BookingWithDetails, SlotStatus } from '../types/models';

interface Slot {
  date: string;
  status: SlotStatus;
  notes?: string | null;
}

interface DateDetailModalProps {
  visible: boolean;
  onClose: () => void;
  selectedDate: string | null;
  slot?: Slot;
  booking?: BookingWithDetails;
  isCompany: boolean;
  onBlock?: (reason: string) => Promise<void>;
  onUnblock?: () => Promise<void>;
  onRequestCancel?: (booking: BookingWithDetails) => void;
  onOpenChat?: (
    userId: string,
    userName: string,
    context?: { projectId?: string; projectTitle?: string },
  ) => void;
  onViewInvoice?: (invoiceId: string) => void;
  onCreateInvoice?: (booking: BookingWithDetails) => void;
  onViewInvoicesForDate?: (date: string) => void;
}

const STATUS_LABELS: Record<SlotStatus, string> = {
  available: 'Available',
  booked: 'Ongoing',
  past_work: 'Completed',
  blocked: 'Unavailable',
};

const STATUS_COLORS: Record<SlotStatus, { bg: string; text: string }> = {
  available: { bg: '#D1FAE5', text: '#065F46' },      // Green
  booked: { bg: '#FEF3C7', text: '#92400E' },         // Yellow (Ongoing)
  past_work: { bg: '#BFDBFE', text: '#1E40AF' },      // Blue (Completed)
  blocked: { bg: '#FECACA', text: '#991B1B' },        // Red (Unavailable)
};

const BLOCK_REASONS = [
  'Personal',
  'Already booked externally',
  'Not available',
  'Traveling',
  'Other',
];

export default function DateDetailModal({
  visible,
  onClose,
  selectedDate,
  slot,
  booking,
  isCompany,
  onBlock,
  onUnblock,
  onRequestCancel,
  onOpenChat,
  onViewInvoice,
  onCreateInvoice,
  onViewInvoicesForDate,
}: DateDetailModalProps) {
  const [blockMode, setBlockMode] = useState(false);
  const [blockReason, setBlockReason] = useState(BLOCK_REASONS[0]);
  const [blockOther, setBlockOther] = useState('');
  const [blocking, setBlocking] = useState(false);

  const handleBlock = async () => {
    if (!onBlock) return;
    const reason = blockReason === 'Other' ? blockOther.trim() : blockReason;
    if (!reason) return;

    setBlocking(true);
    try {
      await onBlock(reason);
      setBlockMode(false);
      setBlockOther('');
      onClose();
    } catch (err: any) {
      Alert.alert('Error', err.message ?? 'Failed to block date');
    } finally {
      setBlocking(false);
    }
  };

  const handleUnblock = async () => {
    if (!onUnblock) return;
    setBlocking(true);
    try {
      await onUnblock();
      onClose();
    } catch (err: any) {
      Alert.alert('Error', err.message ?? 'Failed to unblock date');
    } finally {
      setBlocking(false);
    }
  };

  const handleCancelRequest = () => {
    if (!booking || !onRequestCancel) return;
    Alert.alert(
      'Request Cancellation',
      `Are you sure you want to request cancellation for "${booking.projectTitle}"?`,
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Yes, Request',
          style: 'destructive',
          onPress: () => {
            onRequestCancel(booking);
            onClose();
          },
        },
      ]
    );
  };

  const openUrl = (url: string) => {
    Linking.openURL(url).catch(() => {
      Alert.alert('Error', 'Could not open link');
    });
  };

  if (!visible || !selectedDate) return null;

  const title = new Date(selectedDate + 'T00:00:00').toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const effectiveStatus: SlotStatus = slot?.status ?? 'available';
  const statusColor = STATUS_COLORS[effectiveStatus];

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modalContent}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <Text style={styles.dateLabel}>Selected Day</Text>
              <Text style={styles.dateTitle}>{title}</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={24} color={Colors.text} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
            {/* Status Badge */}
            <View style={[styles.statusBadge, { backgroundColor: statusColor.bg }]}>
              <Text style={[styles.statusText, { color: statusColor.text }]}>
                {STATUS_LABELS[effectiveStatus]}
              </Text>
            </View>

            {/* Booking Details */}
            {booking && (
              <View style={styles.bookingSection}>
                <View style={styles.sectionHeader}>
                  <Ionicons name="briefcase-outline" size={20} color={Colors.primary} />
                  <Text style={styles.sectionTitle}>Booking Details</Text>
                </View>

                <View style={styles.bookingCard}>
                  <View style={styles.bookingRow}>
                    <Text style={styles.bookingLabel}>Project:</Text>
                    <Text style={styles.bookingValue}>{booking.projectTitle}</Text>
                  </View>

                  <View style={styles.bookingRow}>
                    <Text style={styles.bookingLabel}>
                      {isCompany ? 'Crew/Vendor:' : 'Company:'}
                    </Text>
                    <Text style={styles.bookingValue}>
                      {isCompany ? booking.targetDisplayName : booking.companyName}
                    </Text>
                  </View>

                  {booking.roleName && (
                    <View style={styles.bookingRow}>
                      <Text style={styles.bookingLabel}>Role:</Text>
                      <Text style={styles.bookingValue}>{booking.roleName}</Text>
                    </View>
                  )}

                  {booking.rateOffered && (
                    <View style={styles.bookingRow}>
                      <Text style={styles.bookingLabel}>Rate:</Text>
                      <Text style={styles.bookingValue}>
                        {formatPaise(booking.rateOffered)}
                      </Text>
                    </View>
                  )}

                  {booking.shootDates && booking.shootDates.length > 0 && (
                    <View style={styles.bookingRow}>
                      <Text style={styles.bookingLabel}>Dates:</Text>
                      <Text style={styles.bookingValue}>
                        {booking.shootDates.length} day(s)
                      </Text>
                    </View>
                  )}

                  {booking.shootLocations && booking.shootLocations.length > 0 && (
                    <View style={styles.bookingRow}>
                      <Text style={styles.bookingLabel}>Locations:</Text>
                      <Text style={styles.bookingValue}>
                        {booking.shootLocations.join(', ')}
                      </Text>
                    </View>
                  )}

                  {booking.message && (
                    <View style={styles.bookingMessage}>
                      <Text style={styles.bookingMessageLabel}>Message:</Text>
                      <Text style={styles.bookingMessageText}>{booking.message}</Text>
                    </View>
                  )}
                </View>

                {/* Action Buttons */}
                <View style={styles.actionButtons}>
                  {onOpenChat && (
                    <TouchableOpacity
                      style={styles.actionButton}
                      onPress={() =>
                        onOpenChat(
                          isCompany ? booking.targetUserId : booking.companyUserId,
                          isCompany ? booking.targetDisplayName : booking.companyName,
                          { projectId: booking.projectId, projectTitle: booking.projectTitle },
                        )
                      }
                    >
                      <Ionicons name="chatbubbles-outline" size={20} color={Colors.primary} />
                      <Text style={styles.actionButtonText}>Chat</Text>
                    </TouchableOpacity>
                  )}

                  {booking.invoiceId && onViewInvoice ? (
                    <TouchableOpacity
                      style={styles.actionButton}
                      onPress={() => onViewInvoice(booking.invoiceId!)}
                    >
                      <Ionicons name="document-text-outline" size={20} color={Colors.success} />
                      <Text style={[styles.actionButtonText, { color: Colors.success }]}>
                        View Invoice
                      </Text>
                    </TouchableOpacity>
                  ) : onCreateInvoice && !isCompany ? (
                    <TouchableOpacity
                      style={styles.actionButton}
                      onPress={() => onCreateInvoice(booking)}
                    >
                      <Ionicons name="add-circle-outline" size={20} color={Colors.success} />
                      <Text style={[styles.actionButtonText, { color: Colors.success }]}>
                        Create Invoice
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>

                {/* Cancel Request */}
                {!isCompany &&
                  onRequestCancel &&
                  (booking.status === 'accepted' || booking.status === 'locked') && (
                    <TouchableOpacity
                      style={styles.cancelButton}
                      onPress={handleCancelRequest}
                    >
                      <Ionicons name="close-circle-outline" size={20} color={Colors.error} />
                      <Text style={styles.cancelButtonText}>Request Cancellation</Text>
                    </TouchableOpacity>
                  )}
              </View>
            )}

            {/* Block Note */}
            {effectiveStatus === 'blocked' && slot?.notes && !booking && (
              <View style={styles.noteSection}>
                <Text style={styles.noteLabel}>Block Note</Text>
                <View style={styles.noteCard}>
                  <Text style={styles.noteText}>{slot.notes}</Text>
                </View>
              </View>
            )}

            {/* Blocked - Unblock Button */}
            {effectiveStatus === 'blocked' && !booking && onUnblock && (
              <Button
                title={blocking ? 'Saving…' : 'Mark as Available'}
                onPress={handleUnblock}
                disabled={blocking}
                fullWidth
              />
            )}

            {/* Available - Block Button */}
            {effectiveStatus === 'available' && !booking && onBlock && !blockMode && (
              <>
                <Text style={styles.availableText}>Open for booking requests.</Text>
                <Button
                  title="Block this Date"
                  onPress={() => setBlockMode(true)}
                  variant="secondary"
                  fullWidth
                />
              </>
            )}

            {/* Block Mode */}
            {effectiveStatus === 'available' && !booking && onBlock && blockMode && (
              <View style={styles.blockSection}>
                <Text style={styles.blockTitle}>Why are you blocking?</Text>
                <View style={styles.reasonList}>
                  {BLOCK_REASONS.map((reason) => (
                    <TouchableOpacity
                      key={reason}
                      style={[
                        styles.reasonButton,
                        blockReason === reason && styles.reasonButtonActive,
                      ]}
                      onPress={() => setBlockReason(reason)}
                    >
                      <View
                        style={[
                          styles.reasonRadio,
                          blockReason === reason && styles.reasonRadioActive,
                        ]}
                      />
                      <Text
                        style={[
                          styles.reasonText,
                          blockReason === reason && styles.reasonTextActive,
                        ]}
                      >
                        {reason}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {blockReason === 'Other' && (
                  <View style={styles.otherInput}>
                    <Text style={styles.otherLabel}>Describe your reason:</Text>
                    <TouchableOpacity style={styles.inputPlaceholder}>
                      <Text style={styles.inputPlaceholderText}>
                        {blockOther || 'Enter custom reason...'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}

                <View style={styles.blockActions}>
                  <Button
                    title={blocking ? 'Saving…' : 'Confirm Block'}
                    onPress={handleBlock}
                    disabled={blocking}
                    style={{ flex: 1 }}
                  />
                  <View style={styles.blockActionSpacer} />
                  <Button
                    title="Cancel"
                    onPress={() => {
                      setBlockMode(false);
                      setBlockOther('');
                    }}
                    variant="secondary"
                    disabled={blocking}
                    style={{ flex: 1 }}
                  />
                </View>
              </View>
            )}

            {/* Invoices Link */}
            {onViewInvoicesForDate && selectedDate && (
              <TouchableOpacity
                style={styles.invoicesButton}
                onPress={() => onViewInvoicesForDate(selectedDate)}
                activeOpacity={0.7}
              >
                <Ionicons name="document-text-outline" size={18} color={Colors.primary} />
                <Text style={styles.invoicesButtonText}>View Invoices for This Date</Text>
                <Ionicons name="chevron-forward" size={16} color={Colors.primary} />
              </TouchableOpacity>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '85%',
    ...Shadows.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  headerLeft: {
    flex: 1,
  },
  dateLabel: {
    ...Typography.small,
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    fontWeight: '600',
  },
  dateTitle: {
    ...Typography.h3,
    color: Colors.text,
    marginTop: 2,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.surfaceMuted,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scroll: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.lg,
  },
  statusBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: Spacing.borderRadiusFull,
    marginBottom: Spacing.lg,
  },
  statusText: {
    ...Typography.captionBold,
  },
  bookingSection: {
    marginBottom: Spacing.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  sectionTitle: {
    ...Typography.captionBold,
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  bookingCard: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
  },
  bookingRow: {
    flexDirection: 'row',
    marginBottom: Spacing.sm,
  },
  bookingLabel: {
    ...Typography.caption,
    color: Colors.textTertiary,
    width: 90,
  },
  bookingValue: {
    ...Typography.caption,
    color: Colors.text,
    flex: 1,
    fontWeight: '500',
  },
  bookingMessage: {
    marginTop: Spacing.sm,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  bookingMessageLabel: {
    ...Typography.small,
    color: Colors.textTertiary,
    marginBottom: Spacing.xs,
  },
  bookingMessageText: {
    ...Typography.caption,
    color: Colors.text,
    lineHeight: 18,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.primaryLight,
    borderRadius: Spacing.borderRadius,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  actionButtonText: {
    ...Typography.captionBold,
    color: Colors.primary,
  },
  cancelButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.warningLight,
    borderRadius: Spacing.borderRadius,
    borderWidth: 1,
    borderColor: Colors.warning,
  },
  cancelButtonText: {
    ...Typography.captionBold,
    color: Colors.warning,
  },
  noteSection: {
    marginBottom: Spacing.lg,
  },
  noteLabel: {
    ...Typography.captionBold,
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: Spacing.sm,
  },
  noteCard: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Spacing.borderRadius,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  noteText: {
    ...Typography.caption,
    color: Colors.text,
    lineHeight: 18,
  },
  availableText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginBottom: Spacing.md,
  },
  blockSection: {
    marginBottom: Spacing.lg,
  },
  blockTitle: {
    ...Typography.captionBold,
    color: Colors.text,
    marginBottom: Spacing.md,
  },
  reasonList: {
    gap: Spacing.xs,
    marginBottom: Spacing.md,
  },
  reasonButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: Spacing.borderRadius,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  reasonButtonActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight,
  },
  reasonRadio: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: Colors.textTertiary,
  },
  reasonRadioActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primary,
  },
  reasonText: {
    ...Typography.caption,
    color: Colors.text,
  },
  reasonTextActive: {
    color: Colors.primary,
    fontWeight: '600',
  },
  otherInput: {
    marginBottom: Spacing.md,
  },
  otherLabel: {
    ...Typography.small,
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
  },
  inputPlaceholder: {
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    borderRadius: Spacing.borderRadius,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  inputPlaceholderText: {
    ...Typography.caption,
    color: Colors.textTertiary,
  },
  blockActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  blockActionSpacer: {
    width: Spacing.sm,
  },
  footer: {
    marginTop: Spacing.md,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
    alignItems: 'center',
  },
  footerText: {
    ...Typography.small,
    color: Colors.textSecondary,
  },
  invoicesButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.md,
    marginTop: Spacing.md,
    borderRadius: Spacing.borderRadius,
    backgroundColor: Colors.primaryLight,
    borderWidth: 1,
    borderColor: Colors.primary + '30',
  },
  invoicesButtonText: {
    ...Typography.captionBold,
    color: Colors.primary,
    fontWeight: '600',
  },
});
