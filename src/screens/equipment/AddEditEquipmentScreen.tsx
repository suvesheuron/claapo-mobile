import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  StyleSheet,
  Modal,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Colors, Typography, Spacing } from '../../theme';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Card from '../../components/ui/Card';
import {
  addEquipment,
  updateEquipment,
  addEquipmentAvailability,
  updateEquipmentAvailability,
  deleteEquipmentAvailability,
} from '../../api/endpoints/equipment';
import type { VendorEquipment, VendorEquipmentAvailability } from '../../types/models';
import DateTimePicker from '@react-native-community/datetimepicker';
import { TAB_BAR_HEIGHT } from '../../navigation/tabConfig';

export default function AddEditEquipmentScreen({ route, navigation }: any) {
  const equipmentId = route.params?.equipmentId as string | undefined;
  const equipmentParam = route.params?.equipment as VendorEquipment | undefined;
  const isEdit = !!equipmentId;

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState(equipmentParam?.name ?? '');
  const [description, setDescription] = useState(equipmentParam?.description ?? '');
  const [imageUrl, setImageUrl] = useState(equipmentParam?.imageUrl ?? '');
  const [currentCity, setCurrentCity] = useState(equipmentParam?.currentCity ?? '');
  const [dailyBudget, setDailyBudget] = useState(
    equipmentParam?.dailyBudget ? String(equipmentParam.dailyBudget / 100) : '',
  );
  const [availabilities, setAvailabilities] = useState<VendorEquipmentAvailability[]>(
    equipmentParam?.availabilities ?? [],
  );
  const [availabilityModalVisible, setAvailabilityModalVisible] = useState(false);
  const [availabilitySaving, setAvailabilitySaving] = useState(false);
  const [editingAvailabilityId, setEditingAvailabilityId] = useState<string | null>(null);
  const [availabilityCity, setAvailabilityCity] = useState('');
  const [availabilityFrom, setAvailabilityFrom] = useState('');
  const [availabilityTo, setAvailabilityTo] = useState('');
  const [availabilityNotes, setAvailabilityNotes] = useState('');
  const [showFromPicker, setShowFromPicker] = useState(false);
  const [showToPicker, setShowToPicker] = useState(false);

  const handlePickImage = async () => {
    try {
      const ImagePicker = require('expo-image-picker');
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });
      if (!result.canceled && result.assets?.[0]?.uri) {
        setImageUrl(result.assets[0].uri);
      }
    } catch {
      Alert.alert('Error', 'Image picker not available');
    }
  };

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Error', 'Equipment name is required');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        description: description.trim() || undefined,
        imageUrl: imageUrl.trim() || undefined,
        currentCity: currentCity.trim() || undefined,
        dailyBudget: dailyBudget
          ? Math.round(parseFloat(dailyBudget) * 100)
          : undefined,
      };

      if (isEdit && equipmentId) {
        await updateEquipment(equipmentId, payload);
      } else {
        await addEquipment(payload);
      }

      Alert.alert('Success', isEdit ? 'Equipment updated' : 'Equipment added', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (err: any) {
      Alert.alert('Error', err?.message ?? 'Failed to save equipment');
    } finally {
      setSaving(false);
    }
  };

  const resetAvailabilityForm = () => {
    setEditingAvailabilityId(null);
    setAvailabilityCity('');
    setAvailabilityFrom('');
    setAvailabilityTo('');
    setAvailabilityNotes('');
  };

  const openAddAvailability = () => {
    resetAvailabilityForm();
    setAvailabilityModalVisible(true);
  };

  const openEditAvailability = (slot: VendorEquipmentAvailability) => {
    setEditingAvailabilityId(slot.id);
    setAvailabilityCity(slot.locationCity ?? '');
    setAvailabilityFrom(slot.availableFrom?.slice(0, 10) ?? '');
    setAvailabilityTo(slot.availableTo?.slice(0, 10) ?? '');
    setAvailabilityNotes(slot.notes ?? '');
    setAvailabilityModalVisible(true);
  };

  const handleSaveAvailability = async () => {
    if (!equipmentId) {
      Alert.alert('Save equipment first', 'Please save this equipment before adding availability.');
      return;
    }
    if (!availabilityCity.trim() || !availabilityFrom.trim() || !availabilityTo.trim()) {
      Alert.alert('Missing fields', 'City, Available From and Available To are required.');
      return;
    }

    setAvailabilitySaving(true);
    try {
      const payload = {
        locationCity: availabilityCity.trim(),
        availableFrom: availabilityFrom.trim(),
        availableTo: availabilityTo.trim(),
        notes: availabilityNotes.trim() || undefined,
      };
      let saved: VendorEquipmentAvailability;
      if (editingAvailabilityId) {
        saved = await updateEquipmentAvailability(equipmentId, editingAvailabilityId, payload);
        setAvailabilities((prev) =>
          prev.map((s) => (s.id === editingAvailabilityId ? saved : s)),
        );
      } else {
        saved = await addEquipmentAvailability(equipmentId, payload);
        setAvailabilities((prev) =>
          [...prev, saved].sort((a, b) => a.availableFrom.localeCompare(b.availableFrom)),
        );
      }
      setAvailabilityModalVisible(false);
      resetAvailabilityForm();
    } catch (err: any) {
      Alert.alert('Error', err?.message ?? 'Failed to save availability');
    } finally {
      setAvailabilitySaving(false);
    }
  };

  const formatDateYmd = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const handleDeleteAvailability = (slot: VendorEquipmentAvailability) => {
    if (!equipmentId) return;
    Alert.alert('Delete availability', 'Are you sure you want to remove this availability slot?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteEquipmentAvailability(equipmentId, slot.id);
            setAvailabilities((prev) => prev.filter((s) => s.id !== slot.id));
          } catch (err: any) {
            Alert.alert('Error', err?.message ?? 'Failed to delete availability');
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} activeOpacity={0.7}>
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{isEdit ? 'Edit Equipment' : 'Add Equipment'}</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Image */}
        <TouchableOpacity style={styles.imageSection} onPress={handlePickImage}>
          {imageUrl ? (
            <Image
              source={{ uri: imageUrl }}
              style={styles.imagePreview}
              contentFit="cover"
              transition={200}
            />
          ) : (
            <View style={styles.imagePlaceholder}>
              <Ionicons name="camera-outline" size={32} color={Colors.textTertiary} />
              <Text style={styles.imagePlaceholderText}>Tap to add image</Text>
            </View>
          )}
        </TouchableOpacity>

        <Input
          label="Equipment Name"
          value={name}
          onChangeText={setName}
          placeholder="e.g. RED Komodo Camera"
        />

        <Input
          label="Description"
          value={description}
          onChangeText={setDescription}
          placeholder="Describe your equipment"
          multiline
        />

        <Input
          label="Current Location (City)"
          value={currentCity}
          onChangeText={setCurrentCity}
          placeholder="e.g. Kashmir"
          leftIcon="location-outline"
        />

        <View style={styles.row}>
          <View style={styles.fullWidth}>
            <Input
              label="Daily Budget (INR)"
              value={dailyBudget}
              onChangeText={setDailyBudget}
              keyboardType="numeric"
              placeholder="2000"
            />
          </View>
        </View>

        <Button
          title={isEdit ? 'Update Equipment' : 'Add Equipment'}
          onPress={handleSave}
          icon={isEdit ? 'checkmark-outline' : 'add-outline'}
          fullWidth
          loading={saving}
          size="lg"
        />

        <Card style={styles.availabilitySection}>
          <View style={styles.availabilityHeader}>
            <Text style={styles.availabilityTitle}>Location Availability</Text>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={openAddAvailability}
              disabled={!isEdit || saving}
              style={[styles.addAvailabilityBtn, !isEdit && styles.addAvailabilityBtnDisabled]}
            >
              <Ionicons name="add" size={16} color={Colors.primary} />
              <Text style={styles.addAvailabilityText}>Add Slot</Text>
            </TouchableOpacity>
          </View>
          {!isEdit ? (
            <Text style={styles.availabilityHint}>
              Save equipment first, then add city/date availability slots.
            </Text>
          ) : availabilities.length === 0 ? (
            <Text style={styles.availabilityHint}>
              No slots yet. Add where this equipment is available (city + date range).
            </Text>
          ) : (
            availabilities.map((slot) => (
              <View key={slot.id} style={styles.availabilityItem}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.availabilityCity}>{slot.locationCity}</Text>
                  <Text style={styles.availabilityDates}>
                    {slot.availableFrom.slice(0, 10)} to {slot.availableTo.slice(0, 10)}
                  </Text>
                  {slot.notes ? <Text style={styles.availabilityNotes}>{slot.notes}</Text> : null}
                </View>
                <View style={styles.availabilityActions}>
                  <TouchableOpacity onPress={() => openEditAvailability(slot)} activeOpacity={0.7}>
                    <Ionicons name="create-outline" size={18} color={Colors.primary} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => handleDeleteAvailability(slot)}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="trash-outline" size={18} color={Colors.error} />
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </Card>
      </ScrollView>

      <Modal
        visible={availabilityModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setAvailabilityModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {editingAvailabilityId ? 'Edit Availability Slot' : 'Add Availability Slot'}
            </Text>
            <Input
              label="City"
              value={availabilityCity}
              onChangeText={setAvailabilityCity}
              placeholder="e.g. Ladakh"
              leftIcon="location-outline"
            />
            <Input
              label="Available From"
              value={availabilityFrom}
              onChangeText={setAvailabilityFrom}
              placeholder="Select date"
              leftIcon="calendar-outline"
              rightIcon="calendar"
              onRightIconPress={() => setShowFromPicker(true)}
              editable={false}
            />
            <Input
              label="Available To"
              value={availabilityTo}
              onChangeText={setAvailabilityTo}
              placeholder="Select date"
              leftIcon="calendar-outline"
              rightIcon="calendar"
              onRightIconPress={() => setShowToPicker(true)}
              editable={false}
            />
            {showFromPicker && (
              <DateTimePicker
                value={availabilityFrom ? new Date(`${availabilityFrom}T00:00:00`) : new Date()}
                mode="date"
                display={Platform.OS === 'ios' ? 'inline' : 'default'}
                onChange={(event, selectedDate) => {
                  setShowFromPicker(false);
                  if (!selectedDate) return;
                  setAvailabilityFrom(formatDateYmd(selectedDate));
                }}
              />
            )}
            {showToPicker && (
              <DateTimePicker
                value={availabilityTo ? new Date(`${availabilityTo}T00:00:00`) : new Date()}
                mode="date"
                display={Platform.OS === 'ios' ? 'inline' : 'default'}
                onChange={(event, selectedDate) => {
                  setShowToPicker(false);
                  if (!selectedDate) return;
                  setAvailabilityTo(formatDateYmd(selectedDate));
                }}
              />
            )}
            <Input
              label="Notes (optional)"
              value={availabilityNotes}
              onChangeText={setAvailabilityNotes}
              placeholder="Any notes"
              multiline
            />
            <View style={styles.modalActions}>
              <Button
                title="Cancel"
                onPress={() => setAvailabilityModalVisible(false)}
                variant="outline"
                style={styles.modalActionBtn}
              />
              <Button
                title={editingAvailabilityId ? 'Update' : 'Add'}
                onPress={handleSaveAvailability}
                loading={availabilitySaving}
                style={styles.modalActionBtn}
              />
            </View>
          </View>
        </View>
      </Modal>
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
  content: {
    padding: Spacing.screenPadding,
    paddingBottom: TAB_BAR_HEIGHT + 40,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageSection: {
    marginBottom: Spacing.xxl,
  },
  imagePreview: {
    width: '100%',
    height: 200,
    borderRadius: Spacing.borderRadiusLg,
  },
  imagePlaceholder: {
    width: '100%',
    height: 200,
    borderRadius: Spacing.borderRadiusLg,
    backgroundColor: Colors.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.border,
    borderStyle: 'dashed',
  },
  imagePlaceholderText: {
    ...Typography.caption,
    color: Colors.textTertiary,
    marginTop: Spacing.sm,
  },
  row: {
    flexDirection: 'row',
  },
  half: {
    flex: 1,
  },
  fullWidth: {
    flex: 1,
  },
  gap: {
    width: Spacing.md,
  },
  availabilitySection: {
    marginTop: Spacing.xl,
    marginBottom: Spacing.md,
  },
  availabilityHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  availabilityTitle: {
    ...Typography.bodyBold,
    color: Colors.text,
  },
  addAvailabilityBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: Colors.primary,
    borderRadius: Spacing.borderRadius,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    backgroundColor: Colors.primaryLight,
  },
  addAvailabilityBtnDisabled: {
    opacity: 0.5,
  },
  addAvailabilityText: {
    ...Typography.small,
    color: Colors.primary,
    fontWeight: '600',
  },
  availabilityHint: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  availabilityItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderWidth: 1,
    borderColor: Colors.borderLight,
    borderRadius: Spacing.borderRadius,
    padding: Spacing.md,
    marginTop: Spacing.sm,
    backgroundColor: Colors.surface,
  },
  availabilityCity: {
    ...Typography.bodyBold,
    color: Colors.text,
  },
  availabilityDates: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  availabilityNotes: {
    ...Typography.caption,
    color: Colors.textTertiary,
    marginTop: 2,
  },
  availabilityActions: {
    marginLeft: Spacing.md,
    gap: Spacing.md,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Spacing.borderRadiusLg,
    borderTopRightRadius: Spacing.borderRadiusLg,
    padding: Spacing.screenPadding,
    paddingBottom: Spacing.xxl,
  },
  modalTitle: {
    ...Typography.h3,
    color: Colors.text,
    marginBottom: Spacing.lg,
  },
  modalActions: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginTop: Spacing.sm,
  },
  modalActionBtn: {
    flex: 1,
  },
});
