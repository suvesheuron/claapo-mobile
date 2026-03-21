import React, { useState } from 'react';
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
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing } from '../../theme';
import { User, Project } from '../../types/models';
import { api } from '../../api/client';

interface Props {
  visible: boolean;
  onClose: () => void;
  targetUser: User;
  projects: Project[];
}

const BookingRequestModal: React.FC<Props> = ({
  visible,
  onClose,
  targetUser,
  projects,
}) => {
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    null,
  );
  const [showProjectPicker, setShowProjectPicker] = useState(false);
  const [message, setMessage] = useState('');
  const [rateOffered, setRateOffered] = useState('');
  const [sending, setSending] = useState(false);

  const selectedProject = projects.find((p) => p.id === selectedProjectId);

  const getTargetName = (): string => {
    if (targetUser.individualProfile)
      return targetUser.individualProfile.displayName;
    if (targetUser.companyProfile)
      return targetUser.companyProfile.companyName;
    if (targetUser.vendorProfile)
      return targetUser.vendorProfile.companyName;
    return targetUser.email;
  };

  const resetForm = () => {
    setSelectedProjectId(null);
    setMessage('');
    setRateOffered('');
    setShowProjectPicker(false);
  };

  const handleClose = () => {
    resetForm();
    onClose();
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
        message: message.trim() || undefined,
        rateOffered: ratePaise,
      });
      Alert.alert('Success', 'Booking request sent successfully.', [
        { text: 'OK', onPress: handleClose },
      ]);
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
          <TouchableOpacity onPress={handleClose} activeOpacity={0.7}>
            <Ionicons name="close" size={24} color={Colors.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Send Booking Request</Text>
          <View style={{ width: 24 }} />
        </View>

        <ScrollView
          style={styles.body}
          contentContainerStyle={styles.bodyContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Target user info */}
          <View style={styles.targetInfo}>
            <Ionicons
              name="person-circle-outline"
              size={40}
              color={Colors.primary}
            />
            <Text style={styles.targetName}>{getTargetName()}</Text>
          </View>

          {/* Project picker */}
          <Text style={styles.label}>Project *</Text>
          <TouchableOpacity
            style={styles.pickerButton}
            onPress={() => setShowProjectPicker(!showProjectPicker)}
            activeOpacity={0.7}
          >
            <Text
              style={[
                styles.pickerButtonText,
                !selectedProject && styles.placeholderText,
              ]}
              numberOfLines={1}
            >
              {selectedProject
                ? selectedProject.title
                : 'Select a project'}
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
                <Text style={styles.noProjectsText}>
                  No projects available.
                </Text>
              ) : (
                projects.map((project) => (
                  <TouchableOpacity
                    key={project.id}
                    style={[
                      styles.pickerOption,
                      selectedProjectId === project.id &&
                        styles.pickerOptionSelected,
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
                        selectedProjectId === project.id &&
                          styles.pickerOptionTextSelected,
                      ]}
                      numberOfLines={1}
                    >
                      {project.title}
                    </Text>
                    {selectedProjectId === project.id && (
                      <Ionicons
                        name="checkmark"
                        size={18}
                        color={Colors.primary}
                      />
                    )}
                  </TouchableOpacity>
                ))
              )}
            </View>
          )}

          {/* Message input */}
          <Text style={styles.label}>Message</Text>
          <TextInput
            style={styles.textArea}
            placeholder="Add a message (optional)"
            placeholderTextColor={Colors.textTertiary}
            value={message}
            onChangeText={setMessage}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
          />

          {/* Rate input */}
          <Text style={styles.label}>Rate Offered (per day) *</Text>
          <View style={styles.rateInputContainer}>
            <Text style={styles.currencyPrefix}>INR</Text>
            <TextInput
              style={styles.rateInput}
              placeholder="0"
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
              <ActivityIndicator size="small" color={Colors.surface} />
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
    marginBottom: Spacing.xxl,
    gap: Spacing.md,
  },
  targetName: {
    ...Typography.h3,
    color: Colors.text,
    flex: 1,
  },
  label: {
    ...Typography.captionBold,
    color: Colors.text,
    marginBottom: Spacing.sm,
    marginTop: Spacing.lg,
  },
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
