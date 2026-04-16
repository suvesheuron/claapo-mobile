/**
 * InquiryRequestModal — sends an inquiry message to a crew member/vendor before booking.
 * Matches the web InquiryRequestModal component.
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  ScrollView,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing } from '../theme';
import type { Project } from '../types/models';

interface InquiryRequestModalProps {
  visible: boolean;
  onClose: () => void;
  targetUserId: string;
  targetName: string;
  selectedDate: string;
  projects: Project[];
  projectsLoading: boolean;
  onSendInquiry: (projectId: string) => Promise<void>;
}

const formatDate = (iso: string) =>
  new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
  });

export default function InquiryRequestModal({
  visible,
  onClose,
  targetUserId: _targetUserId,
  targetName,
  selectedDate,
  projects,
  projectsLoading,
  onSendInquiry,
}: InquiryRequestModalProps) {
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  // Reset on open
  useEffect(() => {
    if (visible) {
      setSelectedProjectId('');
      setSent(false);
      setLoading(false);
    }
  }, [visible]);

  const initials = targetName
    .split(' ')
    .map((s) => s[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const handleSend = async () => {
    if (!selectedProjectId) {
      Alert.alert('Select Project', 'Please select a project to continue.');
      return;
    }

    setLoading(true);
    try {
      await onSendInquiry(selectedProjectId);
      setSent(true);
    } catch (err: any) {
      Alert.alert('Error', err?.message ?? 'Failed to send inquiry.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <TouchableOpacity
        style={styles.overlay}
        activeOpacity={1}
        onPress={onClose}
      >
        <TouchableOpacity
          activeOpacity={1}
          style={styles.sheet}
          onPress={() => {}}
        >
          {/* Handle bar */}
          <View style={styles.handle} />

          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerTextContainer}>
              <Text style={styles.headerTitle}>Send Inquiry</Text>
              <Text style={styles.headerSubtitle}>
                Check availability with {targetName.split(' ')[0] || 'this person'}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={onClose}
              activeOpacity={0.7}
            >
              <Ionicons name="close" size={20} color={Colors.text} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
            {sent ? (
              /* Success state */
              <View style={styles.successContainer}>
                <View style={styles.successIcon}>
                  <Ionicons name="checkmark-circle" size={64} color={Colors.success} />
                </View>
                <Text style={styles.successTitle}>Inquiry Sent!</Text>
                <Text style={styles.successSubtitle}>
                  Your inquiry to{' '}
                  <Text style={styles.successName}>{targetName}</Text> has been sent.
                  You'll be notified when they respond.
                </Text>
                <TouchableOpacity
                  style={styles.doneButton}
                  onPress={onClose}
                  activeOpacity={0.7}
                >
                  <Text style={styles.doneButtonText}>Done</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                {/* Target user info card */}
                <View style={styles.userCard}>
                  <View style={styles.userCardHeader}>
                    <View style={styles.avatar}>
                      <Text style={styles.avatarText}>{initials}</Text>
                    </View>
                    <View style={styles.userInfo}>
                      <Text style={styles.userName} numberOfLines={1}>{targetName}</Text>
                      <Text style={styles.userRole}>Inquiry for specific date</Text>
                    </View>
                  </View>
                  <View style={styles.dateRow}>
                    <Ionicons name="calendar-outline" size={18} color={Colors.primary} />
                    <Text style={styles.dateText}>
                      <Text style={styles.dateLabel}>Date: </Text>
                      {formatDate(selectedDate)}
                    </Text>
                  </View>
                </View>

                {/* Project selector label */}
                <Text style={styles.sectionLabel}>
                  <Ionicons name="briefcase-outline" size={16} color={Colors.primary} />
                  {' '}Project <Text style={styles.required}>*</Text>
                </Text>

                {/* Project list */}
                {projectsLoading ? (
                  <View style={styles.loadingContainer}>
                    <ActivityIndicator size="small" color={Colors.primary} />
                    <Text style={styles.loadingText}>Loading projects…</Text>
                  </View>
                ) : projects.length === 0 ? (
                  <View style={styles.emptyProjects}>
                    <Ionicons name="folder-open-outline" size={32} color={Colors.textTertiary} />
                    <Text style={styles.emptyProjectsText}>No active projects found</Text>
                  </View>
                ) : (
                  <View style={styles.projectList}>
                    {projects.map((project) => {
                      const isSelected = project.id === selectedProjectId;
                      return (
                        <TouchableOpacity
                          key={project.id}
                          style={[
                            styles.projectItem,
                            isSelected && styles.projectItemSelected,
                          ]}
                          onPress={() => setSelectedProjectId(project.id)}
                          activeOpacity={0.7}
                        >
                          <View style={styles.projectItemLeft}>
                            <View
                              style={[
                                styles.projectRadio,
                                isSelected && styles.projectRadioSelected,
                              ]}
                            >
                              {isSelected && (
                                <Ionicons name="checkmark" size={12} color={Colors.surface} />
                              )}
                            </View>
                            <View style={styles.projectInfo}>
                              <Text
                                style={[
                                  styles.projectTitle,
                                  isSelected && styles.projectTitleSelected,
                                ]}
                                numberOfLines={1}
                              >
                                {project.title}
                              </Text>
                              <Text style={styles.projectStatus} numberOfLines={1}>
                                {project.status?.replace('_', ' ')}
                              </Text>
                            </View>
                          </View>
                          {isSelected && (
                            <Ionicons
                              name="chatbubble-outline"
                              size={18}
                              color={Colors.primary}
                            />
                          )}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}

                {/* Info box */}
                <View style={styles.infoBox}>
                  <Ionicons name="information-circle-outline" size={18} color={Colors.primary} />
                  <Text style={styles.infoText}>
                    This will send an inquiry message to {targetName.split(' ')[0] || 'them'} asking
                    about their availability for this date. They can respond via chat.
                  </Text>
                </View>

                {/* Send button */}
                <TouchableOpacity
                  style={[
                    styles.sendButton,
                    (!selectedProjectId || loading) && styles.sendButtonDisabled,
                  ]}
                  onPress={handleSend}
                  disabled={!selectedProjectId || loading}
                  activeOpacity={0.7}
                >
                  {loading ? (
                    <ActivityIndicator size="small" color={Colors.surface} />
                  ) : (
                    <Text style={styles.sendButtonText}>Send Inquiry</Text>
                  )}
                </TouchableOpacity>

                {/* Spacer for bottom safe area */}
                <View style={{ height: Spacing.xl }} />
              </>
            )}
          </ScrollView>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = {
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  } as const,
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Spacing.xl,
    borderTopRightRadius: Spacing.xl,
    maxHeight: '90%',
    paddingBottom: Spacing.xl,
  } as const,
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border,
    alignSelf: 'center',
    marginTop: Spacing.md,
    marginBottom: Spacing.sm,
  } as const,
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  } as const,
  headerTextContainer: {
    flex: 1,
  } as const,
  headerTitle: {
    ...Typography.h3,
    color: Colors.text,
  } as const,
  headerSubtitle: {
    ...Typography.small,
    color: Colors.textTertiary,
    marginTop: 2,
  } as const,
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  } as const,
  scrollView: {
    paddingHorizontal: Spacing.lg,
  } as const,
  successContainer: {
    alignItems: 'center',
    paddingVertical: Spacing.xl * 2,
  } as const,
  successIcon: {
    marginBottom: Spacing.md,
  } as const,
  successTitle: {
    ...Typography.h2,
    color: Colors.text,
    marginBottom: Spacing.sm,
  } as const,
  successSubtitle: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: Spacing.xl,
    lineHeight: 22,
  } as const,
  successName: {
    fontWeight: '600',
    color: Colors.text,
  } as const,
  doneButton: {
    backgroundColor: Colors.primary,
    borderRadius: Spacing.borderRadius,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    minWidth: 160,
  } as const,
  doneButtonText: {
    ...Typography.button,
    color: Colors.surface,
    textAlign: 'center',
  } as const,
  userCard: {
    backgroundColor: Colors.primaryLight,
    borderRadius: Spacing.borderRadius,
    padding: Spacing.md,
    marginTop: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  } as const,
  userCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  } as const,
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  } as const,
  avatarText: {
    ...Typography.captionBold,
    color: Colors.surface,
    fontSize: 16,
  } as const,
  userInfo: {
    flex: 1,
  } as const,
  userName: {
    ...Typography.bodyBold,
    color: Colors.text,
  } as const,
  userRole: {
    ...Typography.small,
    color: Colors.textSecondary,
  } as const,
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.sm,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  } as const,
  dateText: {
    ...Typography.body,
    color: Colors.text,
  } as const,
  dateLabel: {
    fontWeight: '600',
  } as const,
  sectionLabel: {
    ...Typography.captionBold,
    color: Colors.text,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: Spacing.md,
    marginBottom: Spacing.sm,
  } as const,
  required: {
    color: Colors.error,
  } as const,
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.lg,
  } as const,
  loadingText: {
    ...Typography.small,
    color: Colors.textSecondary,
  } as const,
  emptyProjects: {
    alignItems: 'center',
    paddingVertical: Spacing.xl,
  } as const,
  emptyProjectsText: {
    ...Typography.small,
    color: Colors.textTertiary,
    marginTop: Spacing.sm,
  } as const,
  projectList: {
    gap: Spacing.sm,
  } as const,
  projectItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.md,
    borderRadius: Spacing.borderRadius,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  } as const,
  projectItemSelected: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight,
  } as const,
  projectItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flex: 1,
  } as const,
  projectRadio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  } as const,
  projectRadioSelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  } as const,
  projectInfo: {
    flex: 1,
  } as const,
  projectTitle: {
    ...Typography.body,
    color: Colors.text,
  } as const,
  projectTitleSelected: {
    color: Colors.primary,
    fontWeight: '600',
  } as const,
  projectStatus: {
    ...Typography.small,
    color: Colors.textTertiary,
    textTransform: 'capitalize',
  } as const,
  infoBox: {
    flexDirection: 'row',
    gap: Spacing.sm,
    backgroundColor: Colors.primaryLight,
    borderRadius: Spacing.borderRadius,
    padding: Spacing.md,
    marginTop: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  } as const,
  infoText: {
    ...Typography.small,
    color: Colors.textSecondary,
    flex: 1,
    lineHeight: 18,
  } as const,
  sendButton: {
    backgroundColor: Colors.primary,
    borderRadius: Spacing.borderRadius,
    paddingVertical: Spacing.md,
    marginTop: Spacing.md,
    alignItems: 'center',
  } as const,
  sendButtonDisabled: {
    backgroundColor: Colors.textTertiary,
  } as const,
  sendButtonText: {
    ...Typography.button,
    color: Colors.surface,
  } as const,
};
