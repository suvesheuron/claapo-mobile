import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  StyleSheet,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Colors, Typography, Spacing, Shadows } from '../../theme';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import Avatar from '../../components/ui/Avatar';
import { getProjectsLimited } from '../../api/endpoints/projects';
import { getVendorEquipment } from '../../api/endpoints/search';
import { api } from '../../api/client';
import type { Project, User } from '../../types/models';

export default function BookingRequestScreen({ navigation, route }: any) {
  const targetUserId = route.params?.targetUserId as string;
  const targetUser = route.params?.targetUser as User | undefined;

  const [loading, setLoading] = useState(false);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [equipment, setEquipment] = useState<any[]>([]);
  const [loadingEquipment, setLoadingEquipment] = useState(false);

  // Form state
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [showProjectPicker, setShowProjectPicker] = useState(false);
  const [selectedDates, setSelectedDates] = useState<string[]>([]);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [rateOffered, setRateOffered] = useState('');
  const [message, setMessage] = useState('');
  const [selectedEquipment, setSelectedEquipment] = useState<string[]>([]);
  const [showEquipmentPicker, setShowEquipmentPicker] = useState(false);

  const isVendor = targetUser?.role === 'vendor';

  // Load projects
  useEffect(() => {
    const loadProjects = async () => {
      try {
        const allProjects = await getProjectsLimited(50);
        // Filter to active/open/draft projects only
        const activeProjects = allProjects.filter(
          (p) => ['active', 'open', 'draft'].includes(p.status),
        );
        setProjects(activeProjects);
      } catch (error: any) {
        console.error('Failed to load projects:', error);
        Alert.alert('Error', 'Failed to load projects');
      } finally {
        setLoadingProjects(false);
      }
    };

    loadProjects();
  }, []);

  // Load vendor equipment when project is selected and target is vendor
  useEffect(() => {
    if (!isVendor || !targetUserId) return;

    const loadEquipment = async () => {
      setLoadingEquipment(true);
      try {
        const equipList = await getVendorEquipment(targetUserId);
        setEquipment(equipList);
      } catch (error: any) {
        console.error('Failed to load equipment:', error);
      } finally {
        setLoadingEquipment(false);
      }
    };

    loadEquipment();
  }, [isVendor, targetUserId]);

  const handleDateSelect = (event: any, date?: Date) => {
    setShowDatePicker(Platform.OS === 'ios');

    if (!date || !selectedProject) return;

    // Validate date is within project range
    const start = selectedProject.startDate ? new Date(selectedProject.startDate) : null;
    const end = selectedProject.endDate ? new Date(selectedProject.endDate) : null;

    if (start && date < start) {
      Alert.alert('Invalid Date', 'Selected date is before project start date');
      return;
    }
    if (end && date > end) {
      Alert.alert('Invalid Date', 'Selected date is after project end date');
      return;
    }

    // Format as YYYY-MM-DD
    const dateStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

    // Toggle date (add/remove)
    if (selectedDates.includes(dateStr)) {
      setSelectedDates(selectedDates.filter((d) => d !== dateStr));
    } else {
      setSelectedDates([...selectedDates, dateStr].sort());
    }
  };

  const handleSubmit = async () => {
    // Validation
    if (!selectedProject) {
      Alert.alert('Validation Error', 'Please select a project');
      return;
    }
    if (selectedDates.length === 0) {
      Alert.alert('Validation Error', 'Please select at least one shoot date');
      return;
    }
    if (isVendor && selectedEquipment.length === 0) {
      Alert.alert('Validation Error', 'Please select at least one equipment item');
      return;
    }

    setLoading(true);
    try {
      const payload: any = {
        projectId: selectedProject.id,
        targetUserId,
        shootDates: selectedDates,
        rateOffered: rateOffered ? parseInt(rateOffered, 10) * 100 : undefined, // Convert to paise
        message: message.trim() || undefined,
      };

      // Add equipment if vendor
      if (isVendor && selectedEquipment.length > 0) {
        payload.vendorEquipmentId = selectedEquipment[0]; // Primary equipment
      }

      await api.post('/bookings/request', payload);

      Alert.alert('Success', 'Booking request sent successfully!', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (error: any) {
      console.error('Booking request failed:', error);
      Alert.alert('Error', error?.message || 'Failed to send booking request');
    } finally {
      setLoading(false);
    }
  };

  const getTargetDisplayName = () => {
    if (!targetUser) return 'Unknown';
    if (targetUser.role === 'individual') {
      return targetUser.individualProfile?.displayName ?? 'Unknown';
    }
    return targetUser.vendorProfile?.companyName ?? 'Unknown';
  };

  const getTargetRoleDisplay = () => {
    if (!targetUser) return '';
    if (targetUser.role === 'individual') {
      const profile = targetUser.individualProfile;
      if (profile?.skills && profile.skills.length > 0) {
        return profile.skills[0];
      }
      return 'Crew Member';
    }
    return targetUser.vendorProfile?.vendorServiceCategory ?? 'Vendor';
  };

  const getTargetRate = () => {
    if (!targetUser) return null;
    if (targetUser.role === 'individual') {
      return targetUser.individualProfile?.dailyBudget;
    }
    // For vendors, get from equipment
    if (equipment.length > 0 && equipment[0].dailyBudget) {
      return equipment[0].dailyBudget;
    }
    return null;
  };

  const targetRate = getTargetRate();

  // Render project selector
  const renderProjectSelector = () => {
    if (loadingProjects) {
      return (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color={Colors.primary} />
          <Text style={styles.loadingText}>Loading projects...</Text>
        </View>
      );
    }

    return (
      <View style={styles.selectorContainer}>
        <TouchableOpacity
          style={styles.selectorButton}
          onPress={() => setShowProjectPicker(!showProjectPicker)}
        >
          <Text style={[
            styles.selectorText,
            !selectedProject && styles.selectorPlaceholder,
          ]}>
            {selectedProject?.title || 'Select a project...'}
          </Text>
          <Ionicons
            name={showProjectPicker ? 'chevron-up' : 'chevron-down'}
            size={20}
            color={Colors.textTertiary}
          />
        </TouchableOpacity>

        {showProjectPicker && projects.length > 0 && (
          <View style={styles.dropdownMenu}>
            <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={false}>
              {projects.map((project) => (
                <TouchableOpacity
                  key={project.id}
                  style={[
                    styles.dropdownItem,
                    selectedProject?.id === project.id && styles.dropdownItemSelected,
                  ]}
                  onPress={() => {
                    setSelectedProject(project);
                    setShowProjectPicker(false);
                    setSelectedDates([]); // Reset dates when project changes
                  }}
                >
                  <Text style={[
                    styles.dropdownItemText,
                    selectedProject?.id === project.id && styles.dropdownItemTextSelected,
                  ]}>
                    {project.title}
                  </Text>
                  {project.startDate && project.endDate && (
                    <Text style={styles.dropdownItemSubtext}>
                      {new Date(project.startDate).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })} - {new Date(project.endDate).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </Text>
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}
      </View>
    );
  };

  // Render date picker
  const renderDatePicker = () => {
    if (!selectedProject) return null;

    return (
      <View style={styles.datePickerSection}>
        <View style={styles.datePickerHeader}>
          <Text style={styles.datePickerTitle}>Select Shoot Dates</Text>
          <TouchableOpacity
            onPress={() => setShowDatePicker(true)}
            style={styles.addDateButton}
          >
            <Ionicons name="add-circle-outline" size={20} color={Colors.primary} />
            <Text style={styles.addDateText}>Add Date</Text>
          </TouchableOpacity>
        </View>

        {selectedDates.length === 0 ? (
          <Text style={styles.datePlaceholder}>No dates selected</Text>
        ) : (
          <View style={styles.datesList}>
            {selectedDates.map((date) => (
              <View key={date} style={styles.dateChip}>
                <Text style={styles.dateChipText}>
                  {new Date(date + 'T00:00:00').toLocaleDateString('en-IN', {
                    month: 'short',
                    day: 'numeric',
                  })}
                </Text>
                <TouchableOpacity
                  onPress={() => setSelectedDates(selectedDates.filter((d) => d !== date))}
                  style={styles.dateRemoveButton}
                >
                  <Ionicons name="close-circle" size={16} color={Colors.error} />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        {showDatePicker && (
          <DateTimePicker
            value={
              selectedDates.length > 0
                ? new Date(selectedDates[selectedDates.length - 1] + 'T00:00:00')
                : selectedProject.startDate
                  ? new Date(selectedProject.startDate)
                  : new Date()
            }
            mode="date"
            display={Platform.OS === 'ios' ? 'inline' : 'default'}
            onChange={handleDateSelect}
            minimumDate={selectedProject.startDate ? new Date(selectedProject.startDate) : undefined}
            maximumDate={selectedProject.endDate ? new Date(selectedProject.endDate) : undefined}
          />
        )}

        <Text style={styles.dateHint}>
          Select specific dates within project range
        </Text>
      </View>
    );
  };

  // Render equipment selector
  const renderEquipmentSelector = () => {
    if (!isVendor) return null;

    if (loadingEquipment) {
      return (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color={Colors.primary} />
          <Text style={styles.loadingText}>Loading equipment...</Text>
        </View>
      );
    }

    if (equipment.length === 0) {
      return (
        <View style={styles.emptyEquipment}>
          <Ionicons name="cube-outline" size={32} color={Colors.textTertiary} />
          <Text style={styles.emptyEquipmentText}>No equipment available</Text>
        </View>
      );
    }

    return (
      <View style={styles.equipmentSection}>
        <Text style={styles.equipmentTitle}>Select Equipment</Text>
        {equipment.map((item) => {
          const isSelected = selectedEquipment.includes(item.id);
          return (
            <TouchableOpacity
              key={item.id}
              style={[
                styles.equipmentItem,
                isSelected && styles.equipmentItemSelected,
              ]}
              onPress={() => {
                if (isSelected) {
                  setSelectedEquipment(selectedEquipment.filter((id) => id !== item.id));
                } else {
                  setSelectedEquipment([...selectedEquipment, item.id]);
                }
              }}
            >
              <View style={styles.equipmentInfo}>
                <Ionicons
                  name={isSelected ? 'checkbox-outline' : 'square-outline'}
                  size={20}
                  color={isSelected ? Colors.primary : Colors.textTertiary}
                />
                <View style={styles.equipmentDetails}>
                  <Text style={styles.equipmentName}>{item.name}</Text>
                  {item.dailyBudget && (
                    <Text style={styles.equipmentRate}>
                      ₹{(item.dailyBudget / 100).toLocaleString('en-IN')}/day
                    </Text>
                  )}
                </View>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} activeOpacity={0.7}>
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Book {isVendor ? 'Vendor' : 'Crew'}</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* Target User Card */}
        <View style={styles.userCard}>
          <Avatar
            src={
              targetUser?.role === 'individual'
                ? targetUser.individualProfile?.avatarKey
                : targetUser.vendorProfile?.logoKey
            }
            name={getTargetDisplayName()}
            size="md"
          />
          <View style={styles.userCardInfo}>
            <Text style={styles.userCardName}>{getTargetDisplayName()}</Text>
            <Text style={styles.userCardRole}>{getTargetRoleDisplay()}</Text>
            {targetRate && (
              <Text style={styles.userCardRate}>
                ₹{(targetRate / 100).toLocaleString('en-IN')}/day
              </Text>
            )}
          </View>
        </View>

        {/* Project Selection */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="briefcase-outline" size={20} color={Colors.primary} />
            <Text style={styles.sectionTitle}>Select Project</Text>
          </View>
          {renderProjectSelector()}
        </View>

        {/* Date Selection */}
        {selectedProject && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Ionicons name="calendar-outline" size={20} color={Colors.primary} />
              <Text style={styles.sectionTitle}>Select Dates</Text>
            </View>
            {renderDatePicker()}
          </View>
        )}

        {/* Equipment Selection (Vendor Only) */}
        {isVendor && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Ionicons name="cube-outline" size={20} color={Colors.primary} />
              <Text style={styles.sectionTitle}>Equipment</Text>
            </View>
            {renderEquipmentSelector()}
          </View>
        )}

        {/* Rate Offered */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="cash-outline" size={20} color={Colors.primary} />
            <Text style={styles.sectionTitle}>Rate Offered (Optional)</Text>
          </View>
          <Input
            label="Daily Rate (₹)"
            value={rateOffered}
            onChangeText={setRateOffered}
            placeholder="Enter amount in INR"
            keyboardType="numeric"
          />
        </View>

        {/* Message */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="chatbubble-outline" size={20} color={Colors.primary} />
            <Text style={styles.sectionTitle}>Message (Optional)</Text>
          </View>
          <Input
            label="Message"
            value={message}
            onChangeText={setMessage}
            placeholder="Add a message to the crew/vendor..."
            multiline
          />
        </View>
      </ScrollView>

      {/* Submit Button */}
      <View style={styles.footer}>
        <Button
          title="Send Booking Request"
          onPress={handleSubmit}
          loading={loading}
          fullWidth
          size="lg"
          icon="paper-plane-outline"
        />
      </View>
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
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.screenPadding,
    paddingBottom: Spacing.xxxl,
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
    ...Shadows.sm,
  },
  userCardInfo: {
    flex: 1,
    marginLeft: Spacing.md,
  },
  userCardName: {
    ...Typography.bodyBold,
    color: Colors.text,
    marginBottom: 2,
  },
  userCardRole: {
    ...Typography.small,
    color: Colors.textSecondary,
    marginBottom: 2,
  },
  userCardRate: {
    ...Typography.smallBold,
    color: Colors.primary,
  },
  section: {
    marginBottom: Spacing.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
    gap: Spacing.sm,
  },
  sectionTitle: {
    ...Typography.bodyBold,
    color: Colors.text,
  },
  selectorContainer: {
    position: 'relative',
  },
  selectorButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.lg,
    backgroundColor: Colors.surface,
    borderRadius: Spacing.borderRadius,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  selectorText: {
    ...Typography.body,
    color: Colors.text,
    flex: 1,
  },
  selectorPlaceholder: {
    color: Colors.textTertiary,
  },
  dropdownMenu: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    backgroundColor: Colors.surface,
    borderRadius: Spacing.borderRadius,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    maxHeight: 250,
    zIndex: 1000,
    marginTop: Spacing.xs,
    ...Shadows.md,
  },
  dropdownItem: {
    padding: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  dropdownItemSelected: {
    backgroundColor: Colors.primaryLight,
  },
  dropdownItemText: {
    ...Typography.body,
    color: Colors.text,
    marginBottom: 2,
  },
  dropdownItemTextSelected: {
    color: Colors.primary,
    fontWeight: '700',
  },
  dropdownItemSubtext: {
    ...Typography.small,
    color: Colors.textSecondary,
  },
  datePickerSection: {
    backgroundColor: Colors.surface,
    borderRadius: Spacing.borderRadius,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  datePickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  datePickerTitle: {
    ...Typography.bodyBold,
    color: Colors.text,
  },
  addDateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  addDateText: {
    ...Typography.captionBold,
    color: Colors.primary,
  },
  datePlaceholder: {
    ...Typography.body,
    color: Colors.textTertiary,
    marginBottom: Spacing.md,
  },
  datesList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  dateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primaryLight,
    borderRadius: Spacing.borderRadiusFull,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    gap: Spacing.xs,
  },
  dateChipText: {
    ...Typography.captionBold,
    color: Colors.primary,
  },
  dateRemoveButton: {
    padding: 2,
  },
  dateHint: {
    ...Typography.small,
    color: Colors.textTertiary,
    marginTop: Spacing.sm,
  },
  equipmentSection: {
    backgroundColor: Colors.surface,
    borderRadius: Spacing.borderRadius,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  equipmentTitle: {
    ...Typography.bodyBold,
    color: Colors.text,
    marginBottom: Spacing.md,
  },
  equipmentItem: {
    padding: Spacing.md,
    borderRadius: Spacing.borderRadius,
    marginBottom: Spacing.sm,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  equipmentItemSelected: {
    backgroundColor: Colors.primaryLight,
    borderColor: Colors.primary,
  },
  equipmentInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  equipmentDetails: {
    flex: 1,
  },
  equipmentName: {
    ...Typography.body,
    color: Colors.text,
    marginBottom: 2,
  },
  equipmentRate: {
    ...Typography.smallBold,
    color: Colors.primary,
  },
  emptyEquipment: {
    alignItems: 'center',
    padding: Spacing.xxl,
    backgroundColor: Colors.surface,
    borderRadius: Spacing.borderRadius,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  emptyEquipmentText: {
    ...Typography.body,
    color: Colors.textTertiary,
    marginTop: Spacing.md,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
    gap: Spacing.sm,
  },
  loadingText: {
    ...Typography.body,
    color: Colors.textSecondary,
  },
  footer: {
    padding: Spacing.screenPadding,
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
});
