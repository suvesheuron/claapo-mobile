import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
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

interface SpendingStats {
  totalSpent: number;
  pendingPayments: number;
}

export default function SpendingDashboardScreen() {
  const user = useAuthStore((s) => s.user);
  const [stats, setStats] = useState<SpendingStats>({
    totalSpent: 0,
    pendingPayments: 0,
  });
  const [recentInvoices, setRecentInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const allInvoices = await getInvoices();
      // Filter to only invoices where current user is the recipient (payer)
      const invoices = allInvoices.filter((inv) => inv.recipientUserId === user?.id);

      const paid = invoices.filter((inv) => inv.status === 'paid');
      const pending = invoices.filter(
        (inv) => inv.status === 'sent' || inv.status === 'overdue',
      );

      setStats({
        totalSpent: paid.reduce((sum, inv) => sum + inv.totalAmount, 0),
        pendingPayments: pending.reduce(
          (sum, inv) => sum + inv.totalAmount,
          0,
        ),
      });

      setRecentInvoices(
        invoices
          .sort(
            (a, b) =>
              new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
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

  const statusColors: Record<string, { text: string; bg: string }> = {
    draft: { text: Colors.textSecondary, bg: Colors.borderLight },
    sent: { text: Colors.info, bg: Colors.infoLight },
    paid: { text: Colors.success, bg: Colors.successLight },
    overdue: { text: Colors.warning, bg: Colors.warningLight },
    cancelled: { text: Colors.statusCancelled, bg: Colors.statusCancelledBg },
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
      <FlatList
        data={recentInvoices}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={
          <>
            {/* Stats Cards */}
            <View style={styles.statsRow}>
              <Card style={styles.statCard}>
                <View style={styles.statIconContainer}>
                  <Ionicons name="card-outline" size={22} color={Colors.primary} />
                </View>
                <Text style={styles.statLabel}>Total Spent</Text>
                <Text style={styles.statValue}>
                  {formatPaise(stats.totalSpent)}
                </Text>
              </Card>
              <Card style={styles.statCard}>
                <View style={styles.statIconContainer}>
                  <Ionicons name="hourglass-outline" size={22} color={Colors.warning} />
                </View>
                <Text style={styles.statLabel}>Pending</Text>
                <Text style={styles.statValue}>
                  {formatPaise(stats.pendingPayments)}
                </Text>
              </Card>
            </View>

            <Text style={styles.sectionTitle}>Recent Invoices</Text>
          </>
        }
        renderItem={({ item }) => {
          const colors = statusColors[item.status] ?? statusColors.draft;
          return (
            <Card style={styles.invoiceCard}>
              <View style={styles.invoiceRow}>
                <View style={styles.invoiceInfo}>
                  <Text style={styles.invoiceNumber}>{item.invoiceNumber}</Text>
                  <Text style={styles.invoiceDate}>
                    {new Date(item.createdAt).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </Text>
                </View>
                <View style={styles.invoiceRight}>
                  <Text style={styles.invoiceAmount}>
                    {formatPaise(item.totalAmount)}
                  </Text>
                  <View style={[styles.badge, { backgroundColor: colors.bg }]}>
                    <Text style={[styles.badgeText, { color: colors.text }]}>
                      {item.status.charAt(0).toUpperCase() + item.status.slice(1)}
                    </Text>
                  </View>
                </View>
              </View>
            </Card>
          );
        }}
        ListEmptyComponent={
          <EmptyState
            icon="receipt-outline"
            title="No invoices yet"
            subtitle="Your invoices will appear here"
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
    marginBottom: Spacing.xxl,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.xl,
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
  invoiceRight: {
    alignItems: 'flex-end',
  },
  invoiceAmount: {
    ...Typography.bodyBold,
    color: Colors.text,
    marginBottom: Spacing.xs,
  },
  badge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Spacing.borderRadiusFull,
  },
  badgeText: {
    ...Typography.small,
    fontWeight: '600',
  },
});
