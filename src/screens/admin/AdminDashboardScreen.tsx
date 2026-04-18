import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, Shadows } from '../../theme';
import Card from '../../components/ui/Card';
import { api } from '../../api/client';
import { formatPaise } from '../../utils/currency';
import { TAB_BAR_HEIGHT } from '../../navigation/tabConfig';

interface DashboardStatsApi {
  usersTotal: number;
  projectsTotal: number;
  bookingsTotal: number;
  invoicesTotal: number;
  revenuePaise: number;
}

interface DashboardStats {
  totalUsers: number;
  totalProjects: number;
  totalBookings: number;
  totalRevenue: number;
}

export default function AdminDashboardScreen({ navigation }: any) {
  const [stats, setStats] = useState<DashboardStats>({
    totalUsers: 0,
    totalProjects: 0,
    totalBookings: 0,
    totalRevenue: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchStats = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.get<DashboardStatsApi>('/admin/analytics/dashboard');
      setStats({
        totalUsers: data.usersTotal ?? 0,
        totalProjects: data.projectsTotal ?? 0,
        totalBookings: data.bookingsTotal ?? 0,
        totalRevenue: data.revenuePaise ?? 0,
      });
    } catch (err: any) {
      setError(err?.message ?? 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      </SafeAreaView>
    );
  }

  const cards: {
    icon: keyof typeof Ionicons.glyphMap;
    label: string;
    value: string;
    color: string;
    onPress?: () => void;
  }[] = [
    {
      icon: 'people-outline',
      label: 'Users',
      value: stats.totalUsers.toLocaleString('en-IN'),
      color: Colors.primary,
      onPress: () => navigation.navigate('Users'),
    },
    {
      icon: 'film-outline',
      label: 'Projects',
      value: stats.totalProjects.toLocaleString('en-IN'),
      color: Colors.success,
    },
    {
      icon: 'calendar-outline',
      label: 'Bookings',
      value: stats.totalBookings.toLocaleString('en-IN'),
      color: Colors.warning,
    },
    {
      icon: 'cash-outline',
      label: 'Revenue',
      value: formatPaise(stats.totalRevenue),
      color: Colors.info,
    },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.pageTitle}>Admin Dashboard</Text>

        <View style={styles.grid}>
          {cards.map((card) => (
            <Card
              key={card.label}
              style={styles.statCard}
              onPress={card.onPress}
            >
              <View
                style={[
                  styles.iconContainer,
                  { backgroundColor: `${card.color}26` },
                ]}
              >
                <Ionicons name={card.icon} size={24} color={card.color} />
              </View>
              <Text style={styles.statLabel}>{card.label}</Text>
              <Text style={styles.statValue}>{card.value}</Text>
            </Card>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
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
  errorText: {
    ...Typography.body,
    color: Colors.error,
  },
  pageTitle: {
    ...Typography.h1,
    color: Colors.text,
    marginBottom: Spacing.xxl,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  statCard: {
    flexBasis: '47%',
    alignItems: 'center',
    paddingVertical: Spacing.xxl,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  statLabel: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
  },
  statValue: {
    ...Typography.h2,
    color: Colors.text,
  },
});
