import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  StyleSheet,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Colors, Typography, Spacing, Shadows } from '../../theme';
import Card from '../../components/ui/Card';
import EmptyState from '../../components/ui/EmptyState';
import { getMyEquipment, deleteEquipment } from '../../api/endpoints/equipment';
import { formatPaise } from '../../utils/currency';
import type { VendorEquipment } from '../../types/models';
import { TAB_BAR_HEIGHT } from '../../navigation/tabConfig';

export default function EquipmentListScreen({ navigation }: any) {
  const [equipment, setEquipment] = useState<VendorEquipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchEquipment = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getMyEquipment();
      setEquipment(data);
    } catch (err: any) {
      setError(err?.message ?? 'Failed to load equipment');
    } finally {
      setLoading(false);
    }
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const data = await getMyEquipment();
      setEquipment(data);
      setError(null);
    } catch (err: any) {
      setError(err?.message ?? 'Failed to load equipment');
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchEquipment();
  }, [fetchEquipment]);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      fetchEquipment();
    });
    return unsubscribe;
  }, [navigation, fetchEquipment]);

  const handleDelete = (item: VendorEquipment) => {
    Alert.alert(
      'Delete Equipment',
      `Are you sure you want to delete "${item.name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteEquipment(item.id);
              setEquipment((prev) => prev.filter((e) => e.id !== item.id));
            } catch (err: any) {
              Alert.alert('Error', err?.message ?? 'Failed to delete');
            }
          },
        },
      ],
    );
  };

  const handleLongPress = (item: VendorEquipment) => {
    Alert.alert(item.name, 'Choose an action', [
      {
        text: 'Edit',
        onPress: () =>
          navigation.navigate('AddEditEquipment', { equipmentId: item.id, equipment: item }),
      },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => handleDelete(item),
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const renderItem = ({ item }: { item: VendorEquipment }) => (
    <Card style={styles.card}>
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={() =>
          navigation.navigate('AddEditEquipment', { equipmentId: item.id, equipment: item })
        }
        onLongPress={() => handleLongPress(item)}
        style={styles.cardContent}
      >
        {item.imageUrl ? (
          <Image
            source={{ uri: item.imageUrl }}
            style={styles.image}
            contentFit="cover"
            transition={200}
          />
        ) : (
          <View style={styles.imagePlaceholder}>
            <Ionicons name="camera-outline" size={24} color={Colors.textTertiary} />
          </View>
        )}
        <View style={styles.cardInfo}>
          <Text style={styles.equipmentName} numberOfLines={1}>
            {item.name}
          </Text>
          {item.description && (
            <Text style={styles.equipmentDesc} numberOfLines={2}>
              {item.description}
            </Text>
          )}
          <View style={styles.metaRow}>
            {item.currentCity && (
              <View style={styles.metaItem}>
                <Ionicons name="location-outline" size={14} color={Colors.textTertiary} />
                <Text style={styles.metaText}>{item.currentCity}</Text>
              </View>
            )}
            {item.dailyBudget && (
              <View style={styles.metaItem}>
                <Ionicons name="cash-outline" size={14} color={Colors.textTertiary} />
                <Text style={styles.metaText}>
                  ₹{(item.dailyBudget / 100).toLocaleString('en-IN')}/day
                </Text>
              </View>
            )}
          </View>
        </View>
      </TouchableOpacity>
      <View style={styles.actionsRow}>
        <TouchableOpacity
          style={styles.locationActionBtn}
          activeOpacity={0.8}
          onPress={() =>
            navigation.navigate('AddEditEquipment', { equipmentId: item.id, equipment: item })
          }
        >
          <Ionicons name="location-outline" size={14} color={Colors.primary} />
          <Text style={styles.locationActionText}>Update Location</Text>
        </TouchableOpacity>
      </View>
    </Card>
  );

  return (
    <SafeAreaView style={styles.container}>
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity onPress={fetchEquipment} style={styles.retryBtn}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : equipment.length === 0 ? (
        <EmptyState
          icon="cube-outline"
          title="No equipment"
          subtitle="Add your equipment to list them for projects"
          actionLabel="Add Equipment"
          onAction={() => navigation.navigate('AddEditEquipment', {})}
        />
      ) : (
        <FlatList
          data={equipment}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[Colors.primary]}
              tintColor={Colors.primary}
            />
          }
        />
      )}

      <TouchableOpacity
        style={styles.fab}
        onPress={() => navigation.navigate('AddEditEquipment', {})}
        activeOpacity={0.8}
      >
        <Ionicons name="add" size={28} color={Colors.surface} />
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  list: {
    padding: Spacing.screenPadding,
    paddingBottom: TAB_BAR_HEIGHT + 80,
  },
  card: {
    marginBottom: Spacing.md,
  },
  cardContent: {
    flexDirection: 'row',
  },
  image: {
    width: 80,
    height: 80,
    borderRadius: Spacing.borderRadius,
  },
  imagePlaceholder: {
    width: 80,
    height: 80,
    borderRadius: Spacing.borderRadius,
    backgroundColor: Colors.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardInfo: {
    flex: 1,
    marginLeft: Spacing.md,
    justifyContent: 'center',
  },
  equipmentName: {
    ...Typography.bodyBold,
    color: Colors.text,
    marginBottom: Spacing.xs,
  },
  equipmentDesc: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
  },
  metaRow: {
    flexDirection: 'row',
    gap: Spacing.lg,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    ...Typography.small,
    color: Colors.textTertiary,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    ...Typography.body,
    color: Colors.error,
    marginBottom: Spacing.md,
  },
  retryBtn: {
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
  },
  retryText: {
    ...Typography.bodyBold,
    color: Colors.primary,
  },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.lg,
  },
  actionsRow: {
    marginTop: Spacing.sm,
    flexDirection: 'row',
  },
  locationActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: Colors.primary,
    borderRadius: Spacing.borderRadius,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  locationActionText: {
    ...Typography.small,
    color: Colors.primary,
    fontWeight: '600',
  },
});
