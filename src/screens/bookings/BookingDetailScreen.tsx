import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  Alert,
  Modal,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, Shadows } from '../../theme';
import { BookingRequest, BookingStatus } from '../../types/models';
import {
  acceptBooking,
  declineBooking,
  counterOffer,
  requestCancellation,
  lockBooking,
} from '../../api/endpoints/bookings';
import { formatPaise } from '../../utils/currency';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import StatusBadge from '../../components/ui/StatusBadge';
import Avatar from '../../components/ui/Avatar';
import ReviewForm from '../../components/booking/ReviewForm';
import { useAuthStore } from '../../stores/authStore';
import DateTimePicker from '@react-native-community/datetimepicker';
import { navigateToChatThread } from '../../navigation/chatNavigation';
import { TAB_BAR_HEIGHT } from '../../navigation/tabConfig';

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

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function toYMD(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

interface Props {
  route: any;
  navigation: any;
}

const BookingDetailScreen: React.FC<Props> = ({ route, navigation }) => {
  const bookingParam = route.params?.booking as BookingRequest | undefined;
  const [booking, setBooking] = useState<BookingRequest | null>(
    bookingParam || null,
  );
  const [loading, setLoading] = useState(false);

  // Counter offer modal
  const [counterVisible, setCounterVisible] = useState(false);
  const [counterRate, setCounterRate] = useState('');
  const [counterMessage, setCounterMessage] = useState('');
  const [counterLoading, setCounterLoading] = useState(false);

  // Review modal
  const [reviewVisible, setReviewVisible] = useState(false);

  // Action loading states
  const [acceptLoading, setAcceptLoading] = useState(false);
  const [declineLoading, setDeclineLoading] = useState(false);
  const [cancelLoading, setCancelLoading] = useState(false);
  const [lockLoading, setLockLoading] = useState(false);
  const [lockVisible, setLockVisible] = useState(false);
  const [lockShootDates, setLockShootDates] = useState<string[]>([]);
  const [lockShootLocations, setLockShootLocations] = useState('');
  const [shootDatePickerVisible, setShootDatePickerVisible] = useState(false);

  const authUser = useAuthStore((s) => s.user);
  const userRole = authUser?.role;
  const isCompany = userRole?.toString().toLowerCase() === 'company';

  // Avoid navigation side-effects during render (prevents RN warning/error).
  useEffect(() => {
    if (!bookingParam && !booking) {
      if (navigation?.canGoBack?.()) navigation.goBack();
    }
  }, [bookingParam, booking, navigation]);

  if (!bookingParam && !booking) return null;

  if (!booking) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  const requesterUser = booking.requester;
  const targetUser = booking.target;
  const displayUser = isCompany ? targetUser ?? requesterUser : requesterUser ?? targetUser;
  const name = getUserName(displayUser);
  const avatar = getUserAvatar(displayUser);
  const projectTitle = booking.project?.title || 'Untitled Project';
  // Normalize status because backend enum values may come in inconsistent casing.
  const status = (booking.status ?? '')
    .toString()
    .toLowerCase()
    .trim() as BookingStatus;

  const shootDatesStr =
    booking.shootDates && booking.shootDates.length > 0
      ? booking.shootDates.map(formatDate).join(', ')
      : '--';

  const locationsStr =
    booking.shootLocations && booking.shootLocations.length > 0
      ? booking.shootLocations.join(', ')
      : '--';

  const handleAccept = async () => {
    Alert.alert('Accept Booking', 'Are you sure you want to accept?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Accept',
        onPress: async () => {
          setAcceptLoading(true);
          try {
            const updated = await acceptBooking(booking.id);
            setBooking(updated);
          } catch (err: any) {
            Alert.alert('Error', err?.message || 'Failed to accept booking.');
          } finally {
            setAcceptLoading(false);
          }
        },
      },
    ]);
  };

  const handleDecline = async () => {
    Alert.alert('Decline Booking', 'Are you sure you want to decline?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Decline',
        style: 'destructive',
        onPress: async () => {
          setDeclineLoading(true);
          try {
            const updated = await declineBooking(booking.id);
            setBooking(updated);
          } catch (err: any) {
            Alert.alert('Error', err?.message || 'Failed to decline booking.');
          } finally {
            setDeclineLoading(false);
          }
        },
      },
    ]);
  };

  const openLockModal = () => {
    const defaultDates =
      booking.shootDates?.length
        ? booking.shootDates
        : booking.project?.shootDates ?? [];
    const defaultLocations =
      booking.shootLocations?.length
        ? booking.shootLocations
        : booking.project?.shootLocations ?? [];
    setLockShootDates(defaultDates.map((d) => d.slice(0, 10)));
    setLockShootLocations(defaultLocations.join(', '));
    setLockVisible(true);
  };

  const handleLock = async () => {
    const shootDates = lockShootDates;
    const shootLocations = lockShootLocations
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    setLockLoading(true);
    try {
      const updated = await lockBooking(booking.id, {
        shootDates: shootDates.length ? shootDates : undefined,
        shootLocations: shootLocations.length ? shootLocations : undefined,
      });
      setBooking(updated);
      setLockVisible(false);
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to lock booking.');
    } finally {
      setLockLoading(false);
    }
  };

  const handleCounterSubmit = async () => {
    const rate = parseInt(counterRate, 10);
    if (isNaN(rate) || rate <= 0) {
      Alert.alert('Invalid Rate', 'Please enter a valid rate amount.');
      return;
    }
    setCounterLoading(true);
    try {
      const updated = await counterOffer(
        booking.id,
        rate,
        counterMessage.trim() || undefined,
      );
      setBooking(updated);
      setCounterVisible(false);
      setCounterRate('');
      setCounterMessage('');
      Alert.alert('Success', 'Counter offer sent.');
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to send counter offer.');
    } finally {
      setCounterLoading(false);
    }
  };

  const handleRequestCancel = () => {
    Alert.prompt
      ? Alert.prompt(
          'Request Cancellation',
          'Please provide a reason (optional):',
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Submit',
              onPress: async (reason?: string) => {
                setCancelLoading(true);
                try {
                  const updated = await requestCancellation(
                    booking.id,
                    reason,
                  );
                  setBooking(updated);
                } catch (err: any) {
                  Alert.alert(
                    'Error',
                    err?.message || 'Failed to request cancellation.',
                  );
                } finally {
                  setCancelLoading(false);
                }
              },
            },
          ],
        )
      : Alert.alert(
          'Request Cancellation',
          'Are you sure you want to request cancellation?',
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Submit',
              style: 'destructive',
              onPress: async () => {
                setCancelLoading(true);
                try {
                  const updated = await requestCancellation(booking.id);
                  setBooking(updated);
                } catch (err: any) {
                  Alert.alert(
                    'Error',
                    err?.message || 'Failed to request cancellation.',
                  );
                } finally {
                  setCancelLoading(false);
                }
              },
            },
          ],
        );
  };

  const isPending = status === 'pending';
  const isActive = status === 'accepted' || status === 'locked';
  const isCompleted = status === 'completed';

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} activeOpacity={0.7}>
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Booking Details</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Company Info */}
        <Card style={styles.section}>
          <View style={styles.companyRow}>
            <Avatar src={avatar} name={name} size="lg" />
            <View style={styles.companyInfo}>
              <Text style={styles.companyName}>{name}</Text>
              <Text style={styles.projectTitle}>{projectTitle}</Text>
            </View>
          </View>
          <View style={styles.statusRow}>
            <StatusBadge status={status} />
          </View>
        </Card>

        {/* Booking Details */}
        <Card style={styles.section}>
          <Text style={styles.sectionTitle}>Booking Details</Text>

          <View style={styles.detailRow}>
            <View style={styles.detailIcon}>
              <Ionicons
                name="calendar-outline"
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
              <Text style={styles.detailLabel}>Rate Offered</Text>
              <Text style={styles.detailValue}>
                {formatPaise(booking.rateOffered)}
              </Text>
            </View>
          </View>

          {booking.counterRate && (
            <View style={styles.detailRow}>
              <View style={styles.detailIcon}>
                <Ionicons
                  name="swap-horizontal-outline"
                  size={18}
                  color={Colors.warning}
                />
              </View>
              <View style={styles.detailContent}>
                <Text style={styles.detailLabel}>Counter Offer</Text>
                <Text style={styles.detailValue}>
                  {formatPaise(booking.counterRate)}
                </Text>
                {booking.counterMessage && (
                  <Text style={styles.counterMsg}>
                    {booking.counterMessage}
                  </Text>
                )}
              </View>
            </View>
          )}
        </Card>

        {/* Message */}
        {booking.message && (
          <Card style={styles.section}>
            <Text style={styles.sectionTitle}>Message</Text>
            <Text style={styles.messageText}>{booking.message}</Text>
          </Card>
        )}

        {/* Equipment (vendor bookings) */}
        {booking.vendorEquipment && (
          <Card style={styles.section}>
            <Text style={styles.sectionTitle}>Equipment Requested</Text>
            <View style={styles.detailRow}>
              <View style={styles.detailIcon}>
                <Ionicons
                  name="videocam-outline"
                  size={18}
                  color={Colors.primary}
                />
              </View>
              <View style={styles.detailContent}>
                <Text style={styles.detailValue}>
                  {booking.vendorEquipment.name}
                </Text>
                {booking.vendorEquipment.description && (
                  <Text style={styles.equipmentDesc}>
                    {booking.vendorEquipment.description}
                  </Text>
                )}
              </View>
            </View>
          </Card>
        )}

        {/* Project Role */}
        {booking.projectRole && (
          <Card style={styles.section}>
            <Text style={styles.sectionTitle}>Role</Text>
            <Text style={styles.detailValue}>
              {booking.projectRole.roleName}
            </Text>
            {(booking.projectRole.rateMin || booking.projectRole.rateMax) && (
              <Text style={styles.rateRange}>
                Budget: {formatPaise(booking.projectRole.rateMin)} -{' '}
                {formatPaise(booking.projectRole.rateMax)}
              </Text>
            )}
          </Card>
        )}

        {/* Actions */}
        <View style={styles.actionsContainer}>
          {isPending && !isCompany && (
            <>
              <Button
                title="Accept"
                onPress={handleAccept}
                loading={acceptLoading}
                icon="checkmark-circle-outline"
                fullWidth
                style={styles.actionButton}
              />
              <Button
                title="Counter Offer"
                onPress={() => setCounterVisible(true)}
                variant="outline"
                icon="swap-horizontal-outline"
                fullWidth
                style={styles.actionButton}
              />
              <Button
                title="Decline"
                onPress={handleDecline}
                loading={declineLoading}
                variant="danger"
                icon="close-circle-outline"
                fullWidth
                style={styles.actionButton}
              />
            </>
          )}

          {isActive && (
            <>
              <Button
                title="Chat"
                onPress={() => {
                  const chatUser = isCompany ? booking.target : booking.requester;
                  const chatUserId = isCompany
                    ? chatUser?.id || booking.targetUserId
                    : chatUser?.id || booking.requesterUserId;
                  const chatName = getUserName(chatUser);
                  const chatAvatar = getUserAvatar(chatUser);
                  navigateToChatThread(navigation, {
                    userId: chatUserId,
                    displayName: chatName,
                    avatarUrl: chatAvatar,
                    role: chatUser?.role,
                    companyName: chatUser?.individualProfile?.displayName ?? chatUser?.vendorProfile?.companyName ?? chatUser?.companyProfile?.companyName,
                    projectId: booking.projectId,
                    projectTitle: booking.project?.title,
                  });
                }}
                variant="secondary"
                icon="chatbubble-outline"
                fullWidth
                style={styles.actionButton}
              />
              {isCompany ? (
                status === 'accepted' ? (
                  <Button
                    title="Lock"
                    onPress={openLockModal}
                    loading={lockLoading}
                    variant="secondary"
                    icon="lock-closed-outline"
                    fullWidth
                    style={styles.actionButton}
                  />
                ) : null
              ) : (
                <Button
                  title="Request Cancellation"
                  onPress={handleRequestCancel}
                  loading={cancelLoading}
                  variant="danger"
                  icon="close-circle-outline"
                  fullWidth
                  style={styles.actionButton}
                />
              )}
            </>
          )}

          {(isActive || isCompleted) && (
            !isPending ? (
              <Button
                title="Leave Review"
                onPress={() => setReviewVisible(true)}
                variant="outline"
                icon="star-outline"
                fullWidth
                style={styles.actionButton}
              />
            ) : null
          )}
        </View>
      </ScrollView>

      {/* Counter Offer Modal */}
      <Modal
        visible={counterVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setCounterVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Counter Offer</Text>

            <Input
              label="Your Rate (in paise)"
              value={counterRate}
              onChangeText={setCounterRate}
              placeholder="e.g. 5000000"
              keyboardType="numeric"
              leftIcon="cash-outline"
            />

            <Input
              label="Message (optional)"
              value={counterMessage}
              onChangeText={setCounterMessage}
              placeholder="Any notes for the requester..."
              multiline
            />

            <View style={styles.modalActions}>
              <Button
                title="Cancel"
                onPress={() => setCounterVisible(false)}
                variant="ghost"
                style={styles.modalActionBtn}
              />
              <Button
                title="Send Offer"
                onPress={handleCounterSubmit}
                loading={counterLoading}
                style={styles.modalActionBtn}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Lock Booking Modal */}
      <Modal
        visible={lockVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setLockVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Lock Booking</Text>

            <View style={styles.lockSection}>
              <Text style={styles.lockSectionLabel}>Shoot Dates (optional)</Text>

              {lockShootDates.length === 0 ? (
                <Text style={styles.lockPlaceholder}>Leave blank to use project defaults.</Text>
              ) : (
                <View style={styles.lockDateList}>
                  {lockShootDates.map((d) => (
                    <View key={d} style={styles.lockDateChip}>
                      <Text style={styles.lockDateChipText}>{d}</Text>
                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={() => setLockShootDates((prev) => prev.filter((x) => x !== d))}
                        style={styles.lockDateRemoveBtn}
                      >
                        <Ionicons name="trash-outline" size={16} color={Colors.error} />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              )}

              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setShootDatePickerVisible(true)}
                style={styles.addLockDateBtn}
              >
                <Ionicons name="add-circle-outline" size={20} color={Colors.primary} />
                <Text style={styles.addLockDateText}>Add Shoot Date</Text>
              </TouchableOpacity>

              {shootDatePickerVisible && (
                <DateTimePicker
                  value={
                    lockShootDates.length
                      ? new Date(`${lockShootDates[lockShootDates.length - 1]}T00:00:00`)
                      : new Date()
                  }
                  mode="date"
                  display={Platform.OS === 'ios' ? 'inline' : 'default'}
                  onChange={(event, selected) => {
                    setShootDatePickerVisible(false);
                    if (!selected) return;
                    const picked = toYMD(selected);
                    setLockShootDates((prev) =>
                      prev.includes(picked)
                        ? prev
                        : [...prev, picked].sort((a, b) => a.localeCompare(b)),
                    );
                  }}
                />
              )}
            </View>

            <Input
              label="Shoot Locations (optional)"
              value={lockShootLocations}
              onChangeText={setLockShootLocations}
              placeholder="Mumbai Film City, Lonavala, ..."
              leftIcon="location-outline"
            />

            <Text style={styles.lockHintText}>
              Leave blank to use project defaults from backend.
            </Text>

            <View style={styles.modalActions}>
              <Button
                title="Cancel"
                onPress={() => setLockVisible(false)}
                variant="ghost"
                style={styles.modalActionBtn}
              />
              <Button
                title="Confirm Lock"
                onPress={handleLock}
                loading={lockLoading}
                style={styles.modalActionBtn}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Review Modal */}
      <Modal
        visible={reviewVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setReviewVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <ReviewForm
              bookingId={booking.id}
              onSubmitted={() => setReviewVisible(false)}
            />
            <Button
              title="Cancel"
              onPress={() => setReviewVisible(false)}
              variant="ghost"
              fullWidth
            />
          </View>
        </View>
      </Modal>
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
  companyRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  companyInfo: {
    flex: 1,
    marginLeft: Spacing.lg,
  },
  companyName: {
    ...Typography.h3,
    color: Colors.text,
  },
  projectTitle: {
    ...Typography.body,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  statusRow: {
    marginTop: Spacing.md,
    alignItems: 'flex-start',
  },
  sectionTitle: {
    ...Typography.bodyBold,
    color: Colors.text,
    marginBottom: Spacing.md,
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
  counterMsg: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 4,
    fontStyle: 'italic',
  },
  messageText: {
    ...Typography.body,
    color: Colors.text,
  },
  equipmentDesc: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 4,
  },
  rateRange: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 4,
  },
  actionsContainer: {
    marginTop: Spacing.md,
  },
  actionButton: {
    marginBottom: Spacing.md,
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: Colors.overlay,
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Spacing.borderRadiusLg,
    borderTopRightRadius: Spacing.borderRadiusLg,
    padding: Spacing.screenPadding,
    paddingBottom: Spacing.xxxl,
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border,
    alignSelf: 'center',
    marginBottom: Spacing.lg,
  },
  modalTitle: {
    ...Typography.h3,
    color: Colors.text,
    marginBottom: Spacing.xl,
  },
  lockHintText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
    marginBottom: Spacing.lg,
  },
  lockSection: {
    marginBottom: Spacing.lg,
  },
  lockSectionLabel: {
    ...Typography.captionBold,
    color: Colors.textTertiary,
    marginBottom: Spacing.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  lockPlaceholder: {
    ...Typography.body,
    color: Colors.textTertiary,
    marginBottom: Spacing.sm,
  },
  lockDateList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: Spacing.sm,
  },
  lockDateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primaryLight,
    borderRadius: Spacing.borderRadiusFull,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    marginRight: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  lockDateChipText: {
    ...Typography.captionBold,
    color: Colors.primary,
  },
  lockDateRemoveBtn: {
    marginLeft: Spacing.sm,
    padding: Spacing.xs,
    borderRadius: Spacing.borderRadius,
    backgroundColor: Colors.surface,
  },
  addLockDateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
  },
  addLockDateText: {
    ...Typography.captionBold,
    color: Colors.primary,
    marginLeft: Spacing.sm,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing.md,
  },
  modalActionBtn: {
    flex: 1,
  },
});

export default BookingDetailScreen;
