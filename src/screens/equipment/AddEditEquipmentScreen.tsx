import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Colors, Typography, Spacing } from '../../theme';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Card from '../../components/ui/Card';
import { addEquipment, updateEquipment } from '../../api/endpoints/equipment';
import type { VendorEquipment } from '../../types/models';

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
  const [dailyRateMin, setDailyRateMin] = useState(
    equipmentParam?.dailyRateMin ? String(equipmentParam.dailyRateMin / 100) : '',
  );
  const [dailyRateMax, setDailyRateMax] = useState(
    equipmentParam?.dailyRateMax ? String(equipmentParam.dailyRateMax / 100) : '',
  );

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
        dailyRateMin: dailyRateMin
          ? Math.round(parseFloat(dailyRateMin) * 100)
          : undefined,
        dailyRateMax: dailyRateMax
          ? Math.round(parseFloat(dailyRateMax) * 100)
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
          label="City"
          value={currentCity}
          onChangeText={setCurrentCity}
          placeholder="Current city"
          leftIcon="location-outline"
        />

        <View style={styles.row}>
          <View style={styles.half}>
            <Input
              label="Daily Rate Min (INR)"
              value={dailyRateMin}
              onChangeText={setDailyRateMin}
              keyboardType="numeric"
              placeholder="2000"
            />
          </View>
          <View style={styles.gap} />
          <View style={styles.half}>
            <Input
              label="Daily Rate Max (INR)"
              value={dailyRateMax}
              onChangeText={setDailyRateMax}
              keyboardType="numeric"
              placeholder="5000"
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
      </ScrollView>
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
    paddingBottom: 40,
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
  gap: {
    width: Spacing.md,
  },
});
