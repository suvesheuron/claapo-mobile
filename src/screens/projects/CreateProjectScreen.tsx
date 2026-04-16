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
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Colors, Typography, Spacing, Shadows } from '../../theme';
import { createProject, CreateProjectPayload, updateProject } from '../../api/endpoints/projects';
import { formatPaise } from '../../utils/currency';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import { Project } from '../../types/models';

// ─── Helpers ────────────────────────────────────────────────────────────────

function toYMD(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseYMD(ymd: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
  return dt;
}

function formatDateDisplay(ymd: string): string {
  const d = parseYMD(ymd);
  if (!d) return ymd;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function computeDuration(startDate: string, endDate: string): string {
  if (!startDate || !endDate) return 'Not set';
  const s = parseYMD(startDate);
  const e = parseYMD(endDate);
  if (!s || !e) return 'Not set';
  const days = Math.max(1, Math.round((e.getTime() - s.getTime()) / 86_400_000) + 1);
  return `${days} day${days > 1 ? 's' : ''}`;
}

function isoDateOnly(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toISOString().slice(0, 10);
}

// ─── Screen ─────────────────────────────────────────────────────────────────

interface Props {
  navigation: any;
  route: any;
}

const CreateProjectScreen: React.FC<Props> = ({ navigation, route }) => {
  const editingProject = route?.params?.project as Project | undefined;
  const isEditMode = !!editingProject;

  // Form state
  const [title, setTitle] = useState(editingProject?.title ?? '');
  const [description, setDescription] = useState(editingProject?.description ?? '');
  const [startDate, setStartDate] = useState(editingProject?.startDate ? isoDateOnly(editingProject.startDate) : '');
  const [endDate, setEndDate] = useState(editingProject?.endDate ? isoDateOnly(editingProject.endDate) : '');
  const [shootDates, setShootDates] = useState<string[]>(
    editingProject?.shootDates?.length
      ? editingProject.shootDates.map((d) => isoDateOnly(d))
      : [''],
  );
  const [shootLocations, setShootLocations] = useState<string[]>(
    editingProject?.shootLocations?.length ? editingProject.shootLocations : [''],
  );
  const [budget, setBudget] = useState(
    editingProject?.budget != null && editingProject.budget > 0
      ? String(editingProject.budget)
      : '',
  );

  // UI state
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [startPickerVisible, setStartPickerVisible] = useState(false);
  const [endPickerVisible, setEndPickerVisible] = useState(false);
  const [shootPickerVisible, setShootPickerVisible] = useState(false);

  const [shootPickerIndex, setShootPickerIndex] = useState(0);

  // ─── Dynamic list helpers ─────────────────────────────────────────────────

  const addShootDate = () => {
    setShootDates((prev) => [...prev, '']);
    setShootLocations((prev) => [...prev, '']);
  };
  const removeShootDate = (i: number) => {
    setShootDates((prev) => prev.filter((_, idx) => idx !== i));
    setShootLocations((prev) => prev.filter((_, idx) => idx !== i));
  };
  const updateShootDate = (i: number, val: string) =>
    setShootDates((prev) => prev.map((v, idx) => (idx === i ? val : v)));
  const updateShootLocation = (i: number, val: string) =>
    setShootLocations((prev) => prev.map((v, idx) => (idx === i ? val : v)));

  // ─── Computed values ──────────────────────────────────────────────────────

  const duration = computeDuration(startDate, endDate);
  const dateLocationPairs = shootDates.map((date, index) => ({
    date: date.trim(),
    location: (shootLocations[index] ?? '').trim(),
  }));
  const validDateLocationPairs = dateLocationPairs.filter((p) => p.date);

  // ─── Navigation ───────────────────────────────────────────────────────────

  const handleBack = useCallback(() => {
    if (startPickerVisible || endPickerVisible || shootPickerVisible) {
      setStartPickerVisible(false);
      setEndPickerVisible(false);
      setShootPickerVisible(false);
      return;
    }
    if (navigation?.canGoBack?.()) {
      navigation.goBack();
      return;
    }
    navigation?.navigate?.('ProjectsList');
  }, [startPickerVisible, endPickerVisible, shootPickerVisible, navigation]);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (startPickerVisible || endPickerVisible || shootPickerVisible) {
        handleBack();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [handleBack, startPickerVisible, endPickerVisible, shootPickerVisible]);

  // ─── Submit ───────────────────────────────────────────────────────────────

  const handleSubmit = async () => {
    setError(null);

    // Validation (same as web)
    if (!title.trim()) {
      setError('Project name is required.');
      return;
    }
    if (!startDate) {
      setError('Start date is required.');
      return;
    }
    if (!endDate) {
      setError('End date is required.');
      return;
    }
    const parsedStartDate = parseYMD(startDate);
    const parsedEndDate = parseYMD(endDate);
    if (parsedStartDate && parsedEndDate && parsedEndDate.getTime() < parsedStartDate.getTime()) {
      setError('End date cannot be earlier than start date.');
      return;
    }
    if (!validDateLocationPairs.length) {
      setError('At least one project date is required.');
      return;
    }
    if (validDateLocationPairs.some((p) => !p.location)) {
      setError('Please add a location for each project date.');
      return;
    }

    setLoading(true);
    try {
      const payload: CreateProjectPayload = {
        title: title.trim(),
        description: description.trim() || undefined,
        startDate: startDate || '',
        endDate: endDate || '',
        shootDates: validDateLocationPairs.map((p) => p.date),
        shootLocations: validDateLocationPairs.map((p) => p.location),
        budget: budget ? Math.round(parseFloat(budget)) : undefined,
      };

      if (isEditMode && editingProject?.id) {
        await updateProject(editingProject.id, payload);
      } else {
        await createProject(payload);
      }

      Alert.alert(
        'Success',
        isEditMode ? 'Project updated successfully.' : 'Project created successfully.',
        [{ text: 'OK', onPress: () => navigation.goBack() }],
      );
    } catch (err: any) {
      const msg = err?.message ?? 'Failed to create project.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  // ─── Render: Date input with calendar icon ────────────────────────────────

  const renderDateInput = (
    label: string,
    value: string,
    required: boolean,
    onPress: () => void,
    errorText?: string,
  ) => (
    <View style={styles.dateField}>
      <Text style={styles.dateLabel}>
        {label}
        {required && <Text style={styles.requiredAsterisk}> *</Text>}
      </Text>
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={onPress}
        style={[
          styles.dateButton,
          errorText && styles.dateButtonError,
        ]}
      >
        <Ionicons name="calendar-outline" size={16} color={Colors.textTertiary} />
        <Text style={[styles.dateButtonText, !value && styles.dateButtonPlaceholder]}>
          {value ? formatDateDisplay(value) : 'Select date'}
        </Text>
      </TouchableOpacity>
      {errorText ? <Text style={styles.errorText}>{errorText}</Text> : null}
    </View>
  );

  // ─── Render: Shoot date row ───────────────────────────────────────────────

  const renderShootDateRow = (date: string, index: number) => (
    <View key={`shoot-${index}`} style={styles.shootDateRow}>
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={() => {
          setShootPickerIndex(index);
          setShootPickerVisible(true);
        }}
        style={[styles.shootDateButton, { flex: 1.05 }]}
      >
        <Ionicons name="calendar-outline" size={14} color={Colors.textTertiary} />
        <Text style={[styles.shootDateText, !date && styles.shootDatePlaceholder]}>
          {date ? formatDateDisplay(date) : 'Project date'}
        </Text>
      </TouchableOpacity>
      <View style={{ flex: 1.35 }}>
        <Input
          label=""
          value={shootLocations[index] ?? ''}
          onChangeText={(val) => updateShootLocation(index, val)}
          placeholder="Location for this date"
          leftIcon="location-outline"
          containerStyle={{ marginBottom: 0 }}
        />
      </View>
      {shootDates.length > 1 && (
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => removeShootDate(index)}
          style={styles.shootDateRemoveBtn}
        >
          <Ionicons name="close-circle-outline" size={18} color={Colors.error} />
        </TouchableOpacity>
      )}
    </View>
  );

  // ─── Main Render ──────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header — matches web: back link, icon + title, subtitle */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack} activeOpacity={0.7} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={Colors.textSecondary} />
        </TouchableOpacity>
        <View style={styles.headerIconTitle}>
          <View style={styles.headerIconContainer}>
            <Ionicons name="folder-outline" size={20} color={Colors.surface} />
          </View>
          <View>
            <Text style={styles.headerTitle}>
              {isEditMode ? 'Edit Project' : 'Create New Project'}
            </Text>
            <Text style={styles.headerSubtitle}>
              {isEditMode
                ? 'Update project details and shoot information'
                : 'Set up your project to start hiring crew and vendors'}
            </Text>
          </View>
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Project Information Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="information-circle" size={18} color={Colors.primary} />
            <Text style={styles.sectionTitle}>Project Information</Text>
          </View>

          {/* Project Name */}
          <Input
            label="Project Name"
            value={title}
            onChangeText={setTitle}
            placeholder="e.g., Summer Commercial Campaign 2025"
            required
          />

          {/* Description */}
          <Input
            label="Project Description"
            value={description}
            onChangeText={setDescription}
            placeholder="Brief description of the project, genre, and requirements..."
            multiline
          />

          {/* Date fields */}
          {renderDateInput('Start Date', startDate, true, () => setStartPickerVisible(true))}
          {renderDateInput('End Date', endDate, true, () => setEndPickerVisible(true), undefined)}

          {/* Shoot Dates — REQUIRED */}
          <View style={styles.shootDatesSection}>
            <View style={styles.shootDatesHeader}>
              <Text style={styles.shootDatesLabel}>
                Project Dates <Text style={styles.requiredAsterisk}>*</Text>
              </Text>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={addShootDate}
                style={styles.addShootDateBtn}
              >
                <Ionicons name="add-circle-outline" size={18} color={Colors.primary} />
                <Text style={styles.addShootDateText}>Add Date</Text>
              </TouchableOpacity>
            </View>
            {shootDates.map((d, i) => renderShootDateRow(d, i))}
          </View>

          {/* Budget */}
          <View style={styles.budgetField}>
            <Input
              label="Total Budget (INR)"
              value={budget}
              onChangeText={setBudget}
              placeholder="e.g., 500000"
              keyboardType="numeric"
              leftIcon="cash-outline"
            />
            {budget && !isNaN(parseFloat(budget)) && (
              <Text style={styles.budgetDisplay}>
                {formatPaise(Math.round(parseFloat(budget)))}
              </Text>
            )}
          </View>
        </View>

        {/* Project Summary — mobile adaptation of web's sticky sidebar */}
        <View style={styles.summarySection}>
          <View style={styles.sectionHeader}>
            <Ionicons name="clipboard-outline" size={18} color={Colors.primary} />
            <Text style={styles.sectionTitle}>Project Summary</Text>
          </View>

          <View style={styles.summaryRows}>
            <SummaryRow label="Project Name" value={title.trim() || 'Not set'} />
            <SummaryRow label="Duration" value={duration} />
            {validDateLocationPairs.length > 0 && (
              <SummaryRow
                label="Project Dates"
                value={validDateLocationPairs
                  .map((p) => `${formatDateDisplay(p.date)} · ${p.location || 'TBD'}`)
                  .join(', ')}
              />
            )}
            {budget && !isNaN(parseFloat(budget)) && (
              <SummaryRow label="Budget" value={formatPaise(Math.round(parseFloat(budget)))} />
            )}
          </View>

          {/* Next Steps */}
          <View style={styles.nextSteps}>
            <Text style={styles.nextStepsTitle}>Next Steps</Text>
            {['Search & filter crew members', 'Send booking requests', 'Lock confirmed team'].map(
              (step, i) => (
                <View key={i} style={styles.nextStepItem}>
                  <View style={styles.nextStepDot} />
                  <Text style={styles.nextStepText}>{step}</Text>
                </View>
              ),
            )}
          </View>

          {/* Error display */}
          {error && (
            <View style={styles.errorBanner}>
              <Ionicons name="warning" size={14} color={Colors.error} style={{ marginTop: 1 }} />
              <Text style={styles.errorBannerText}>{error}</Text>
            </View>
          )}

          {/* Submit button */}
          <Button
            title={isEditMode ? 'Save Changes' : 'Create Project'}
            onPress={handleSubmit}
            loading={loading}
            fullWidth
            icon="checkmark-circle-outline"
            style={styles.submitBtn}
          />
        </View>
      </ScrollView>

      {/* ─── Date Pickers ───────────────────────────────────────────────── */}

      {startPickerVisible && (
        <DateTimePicker
          value={parseYMD(startDate) ?? new Date()}
          mode="date"
          display={Platform.OS === 'ios' ? 'inline' : 'default'}
          onChange={(_, selected) => {
            setStartPickerVisible(false);
            if (selected) setStartDate(toYMD(selected));
          }}
        />
      )}

      {endPickerVisible && (
        <DateTimePicker
          value={parseYMD(endDate) ?? new Date()}
          mode="date"
          display={Platform.OS === 'ios' ? 'inline' : 'default'}
          onChange={(_, selected) => {
            setEndPickerVisible(false);
            if (selected) setEndDate(toYMD(selected));
          }}
        />
      )}

      {shootPickerVisible && (
        <DateTimePicker
          value={
            parseYMD(shootDates[shootPickerIndex] ?? '') ??
            parseYMD(startDate) ??
            new Date()
          }
          mode="date"
          display={Platform.OS === 'ios' ? 'inline' : 'default'}
          onChange={(_, selected) => {
            setShootPickerVisible(false);
            if (selected) {
              updateShootDate(shootPickerIndex, toYMD(selected));
            }
          }}
        />
      )}
    </SafeAreaView>
  );
};

// ─── Summary Row Component ──────────────────────────────────────────────────

function SummaryRow({ label, value }: { label: string; value: string }) {
  const isNotSet = value === 'Not set';
  return (
    <View style={styles.summaryRow}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={[styles.summaryValue, isNotSet && styles.summaryValueNotSet]} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

// ─── Styles ─────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    paddingHorizontal: Spacing.screenPadding,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  backBtn: {
    marginBottom: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  headerIconTitle: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  headerIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    ...Typography.h2,
    color: Colors.text,
    letterSpacing: -0.3,
  },
  headerSubtitle: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.screenPadding,
    paddingBottom: Spacing.xxxl + 16,
  },

  // Section
  section: {
    backgroundColor: Colors.surface,
    borderRadius: Spacing.borderRadiusLg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.xl,
    marginBottom: Spacing.lg,
    ...Shadows.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginBottom: Spacing.lg,
  },
  sectionTitle: {
    ...Typography.captionBold,
    color: Colors.text,
  },

  // Date fields
  dateField: {
    marginBottom: Spacing.lg,
  },
  dateLabel: {
    ...Typography.captionBold,
    color: Colors.text,
    marginBottom: 6,
  },
  dateLabelOptional: {
    fontWeight: 400,
    color: Colors.textTertiary,
  },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: 48,
    paddingHorizontal: Spacing.lg,
    borderRadius: Spacing.borderRadius,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
  },
  dateButtonError: {
    borderColor: Colors.error,
  },
  dateButtonText: {
    ...Typography.body,
    color: Colors.text,
  },
  dateButtonPlaceholder: {
    color: Colors.textTertiary,
  },

  // Shoot dates
  shootDatesSection: {
    marginBottom: Spacing.lg,
  },
  shootDatesHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  shootDatesLabel: {
    ...Typography.captionBold,
    color: Colors.text,
  },
  requiredAsterisk: {
    color: Colors.error,
  },
  addShootDateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  addShootDateText: {
    ...Typography.captionBold,
    color: Colors.primary,
  },
  shootDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  shootDateButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: 48,
    paddingHorizontal: Spacing.lg,
    borderRadius: Spacing.borderRadius,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
  },
  shootDateText: {
    ...Typography.body,
    color: Colors.text,
  },
  shootDatePlaceholder: {
    color: Colors.textTertiary,
  },
  shootDateRemoveBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Shoot locations
  shootLocationsSection: {
    marginBottom: Spacing.lg,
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
  locationRow: {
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
  locationInput: {
    marginBottom: 0,
  },
  locationRemoveBtn: {
    padding: Spacing.xs,
    marginTop: Spacing.sm,
  },

  // Budget
  budgetField: {
    marginBottom: Spacing.sm,
  },
  budgetDisplay: {
    ...Typography.caption,
    color: Colors.primary,
    marginTop: Spacing.xs,
    marginLeft: Spacing.xs,
  },

  // Summary section
  summarySection: {
    backgroundColor: Colors.surface,
    borderRadius: Spacing.borderRadiusLg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.xl,
    marginBottom: Spacing.xxxl,
    ...Shadows.sm,
  },
  summaryRows: {
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  summaryLabel: {
    ...Typography.small,
    color: Colors.textTertiary,
    flexShrink: 1,
  },
  summaryValue: {
    ...Typography.smallBold,
    color: Colors.text,
    textAlign: 'right',
    maxWidth: 160,
  },
  summaryValueNotSet: {
    color: Colors.textTertiary,
  },

  // Next steps
  nextSteps: {
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
    paddingTop: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  nextStepsTitle: {
    ...Typography.smallBold,
    color: Colors.text,
    marginBottom: Spacing.md,
  },
  nextStepItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  nextStepDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.primary,
    flexShrink: 0,
  },
  nextStepText: {
    ...Typography.small,
    color: Colors.textSecondary,
  },

  // Error banner
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    backgroundColor: Colors.error + '0D',
    borderColor: Colors.error + '33',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    marginBottom: Spacing.md,
  },
  errorBannerText: {
    ...Typography.small,
    color: Colors.error,
    flex: 1,
    lineHeight: 18,
  },
  errorText: {
    ...Typography.small,
    color: Colors.error,
    marginTop: 4,
  },

  // Submit button
  submitBtn: {
    marginTop: Spacing.sm,
  },
});

export default CreateProjectScreen;
