import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  StyleSheet,
  Platform,
  BackHandler,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, Shadows } from '../../theme';
import DateTimePicker from '@react-native-community/datetimepicker';
import { createProject, CreateProjectPayload, updateProject } from '../../api/endpoints/projects';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import { Project } from '../../types/models';

const TOTAL_STEPS = 3;

interface Props {
  navigation: any;
  route: any;
}

const CreateProjectScreen: React.FC<Props> = ({ navigation, route }) => {
  const editingProject = route?.params?.project as Project | undefined;
  const isEditMode = !!editingProject;
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);

  // Step 1
  const [title, setTitle] = useState(editingProject?.title ?? '');
  const [description, setDescription] = useState(editingProject?.description ?? '');
  const [productionHouseName, setProductionHouseName] = useState(
    editingProject?.productionHouseName ?? '',
  );

  // Step 2
  const [startDate, setStartDate] = useState(
    editingProject?.startDate?.slice(0, 10) ?? '',
  );
  const [endDate, setEndDate] = useState(
    editingProject?.endDate?.slice(0, 10) ?? '',
  );
  const [deliveryDate, setDeliveryDate] = useState(
    editingProject?.deliveryDate?.slice(0, 10) ?? '',
  );
  const [shootDates, setShootDates] = useState<string[]>(
    editingProject?.shootDates?.map((d) => d.slice(0, 10)) ?? [],
  );
  const [shootLocations, setShootLocations] = useState<string[]>(
    editingProject?.shootLocations ?? [''],
  );
  const [locationCity, setLocationCity] = useState(editingProject?.locationCity ?? '');

  const [startPickerVisible, setStartPickerVisible] = useState(false);
  const [endPickerVisible, setEndPickerVisible] = useState(false);
  const [deliveryPickerVisible, setDeliveryPickerVisible] = useState(false);
  const [shootPickerVisible, setShootPickerVisible] = useState(false);

  // Step 3
  const [budget, setBudget] = useState(
    editingProject?.budget != null ? String(editingProject.budget) : '',
  );

  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateStep1 = (): boolean => {
    const e: Record<string, string> = {};
    if (!title.trim()) e.title = 'Title is required';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const validateStep2 = (): boolean => {
    const e: Record<string, string> = {};
    if (!startDate.trim()) e.startDate = 'Start date is required (YYYY-MM-DD)';
    if (!endDate.trim()) e.endDate = 'End date is required (YYYY-MM-DD)';
    const startDt = startDate.trim() ? parseYMD(startDate.trim()) : null;
    const endDt = endDate.trim() ? parseYMD(endDate.trim()) : null;
    if (startDt && endDt && startDt > endDt) {
      e.endDate = 'End date must be on or after Start date';
    }
    const deliveryDt = deliveryDate.trim() ? parseYMD(deliveryDate.trim()) : null;
    if (deliveryDt && endDt && deliveryDt < endDt) {
      e.deliveryDate = 'Delivery date must be on or after End date';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const toYMD = (date: Date): string => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const parseYMD = (ymd: string): Date | null => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
    if (!match) return null;
    const y = Number(match[1]);
    const m = Number(match[2]);
    const d = Number(match[3]);
    const dt = new Date(y, m - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
    return dt;
  };

  const isWithinInclusive = (date: Date, start?: string, end?: string): boolean => {
    const startDt = start ? parseYMD(start) : null;
    const endDt = end ? parseYMD(end) : null;
    if (startDt && date < startDt) return false;
    if (endDt && date > endDt) return false;
    return true;
  };

  const handleNext = () => {
    if (step === 1 && !validateStep1()) return;
    if (step === 2 && !validateStep2()) return;
    setStep(step + 1);
  };

  const handleBack = useCallback(() => {
    // If any picker is open, close it first so navigation isn't swallowed.
    if (startPickerVisible || endPickerVisible || shootPickerVisible || deliveryPickerVisible) {
      setStartPickerVisible(false);
      setEndPickerVisible(false);
      setShootPickerVisible(false);
      setDeliveryPickerVisible(false);
      return;
    }

    if (step > 1) {
      setStep(step - 1);
      return;
    }

    if (navigation?.canGoBack?.()) {
      navigation.goBack();
      return;
    }

    // Fallback (should rarely happen, but prevents a dead-end screen).
    navigation?.navigate?.('ProjectsList');
  }, [
    step,
    navigation,
    startPickerVisible,
    endPickerVisible,
    shootPickerVisible,
    deliveryPickerVisible,
  ]);

  // Android hardware back support (same behavior as header back).
  useEffect(() => {
    if (Platform.OS !== 'android') return;

    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      handleBack();
      return true; // we handled it
    });

    return () => sub.remove();
  }, [handleBack]);

  const handleCreate = async () => {
    const filteredShootLocations = shootLocations.map((s) => s.trim()).filter(Boolean);

    const payload: CreateProjectPayload = {
      title: title.trim(),
      description: description.trim() || undefined,
      productionHouseName: productionHouseName.trim() || undefined,
      startDate: startDate.trim(),
      endDate: endDate.trim(),
      deliveryDate: deliveryDate.trim() || undefined,
      shootDates: shootDates.length > 0 ? shootDates : undefined,
      shootLocations: filteredShootLocations.length > 0 ? filteredShootLocations : undefined,
      locationCity: locationCity.trim() || undefined,
      budget: budget ? parseInt(budget, 10) : undefined,
    };

    setLoading(true);
    try {
      if (isEditMode && editingProject?.id) {
        await updateProject(editingProject.id, payload);
      } else {
        await createProject(payload);
      }
      Alert.alert('Success', isEditMode ? 'Project updated successfully.' : 'Project created successfully.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to create project.');
    } finally {
      setLoading(false);
    }
  };

  const renderProgressDots = () => (
    <View style={styles.progressRow}>
      {Array.from({ length: TOTAL_STEPS }, (_, i) => (
        <View
          key={i}
          style={[
            styles.progressDot,
            i + 1 <= step && styles.progressDotActive,
          ]}
        />
      ))}
    </View>
  );

  const renderStep1 = () => (
    <>
      <Text style={styles.stepTitle}>Basic Information</Text>
      <Text style={styles.stepSubtitle}>
        Tell us about your project.
      </Text>

      <Input
        label="Project Title"
        value={title}
        onChangeText={setTitle}
        placeholder="e.g. Short Film - Mumbai"
        error={errors.title}
        leftIcon="film-outline"
      />

      <Input
        label="Description"
        value={description}
        onChangeText={setDescription}
        placeholder="Brief description of the project..."
        multiline
      />

      <Input
        label="Production House Name"
        value={productionHouseName}
        onChangeText={setProductionHouseName}
        placeholder="e.g. ABC Productions"
        leftIcon="business-outline"
      />
    </>
  );

  const renderStep2 = () => (
    <>
      <Text style={styles.stepTitle}>Schedule & Location</Text>
      <Text style={styles.stepSubtitle}>
        Set the dates and location for your project.
      </Text>

      <TouchableOpacity
        activeOpacity={0.7}
        onPress={() => setStartPickerVisible(true)}
      >
        <Input
          label="Start Date"
          value={startDate}
          onChangeText={() => {}}
          placeholder="YYYY-MM-DD"
          error={errors.startDate}
          editable={false}
          leftIcon="calendar-outline"
        />
      </TouchableOpacity>

      <TouchableOpacity
        activeOpacity={0.7}
        onPress={() => setEndPickerVisible(true)}
      >
        <Input
          label="End Date"
          value={endDate}
          onChangeText={() => {}}
          placeholder="YYYY-MM-DD"
          error={errors.endDate}
          editable={false}
          leftIcon="calendar-outline"
        />
      </TouchableOpacity>

      <TouchableOpacity
        activeOpacity={0.7}
        onPress={() => setDeliveryPickerVisible(true)}
      >
        <Input
          label="Delivery Date (optional)"
          value={deliveryDate}
          onChangeText={() => {}}
          placeholder="YYYY-MM-DD"
          error={errors.deliveryDate}
          editable={false}
          leftIcon="calendar-outline"
        />
      </TouchableOpacity>

      <View style={styles.shootDatesSection}>
        <Text style={styles.shootDatesLabel}>Shoot Dates</Text>

        {shootDates.length === 0 ? (
          <Text style={styles.shootDatesPlaceholder}>Not set</Text>
        ) : (
          <View style={styles.shootDatesList}>
            {shootDates.map((d) => (
              <View key={d} style={styles.shootDateChip}>
                <Text style={styles.shootDateChipText}>{d}</Text>
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => setShootDates((prev) => prev.filter((x) => x !== d))}
                  style={styles.shootDateRemoveBtn}
                >
                  <Ionicons name="trash-outline" size={16} color={Colors.error} />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => setShootPickerVisible(true)}
          style={styles.addShootDateBtn}
        >
          <Ionicons name="add-circle-outline" size={20} color={Colors.primary} />
          <Text style={styles.addShootDateText}>Add Shoot Date</Text>
        </TouchableOpacity>
      </View>

      {startPickerVisible && (
        <DateTimePicker
          value={parseYMD(startDate) ?? new Date()}
          mode="date"
          display={Platform.OS === 'ios' ? 'inline' : 'default'}
          onChange={(event, selected) => {
            setStartPickerVisible(false);
            if (!selected) return;
            const picked = toYMD(selected);
            if (endDate.trim()) {
              const endDt = parseYMD(endDate.trim());
              const pickedDt = parseYMD(picked);
              if (endDt && pickedDt && pickedDt > endDt) {
                Alert.alert(
                  'Invalid date',
                  'Start date must be on or before End date.',
                );
                return;
              }
            }
            setStartDate(picked);
          }}
        />
      )}

      {endPickerVisible && (
        <DateTimePicker
          value={parseYMD(endDate) ?? new Date()}
          mode="date"
          display={Platform.OS === 'ios' ? 'inline' : 'default'}
          onChange={(event, selected) => {
            setEndPickerVisible(false);
            if (!selected) return;
            const picked = toYMD(selected);
            if (startDate.trim()) {
              const startDt = parseYMD(startDate.trim());
              const pickedDt = parseYMD(picked);
              if (startDt && pickedDt && pickedDt < startDt) {
                Alert.alert(
                  'Invalid date',
                  'End date must be on or after Start date.',
                );
                return;
              }
            }
            setEndDate(picked);
          }}
        />
      )}

      {deliveryPickerVisible && (
        <DateTimePicker
          value={
            parseYMD(deliveryDate) ??
            parseYMD(endDate) ??
            parseYMD(startDate) ??
            new Date()
          }
          mode="date"
          display={Platform.OS === 'ios' ? 'inline' : 'default'}
          onChange={(event, selected) => {
            setDeliveryPickerVisible(false);
            if (!selected) return;
            const picked = toYMD(selected);
            if (endDate.trim()) {
              const endDt = parseYMD(endDate.trim());
              const pickedDt = parseYMD(picked);
              if (endDt && pickedDt && pickedDt < endDt) {
                Alert.alert(
                  'Invalid date',
                  'Delivery date must be on or after End date.',
                );
                return;
              }
            }
            setDeliveryDate(picked);
          }}
        />
      )}

      {shootPickerVisible && (
        <DateTimePicker
          value={
            parseYMD(shootDates[shootDates.length - 1] ?? '') ??
            parseYMD(startDate) ??
            new Date()
          }
          mode="date"
          display={Platform.OS === 'ios' ? 'inline' : 'default'}
          onChange={(event, selected) => {
            setShootPickerVisible(false);
            if (!selected) return;
            if (!isWithinInclusive(selected, startDate || undefined, endDate || undefined)) {
              Alert.alert('Invalid date', 'Shoot date must be within Start and End date.');
              return;
            }
            const picked = toYMD(selected);
            setShootDates((prev) =>
              prev.includes(picked)
                ? prev
                : [...prev, picked].sort((a, b) => a.localeCompare(b)),
            );
          }}
        />
      )}

      <Input
        label="Location City"
        value={locationCity}
        onChangeText={setLocationCity}
        placeholder="e.g. Mumbai"
        leftIcon="location-outline"
      />

      <View style={styles.shootLocationsSection}>
        <View style={styles.shootLocationsHeader}>
          <Text style={styles.shootLocationsLabel}>Shoot Locations</Text>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => setShootLocations((prev) => [...prev, ''])}
            style={styles.addLocationBtn}
          >
            <Ionicons name="add-circle-outline" size={18} color={Colors.primary} />
            <Text style={styles.addLocationText}>Add Location</Text>
          </TouchableOpacity>
        </View>

        {shootLocations.map((loc, index) => (
          <View key={index} style={styles.locationInputRow}>
            <View style={styles.locationInputWrapper}>
              <Ionicons name="location-outline" size={18} color={Colors.textTertiary} style={styles.locationIcon} />
              <Input
                label=""
                value={loc}
                onChangeText={(val) => {
                  const updated = [...shootLocations];
                  updated[index] = val;
                  setShootLocations(updated);
                }}
                placeholder={`Location ${index + 1} e.g., Ladakh`}
                leftIcon={undefined}
              />
            </View>
            {shootLocations.length > 1 && (
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setShootLocations((prev) => prev.filter((_, i) => i !== index))}
                style={styles.removeLocationBtn}
              >
                <Ionicons name="close-circle-outline" size={20} color={Colors.error} />
              </TouchableOpacity>
            )}
          </View>
        ))}
      </View>
    </>
  );

  const renderStep3 = () => (
    <>
      <Text style={styles.stepTitle}>Budget</Text>
      <Text style={styles.stepSubtitle}>
        Set your project budget (optional).
      </Text>

      <View style={styles.budgetField}>
        <Input
          label="Budget (paise)"
          value={budget}
          onChangeText={setBudget}
          placeholder="e.g. 5000000"
          keyboardType="numeric"
        />
      </View>
    </>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack} activeOpacity={0.7}>
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{isEditMode ? 'Edit Project' : 'Create Project'}</Text>
        <View style={{ width: 24 }} />
      </View>

      {renderProgressDots()}

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {step === 1 && renderStep1()}
        {step === 2 && renderStep2()}
        {step === 3 && renderStep3()}
      </ScrollView>

      <View style={styles.footer}>
        {step < TOTAL_STEPS ? (
          <Button title="Next" onPress={handleNext} fullWidth icon="arrow-forward" />
        ) : (
          <Button
            title={isEditMode ? 'Update Project' : 'Create Project'}
            onPress={handleCreate}
            loading={loading}
            fullWidth
            icon="checkmark-circle-outline"
          />
        )}
      </View>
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
  progressRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    gap: Spacing.sm,
  },
  progressDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.border,
  },
  progressDotActive: {
    backgroundColor: Colors.primary,
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.screenPadding,
    paddingBottom: Spacing.xxxl,
  },
  stepTitle: {
    ...Typography.h2,
    color: Colors.text,
    marginBottom: Spacing.xs,
  },
  stepSubtitle: {
    ...Typography.body,
    color: Colors.textSecondary,
    marginBottom: Spacing.xxl,
  },
  budgetField: {
    marginBottom: Spacing.md,
  },
  rolesHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.lg,
    marginTop: Spacing.md,
  },
  rolesTitle: {
    ...Typography.bodyBold,
    color: Colors.text,
  },
  addRoleButton: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  addRoleText: {
    ...Typography.captionBold,
    color: Colors.primary,
    marginLeft: Spacing.xs,
  },
  roleCard: {
    backgroundColor: Colors.surface,
    borderRadius: Spacing.borderRadius,
    padding: Spacing.cardPadding,
    marginBottom: Spacing.lg,
    ...Shadows.sm,
  },
  roleCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  roleCardTitle: {
    ...Typography.captionBold,
    color: Colors.textSecondary,
  },
  footer: {
    padding: Spacing.screenPadding,
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
  shootDatesSection: {
    marginTop: Spacing.lg,
    marginBottom: Spacing.lg,
    gap: Spacing.sm,
  },
  shootDatesLabel: {
    ...Typography.captionBold,
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  shootDatesPlaceholder: {
    ...Typography.body,
    color: Colors.textTertiary,
  },
  shootDatesList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  shootDateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primaryLight,
    borderRadius: Spacing.borderRadiusFull,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  shootDateChipText: {
    ...Typography.captionBold,
    color: Colors.primary,
  },
  shootDateRemoveBtn: {
    marginLeft: Spacing.sm,
    padding: Spacing.xs,
    borderRadius: Spacing.borderRadius,
    backgroundColor: Colors.surface,
  },
  addShootDateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingVertical: Spacing.sm,
    gap: Spacing.sm,
    borderRadius: Spacing.borderRadius,
  },
  addShootDateText: {
    ...Typography.captionBold,
    color: Colors.primary,
  },
  shootLocationsSection: {
    marginTop: Spacing.lg,
    marginBottom: Spacing.lg,
    gap: Spacing.sm,
  },
  shootLocationsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  shootLocationsLabel: {
    ...Typography.captionBold,
    color: Colors.text,
  },
  addLocationBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  addLocationText: {
    ...Typography.captionBold,
    color: Colors.primary,
  },
  locationInputRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  locationInputWrapper: {
    flex: 1,
  },
  locationIcon: {
    position: 'absolute',
    left: 12,
    top: 14,
    zIndex: 1,
  },
  removeLocationBtn: {
    padding: Spacing.xs,
    marginTop: Spacing.sm,
  },
});

export default CreateProjectScreen;
