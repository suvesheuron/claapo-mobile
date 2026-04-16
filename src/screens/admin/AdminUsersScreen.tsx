import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Switch,
  StyleSheet,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing } from '../../theme';
import Card from '../../components/ui/Card';
import Avatar from '../../components/ui/Avatar';
import Input from '../../components/ui/Input';
import EmptyState from '../../components/ui/EmptyState';
import { api } from '../../api/client';
import type { User, UserRole } from '../../types/models';

const ROLE_FILTERS: { label: string; value: UserRole | 'all' }[] = [
  { label: 'All', value: 'all' },
  { label: 'Individual', value: 'individual' },
  { label: 'Company', value: 'company' },
  { label: 'Vendor', value: 'vendor' },
  { label: 'Admin', value: 'admin' },
];

const roleBadgeColors: Record<UserRole, { text: string; bg: string }> = {
  individual: { text: Colors.primary, bg: Colors.primaryLight },
  company: { text: Colors.success, bg: Colors.successLight },
  vendor: { text: Colors.warning, bg: Colors.warningLight },
  admin: { text: Colors.error, bg: Colors.errorLight },
};

export default function AdminUsersScreen() {
  const insets = useSafeAreaInsets();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole | 'all'>('all');

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<{ items: User[]; meta?: any }>('/admin/users?page=1&limit=100');
      setUsers(res.items ?? []);
    } catch (err: any) {
      setError(err?.message ?? 'Failed to load users');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleToggleActive = async (user: User) => {
    const newStatus = !user.isActive;
    Alert.alert(
      `${newStatus ? 'Activate' : 'Deactivate'} User`,
      `Are you sure you want to ${newStatus ? 'activate' : 'deactivate'} ${user.email}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          onPress: async () => {
            try {
              await api.patch(`/admin/users/${user.id}/status`, {
                isActive: newStatus,
              });
              setUsers((prev) =>
                prev.map((u) =>
                  u.id === user.id ? { ...u, isActive: newStatus } : u,
                ),
              );
            } catch (err: any) {
              Alert.alert('Error', err?.message ?? 'Failed to update user');
            }
          },
        },
      ],
    );
  };

  const getName = (user: User): string => {
    return (
      user.individualProfile?.displayName ??
      user.companyProfile?.companyName ??
      user.vendorProfile?.companyName ??
      user.email
    );
  };

  const getAvatar = (user: User): string | undefined => {
    return (
      user.individualProfile?.avatarKey ??
      user.companyProfile?.logoKey ??
      user.vendorProfile?.logoKey ??
      undefined
    );
  };

  const filtered = users.filter((user) => {
    if (roleFilter !== 'all' && user.role !== roleFilter) return false;
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      const name = getName(user).toLowerCase();
      const email = user.email.toLowerCase();
      if (!name.includes(query) && !email.includes(query)) return false;
    }
    return true;
  });

  const renderItem = ({ item }: { item: User }) => {
    const colors = roleBadgeColors[item.role];
    return (
      <Card style={styles.userCard}>
        <View style={styles.userRow}>
          <Avatar src={getAvatar(item)} name={getName(item)} size="md" />
          <View style={styles.userInfo}>
            <Text style={styles.userName} numberOfLines={1}>
              {getName(item)}
            </Text>
            <Text style={styles.userEmail} numberOfLines={1}>
              {item.email}
            </Text>
            <View style={[styles.roleBadge, { backgroundColor: colors.bg }]}>
              <Text style={[styles.roleBadgeText, { color: colors.text }]}>
                {item.role.charAt(0).toUpperCase() + item.role.slice(1)}
              </Text>
            </View>
          </View>
          <Switch
            value={item.isActive}
            onValueChange={() => handleToggleActive(item)}
            trackColor={{ false: Colors.border, true: Colors.successLight }}
            thumbColor={item.isActive ? Colors.success : Colors.textTertiary}
          />
        </View>
      </Card>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Search */}
      <View style={styles.searchSection}>
        <Input
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search users..."
          leftIcon="search-outline"
        />
      </View>

      {/* Role Filter */}
      <View style={styles.filterBar}>
        {ROLE_FILTERS.map((filter) => {
          const isActive = roleFilter === filter.value;
          return (
            <TouchableOpacity
              key={filter.value}
              style={[styles.filterTab, isActive && styles.filterTabActive]}
              onPress={() => setRoleFilter(filter.value)}
            >
              <Text
                style={[
                  styles.filterTabText,
                  isActive && styles.filterTabTextActive,
                ]}
              >
                {filter.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Content */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity onPress={fetchUsers} style={styles.retryBtn}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon="people-outline"
          title="No users found"
          subtitle="Try adjusting your search or filters"
        />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={[styles.list, { paddingBottom: 90 + insets.bottom }]}
          showsVerticalScrollIndicator={false}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  searchSection: {
    paddingHorizontal: Spacing.screenPadding,
    paddingTop: Spacing.md,
  },
  filterBar: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.screenPadding,
    paddingBottom: Spacing.md,
    gap: Spacing.sm,
  },
  filterTab: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Spacing.borderRadiusFull,
  },
  filterTabActive: {
    backgroundColor: Colors.primaryLight,
  },
  filterTabText: {
    ...Typography.small,
    color: Colors.textSecondary,
  },
  filterTabTextActive: {
    ...Typography.smallBold,
    color: Colors.primary,
  },
  list: {
    padding: Spacing.screenPadding,
    paddingBottom: 90,
  },
  userCard: {
    marginBottom: Spacing.md,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  userInfo: {
    flex: 1,
    marginLeft: Spacing.md,
    marginRight: Spacing.md,
  },
  userName: {
    ...Typography.bodyBold,
    color: Colors.text,
  },
  userEmail: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  roleBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Spacing.borderRadiusFull,
    marginTop: Spacing.xs,
  },
  roleBadgeText: {
    ...Typography.small,
    fontWeight: '600',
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
});
