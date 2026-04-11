import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Platform,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing } from '../../theme';
import { User, Project, VendorEquipment } from '../../types/models';
import { api } from '../../api/client';
import { getVendorEquipment } from '../../api/endpoints/search';

interface Props {
  visible: boolean;
  onClose: () => void;
  targetUser: User;
  projects: Project[];
  isVendor?: boolean;
  initialVendorEquipmentId?: string;
  onSuccess?: () => void;
}

const BookingRequestModal: React.FC<Props> = ({
  visible,
  onClose,
  targetUser,
  projects,
  isVendor = false,
  initialVendorEquipmentId,
  onSuccess,
}) => {
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [showProjectPicker, setShowProjectPicker] = useState(false);
  const [message, setMessage] = useState('');
  const [rateOffered, setRateOffered] = useState('');
  const [sending, setSending] = useState(false);
  const [shootDates, setShootDates] = useState<string[]>([]);
  const [datePickerDate, setDatePickerDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);

  // Vendor equipment
  const [selectedEquipmentId, setSelectedEquipmentId] = useState<string | null>(
    initialVendorEquipmentId ?? null,
  );
  const [vendorEquipment, setVendorEquipment] = useState<VendorEquipment[]>([]);
  const [equipmentLoading, setEquipmentLoading] = useState(false);
  const [showEquipmentPicker, setShowEquipmentPicker] = useState(false);

  const selectedProject = projects.find((p) => p.id === selectedProjectId);

  // Load vendor equipment when modal opens for a vendor
  useEffect(() => {
    if (!visible || !isVendor) return;

    const fetchEquipment = async () => {
      setEquipmentLoading(true);
      try {
        const data = await getVendorEquipment(targetUser.id);
        setVendorEquipment(data);
        // Auto-select if only one equipment item
        if (data.length === 1 && !selectedEquipmentId) {
          setSelectedEquipmentId(data[0].id);
        }
      } catch {
        // Equipment fetch failed
      } finally {
        setEquipmentLoading(false);
      }
    };

    fetchEquipment();
  }, [visible, isVendor, targetUser.id]);

  // Reset form when modal opens
  useEffect(() => {
    if (visible) {
      setSelectedProjectId(null);
      setMessage('');
      setRateOffered('');
      setShootDates([]);
      setShowProjectPicker(false);
      setSelectedEquipmentId(initialVendorEquipmentId ?? null);
      setShowEquipmentPicker(false);
    }
  }, [visible, initialVendorEquipmentId]);

  const getTargetName = (): string => {
    if (targetUser.individualProfile) return targetUser.individualProfile.displayName;
    if (targetUser.companyProfile) return targetUser.companyProfile.companyName;
    if (targetUser.vendorProfile) return targetUser.vendorProfile.companyName;
    return targetUser.email;
  };

  const getTargetRole = (): string => {
    if (targetUser.individualProfile) return 'Crew Member';
    if (targetUser.companyProfile) return 'Company';
    if (targetUser.vendorProfile) return 'Vendor';
    return targetUser.role;
  };

  const getVendorRateDisplay = (): string => {
    if (!isVendor) return '';
    if (vendorEquipment.length === 0) return 'Rates on request';
    const rates = vendorEquipment
      .map((eq) => eq.dailyBudget)
      .filter((r): r is number => r != null);
    if (rates.length === 0) return 'Rates on request';
    const minRate = Math.min(...rates);
    const maxRate = Math.max(...rates);
    if (minRate === maxRate) {
      return `₹${(minRate / 100).toLocaleString('en-IN')}/day`;
    }
    return `From ₹${(minRate / 100).toLocaleString('en-IN')}/day`;
  };

  const resetForm = () => {
    setSelectedProjectId(null);
    setMessage('');
    setRateOffered('');
    setShowProjectPicker(false);
    setShootDates([]);
    setSelectedEquipmentId(null);
    setShowEquipmentPicker(false);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const addShootDate = () => {
    const dateIso = datePickerDate.toISOString().split('T')[0];
    if (!shootDates.includes(dateIso)) {
      setShootDates([...shootDates, dateIso].sort());
    }
  };

  const removeShootDate = (date: string) => {
    setShootDates(shootDates.filter((d) => d !== date));
  };

  const formatDateDisplay = (dateStr: string): string => {
    return new Date(`${dateStr}T12:00:00`).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  const handleSend = async () => {
    if (!selectedProjectId) {
      Alert.alert('Required', 'Please select a project.');
      return;
    }

    const rateRupees = parseFloat(rateOffered);
    if (!rateOffered || isNaN(rateRupees) || rateRupees <= 0) {
      Alert.alert('Required', 'Please enter a valid rate.');
      return;
    }

    try {
      setSending(true);
      // Backend stores rateOffered as integer paise (INR * 100).
      const ratePaise = Math.round(rateRupees * 100);
      await api.post('/bookings/request', {
        targetUserId: targetUser.id,
        projectId: selectedProjectId,
        vendorEquipmentId: selectedEquipmentId || undefined,
        rateOffered: ratePaise,
        message: message.trim() || undefined,
        shootDates: shootDates.length > 0 ? shootDates : undefined,
      });
      Alert.alert('Success', `Booking request sent to ${getTargetName()}. You'll be notified when they respond.`, [
        { text: 'OK', onPress: handleClose },
      ]);
      onSuccess?.();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to send booking request.');
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Send Booking Request</Text>
          <TouchableOpacity onPress={handleClose} activeOpacity={0.7}>
            <Ionicons name="close" size={24} color={Colors.text} />
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.body}
          contentContainerStyle={styles.bodyContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Target user info */}
          <View style={styles.targetInfo}>
            <Ionicons name="person-circle-outline" size={40} color={Colors.primary} />
            <View style={styles.targetInfoContent}>
              <Text style={styles.targetName}>{getTargetName()}</Text>
              <Text style={styles.targetRole}>{getTargetRole()}</Text>
              {isVendor && (
                <Text style={styles.vendorRate}>{getVendorRateDisplay()}</Text>
              )}
            </View>
          </View>

          {/* Vendor equipment info */}
          {isVendor && vendorEquipment.length > 0 && (
            <View style={styles.equipmentInfo}>
              <Text style={styles.equipmentInfoTitle}>Equipment & Daily Rate</Text>
              {vendorEquipment.slice(0, 5).map((eq) => {
                const rateStr = eq.dailyBudget
                  ? `₹${(eq.dailyBudget / 100).toLocaleString('en-IN')}/day`
                  : 'Rate on request';
                return (
                  <View key={eq.id} style={styles.equipmentItem}>
                    <Text style={styles.equipmentName}>{eq.name}</Text>
                    <Text style={styles.equipmentRate}>{rateStr}</Text>
                  </View>
                );
              })}
              {vendorEquipment.length > 5 && (
                <Text style={styles.moreEquipment}>
                  +{vendorEquipment.length - 5} more
                </Text>
              )}
            </View>
          )}

          {/* Project picker */}
          <Text style={styles.label}>Project *</Text>
          <TouchableOpacity
            style={styles.pickerButton}
            onPress={() => setShowProjectPicker(!showProjectPicker)}
            activeOpacity={0.7}
          >
            <Text
              style={[styles.pickerButtonText, !selectedProject && styles.placeholderText]}
              numberOfLines={1}
            >
              {selectedProject ? selectedProject.title : 'Select a project'}
            </Text>
            <Ionicons
              name={showProjectPicker ? 'chevron-up' : 'chevron-down'}
              size={20}
              color={Colors.textSecondary}
            />
          </TouchableOpacity>

          {showProjectPicker && (
            <View style={styles.pickerDropdown}>
              {projects.length === 0 ? (
                <Text style={styles.noProjectsText}>No projects available.</Text>
              ) : (
                projects.map((project) => (
                  <TouchableOpacity
                    key={project.id}
                    style={[
                      styles.pickerOption,
                      selectedProjectId === project.id && styles.pickerOptionSelected,
                    ]}
                    onPress={() => {
                      setSelectedProjectId(project.id);
                      setShowProjectPicker(false);
                    }}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.pickerOptionText,
                        selectedProjectId === project.id && styles.pickerOptionTextSelected,
                      ]}
                      numberOfLines={1}
                    >
                      {project.title}
                    </Text>
                    {selectedProjectId === project.id && (
                      <Ionicons name="checkmark" size={18} color={Colors.primary} />
                    )}
                  </TouchableOpacity>
                ))
              )}
            </View>
          )}

          {/* Equipment selector (vendor only) */}
          {isVendor && vendorEquipment.length > 0 && (
            <>
              <Text style={styles.label}>
                Equipment for this request
                <Text style={styles.optionalLabel}> (Optional)</Text>
              </Text>
              <TouchableOpacity
                style={styles.pickerButton}
                onPress={() => setShowEquipmentPicker(!showEquipmentPicker)}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.pickerButtonText,
                    !selectedEquipmentId && styles.placeholderText,
                  ]}
                  numberOfLines={1}
                >
                  {selectedEquipmentId
                    ? vendorEquipment.find((eq) => eq.id === selectedEquipmentId)?.name ?? 'Any equipment'
                    : 'Any equipment'}
                </Text>
                <Ionicons
                  name={showEquipmentPicker ? 'chevron-up' : 'chevron-down'}
                  size={20}
                  color={Colors.textSecondary}
                />
              </TouchableOpacity>

              {showEquipmentPicker && (
                <View style={styles.pickerDropdown}>
                  <TouchableOpacity
                    style={styles.pickerOption}
                    onPress={() => {
                      setSelectedEquipmentId(null);
                      setShowEquipmentPicker(false);
                    }}
                  >
                    <Text style={styles.pickerOptionText}>Any equipment</Text>
                    {!selectedEquipmentId && (
                      <Ionicons name="checkmark" size={18} color={Colors.primary} />
                    )}
                  </TouchableOpacity>
                  {vendorEquipment.map((eq) => (
                    <TouchableOpacity
                      key={eq.id}
                      style={[
                        styles.pickerOption,
                        selectedEquipmentId === eq.id && styles.pickerOptionSelected,
                      ]}
                      onPress={() => {
                        setSelectedEquipmentId(eq.id);
                        setShowEquipmentPicker(false);
                      }}
                    >
                      <Text
                        style={[
                          styles.pickerOptionText,
                          selectedEquipmentId === eq.id && styles.pickerOptionTextSelected,
                        ]}
                        numberOfLines={1}
                      >
                        {eq.name}
                      </Text>
                      {selectedEquipmentId === eq.id && (
                        <Ionicons name="checkmark" size={18} color={Colors.primary} />
                      )}
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </>
          )}

          {/* Shoot dates */}
          <Text style={styles.label}>
            Dates you need this person
            <Text style={styles.optionalLabel}> (Optional)</Text>
          </Text>
          <View style={styles.datePickerRow}>
            <TouchableOpacity
              style={styles.dateButton}
              onPress={() => setShowDatePicker(true)}
              activeOpacity={0.7}
            >
              <Ionicons name="calendar-outline" size={18} color={Colors.textSecondary} />
              <Text style={styles.dateButtonText}>
                {datePickerDate.toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.addDateButton,
                !datePickerDate && styles.addDateButtonDisabled,
              ]}
              onPress={addShootDate}
              activeOpacity={0.7}
            >
              <Ionicons name="add-circle-outline" size={18} color={Colors.primary} />
              <Text style={styles.addDateText}>Add date</Text>
            </TouchableOpacity>
          </View>

          {showDatePicker && (
            <DateTimePicker
              value={datePickerDate}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onChange={(event, selectedDate) => {
                setShowDatePicker(false);
                if (selectedDate) setDatePickerDate(selectedDate);
              }}
              minimumDate={new Date()}
            />
          )}

          {shootDates.length > 0 && (
            <View style={styles.selectedDates}>
              {shootDates.map((date) => (
                <View key={date} style={styles.dateChip}>
                  <Text style={styles.dateChipText}>{formatDateDisplay(date)}</Text>
                  <TouchableOpacity onPress={() => removeShootDate(date)} activeOpacity={0.7}>
                    <Ionicons name="close-circle" size={16} color={Colors.primary} />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}

          {/* Message input */}
          <Text style={styles.label}>
            Message
            <Text style={styles.optionalLabel}> (Optional)</Text>
          </Text>
          <TextInput
            style={styles.textArea}
            placeholder="Add any specific requirements or notes..."
            placeholderTextColor={Colors.textTertiary}
            value={message}
            onChangeText={setMessage}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
          />

          {/* Rate input */}
          <Text style={styles.label}>Offered Rate (₹/day) *</Text>
          <View style={styles.rateInputContainer}>
            <Text style={styles.currencyPrefix}>₹</Text>
            <TextInput
              style={styles.rateInput}
              placeholder="e.g., 25000"
              placeholderTextColor={Colors.textTertiary}
              value={rateOffered}
              onChangeText={setRateOffered}
              keyboardType="numeric"
            />
          </View>
        </ScrollView>

        {/* Send button */}
        <View style={styles.footer}>
          <TouchableOpacity
            style={[styles.sendButton, sending && styles.sendButtonDisabled]}
            onPress={handleSend}
            disabled={sending}
            activeOpacity={0.7}
          >
            {sending ? (
              <>
                <ActivityIndicator size="small" color={Colors.surface} />
                <Text style={styles.sendButtonText}>Sending…</Text>
              </>
            ) : (
              <>
                <Ionicons name="send-outline" size={18} color={Colors.surface} />
                <Text style={styles.sendButtonText}>Send Request</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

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
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerTitle: {
    ...Typography.h3,
    color: Colors.text,
  },
  body: {
    flex: 1,
  },
  bodyContent: {
    padding: Spacing.screenPadding,
  },
  targetInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.lg,
    gap: Spacing.md,
  },
  targetInfoContent: {
    flex: 1,
  },
  targetName: {
    ...Typography.h3,
    color: Colors.text,
  },
  targetRole: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  vendorRate: {
    ...Typography.bodyBold,
    color: Colors.primary,
    marginTop: Spacing.xs,
  },

  // Equipment info
  equipmentInfo: {
    backgroundColor: Colors.borderLight,
    borderRadius: Spacing.borderRadius,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
  },
  equipmentInfoTitle: {
    ...Typography.captionBold,
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  equipmentItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: Spacing.xs,
  },
  equipmentName: {
    ...Typography.body,
    color: Colors.text,
    flex: 1,
    marginRight: Spacing.sm,
  },
  equipmentRate: {
    ...Typography.bodyBold,
    color: Colors.primary,
  },
  moreEquipment: {
    ...Typography.small,
    color: Colors.textTertiary,
    marginTop: Spacing.xs,
  },

  // Labels
  label: {
    ...Typography.captionBold,
    color: Colors.text,
    marginBottom: Spacing.sm,
    marginTop: Spacing.lg,
  },
  optionalLabel: {
    ...Typography.small,
    color: Colors.textTertiary,
    fontWeight: '400',
    textTransform: 'none',
    letterSpacing: 0,
  },

  // Pickers
  pickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadius,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  pickerButtonText: {
    ...Typography.body,
    color: Colors.text,
    flex: 1,
  },
  placeholderText: {
    color: Colors.textTertiary,
  },
  pickerDropdown: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadius,
    marginTop: Spacing.xs,
    maxHeight: 200,
    overflow: 'hidden',
  },
  pickerOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  pickerOptionSelected: {
    backgroundColor: Colors.primaryLight,
  },
  pickerOptionText: {
    ...Typography.body,
    color: Colors.text,
    flex: 1,
  },
  pickerOptionTextSelected: {
    color: Colors.primary,
    fontWeight: '600',
  },
  noProjectsText: {
    ...Typography.body,
    color: Colors.textSecondary,
    padding: Spacing.lg,
    textAlign: 'center',
  },

  // Date picker
  datePickerRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    alignItems: 'center',
  },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadius,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  dateButtonText: {
    ...Typography.body,
    color: Colors.text,
  },
  addDateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.primaryLight,
    borderRadius: Spacing.borderRadius,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  addDateButtonDisabled: {
    opacity: 0.5,
  },
  addDateText: {
    ...Typography.captionBold,
    color: Colors.primary,
  },
  selectedDates: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  dateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: Spacing.borderRadiusFull,
  },
  dateChipText: {
    ...Typography.small,
    color: Colors.primary,
    fontWeight: '600',
  },

  // Text area
  textArea: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadius,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    ...Typography.body,
    color: Colors.text,
    minHeight: 100,
  },

  // Rate input
  rateInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadius,
    overflow: 'hidden',
  },
  currencyPrefix: {
    ...Typography.bodyBold,
    color: Colors.textSecondary,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.borderLight,
  },
  rateInput: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    ...Typography.body,
    color: Colors.text,
  },

  // Footer
  footer: {
    padding: Spacing.screenPadding,
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  sendButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    borderRadius: Spacing.borderRadius,
    paddingVertical: Spacing.md,
    gap: Spacing.sm,
  },
  sendButtonDisabled: {
    opacity: 0.6,
  },
  sendButtonText: {
    ...Typography.button,
    color: '#FFFFFF',
  },
});

export default BookingRequestModal;
