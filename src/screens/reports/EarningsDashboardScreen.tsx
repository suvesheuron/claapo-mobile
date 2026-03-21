import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, Shadows } from '../../theme';
import Card from '../../components/ui/Card';
import EmptyState from '../../components/ui/EmptyState';
import { getInvoices } from '../../api/endpoints/invoices';
import { formatPaise } from '../../utils/currency';
import { useAuthStore } from '../../stores/authStore';
import type { Invoice } from '../../types/models';

interface EarningsStats {
  totalEarned: number;
  pending: number;
  paidCount: number;
}

export default function EarningsDashboardScreen({ navigation }: any) {
  const user = useAuthStore((s) => s.user);
  const [stats, setStats] = useState<EarningsStats>({
    totalEarned: 0,
    pending: 0,
    paidCount: 0,
  });
  const [recentInvoices, setRecentInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const allInvoices = await getInvoices();
      // Filter to only invoices where current user is the issuer (earner)
      const invoices = allInvoices.filter((inv) => inv.issuerUserId === user?.id);

      const paid = invoices.filter((inv) => inv.status === 'paid');
      const pending = invoices.filter(
        (inv) => inv.status === 'sent' || inv.status === 'overdue',
      );

      const totalEarned = paid.reduce((sum, inv) => sum + inv.totalAmount, 0);
      const pendingAmount = pending.reduce(
        (sum, inv) => sum + inv.totalAmount,
        0,
      );

      setStats({
        totalEarned,
        pending: pendingAmount,
        paidCount: paid.length,
      });

      setRecentInvoices(
        paid
          .sort(
            (a, b) =>
              new Date(b.paidAt ?? b.updatedAt).getTime() -
              new Date(a.paidAt ?? a.updatedAt).getTime(),
          )
          .slice(0, 10),
      );
    } catch (err: any) {
      setError(err?.message ?? 'Failed to load data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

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

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} activeOpacity={0.7}>
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Earnings</Text>
        <View style={{ width: 24 }} />
      </View>

      <FlatList
        data={recentInvoices}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={
          <>
            {/* Stats Cards */}
            <View style={styles.statsRow}>
              <Card style={styles.statCard}>
                <View style={styles.statIconContainer}>
                  <Ionicons name="wallet-outline" size={22} color={Colors.success} />
                </View>
                <Text style={styles.statLabel}>Total Earned</Text>
                <Text style={styles.statValue}>{formatPaise(stats.totalEarned)}</Text>
              </Card>
              <Card style={styles.statCard}>
                <View style={styles.statIconContainer}>
                  <Ionicons name="time-outline" size={22} color={Colors.warning} />
                </View>
                <Text style={styles.statLabel}>Pending</Text>
                <Text style={styles.statValue}>{formatPaise(stats.pending)}</Text>
              </Card>
            </View>

            <Card style={[styles.statCardFull, { marginBottom: Spacing.xxl }]}>
              <View style={styles.statIconContainer}>
                <Ionicons name="checkmark-circle-outline" size={22} color={Colors.primary} />
              </View>
              <Text style={styles.statLabel}>Paid Invoices</Text>
              <Text style={styles.statValue}>{stats.paidCount}</Text>
            </Card>

            <Text style={styles.sectionTitle}>Recent Paid Invoices</Text>
          </>
        }
        renderItem={({ item }) => (
          <Card style={styles.invoiceCard}>
            <View style={styles.invoiceRow}>
              <View style={styles.invoiceInfo}>
                <Text style={styles.invoiceNumber}>{item.invoiceNumber}</Text>
                <Text style={styles.invoiceDate}>
                  {new Date(item.paidAt ?? item.updatedAt).toLocaleDateString(
                    'en-IN',
                    { day: '2-digit', month: 'short', year: 'numeric' },
                  )}
                </Text>
              </View>
              <Text style={styles.invoiceAmount}>
                {formatPaise(item.totalAmount)}
              </Text>
            </View>
          </Card>
        )}
        ListEmptyComponent={
          <EmptyState
            icon="receipt-outline"
            title="No paid invoices yet"
            subtitle="Your paid invoices will appear here"
          />
        }
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
      />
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
  list: {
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
  statsRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.xl,
  },
  statCardFull: {
    backgroundColor: Colors.surface,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.cardPadding,
    alignItems: 'center',
    paddingVertical: Spacing.xl,
    ...Shadows.md,
  },
  statIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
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
  sectionTitle: {
    ...Typography.h3,
    color: Colors.text,
    marginBottom: Spacing.md,
  },
  invoiceCard: {
    marginBottom: Spacing.sm,
  },
  invoiceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  invoiceInfo: {
    flex: 1,
  },
  invoiceNumber: {
    ...Typography.bodyBold,
    color: Colors.text,
  },
  invoiceDate: {
    ...Typography.small,
    color: Colors.textTertiary,
    marginTop: 2,
  },
  invoiceAmount: {
    ...Typography.h3,
    color: Colors.success,
  },
});
