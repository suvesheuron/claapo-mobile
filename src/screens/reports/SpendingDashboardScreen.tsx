import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  ActivityIndicator,
  StyleSheet,
  TouchableOpacity,
  Platform,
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
import DateTimePicker from '@react-native-community/datetimepicker';

export default function SpendingDashboardScreen() {
  const user = useAuthStore((s) => s.user);
  const [allPayerInvoices, setAllPayerInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [showFromPicker, setShowFromPicker] = useState(false);
  const [showToPicker, setShowToPicker] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const allInvoices = await getInvoices();
      // Filter to only invoices where current user is the recipient (payer)
      const invoices = allInvoices.filter((inv) => inv.recipientUserId === user?.id);
      setAllPayerInvoices(invoices);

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

  const filteredInvoices = useMemo(() => {
    const source = allPayerInvoices;
    if (!dateFrom && !dateTo) {
      return [...source]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 10);
    }
    return source
      .filter((inv) => {
      const ts = new Date(inv.createdAt).setHours(0, 0, 0, 0);
      const from = dateFrom ? new Date(dateFrom + 'T00:00:00').getTime() : 0;
      const to = dateTo ? new Date(dateTo + 'T23:59:59').getTime() : Infinity;
      return ts >= from && ts <= to;
    })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 10);
  }, [allPayerInvoices, dateFrom, dateTo]);

  const computedStats = useMemo(() => {
    const scoped = (dateFrom || dateTo)
      ? allPayerInvoices.filter((inv) => {
          const ts = new Date(inv.createdAt).setHours(0, 0, 0, 0);
          const from = dateFrom ? new Date(dateFrom + 'T00:00:00').getTime() : 0;
          const to = dateTo ? new Date(dateTo + 'T23:59:59').getTime() : Infinity;
          return ts >= from && ts <= to;
        })
      : allPayerInvoices;
    const paid = scoped.filter((inv) => inv.status === 'paid');
    const pending = scoped.filter((inv) => inv.status === 'sent' || inv.status === 'overdue');
    return {
      totalSpent: paid.reduce((sum, inv) => sum + inv.totalAmount, 0),
      pendingPayments: pending.reduce((sum, inv) => sum + inv.totalAmount, 0),
    };
  }, [allPayerInvoices, dateFrom, dateTo]);

  const projectWise = useMemo(() => {
    const map = new Map<string, { project: string; count: number; total: number }>();
    for (const inv of filteredInvoices) {
      const key = inv.project?.title?.trim() || 'No project';
      const cur = map.get(key) ?? { project: key, count: 0, total: 0 };
      cur.count += 1;
      cur.total += inv.totalAmount;
      map.set(key, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [filteredInvoices]);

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
        data={filteredInvoices}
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
                  {formatPaise(computedStats.totalSpent)}
                </Text>
              </Card>
              <Card style={styles.statCard}>
                <View style={styles.statIconContainer}>
                  <Ionicons name="hourglass-outline" size={22} color={Colors.warning} />
                </View>
                <Text style={styles.statLabel}>Pending</Text>
                <Text style={styles.statValue}>
                  {formatPaise(computedStats.pendingPayments)}
                </Text>
              </Card>
            </View>

            <Text style={styles.sectionTitle}>Recent Invoices</Text>
            <View style={styles.dateFilterRow}>
              <TouchableOpacity style={styles.dateBtn} onPress={() => setShowFromPicker(true)}>
                <Text style={styles.dateBtnLabel}>From</Text>
                <Text style={styles.dateBtnValue}>{dateFrom || 'Select'}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.dateBtn} onPress={() => setShowToPicker(true)}>
                <Text style={styles.dateBtnLabel}>To</Text>
                <Text style={styles.dateBtnValue}>{dateTo || 'Select'}</Text>
              </TouchableOpacity>
              {(dateFrom || dateTo) && (
                <TouchableOpacity
                  onPress={() => {
                    setDateFrom('');
                    setDateTo('');
                  }}
                  style={styles.clearBtn}
                >
                  <Text style={styles.clearBtnText}>Clear</Text>
                </TouchableOpacity>
              )}
            </View>
            <Card style={styles.projectWiseCard}>
              <Text style={styles.projectWiseTitle}>Project-wise</Text>
              {projectWise.length === 0 ? (
                <Text style={styles.projectWiseEmpty}>No data in selected range.</Text>
              ) : (
                projectWise.map((row) => (
                  <View key={row.project} style={styles.projectWiseRow}>
                    <Text style={styles.projectWiseProject}>{row.project}</Text>
                    <Text style={styles.projectWiseAmount}>{formatPaise(row.total)} ({row.count})</Text>
                  </View>
                ))
              )}
            </Card>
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
      {showFromPicker && (
        <DateTimePicker
          value={dateFrom ? new Date(dateFrom + 'T00:00:00') : new Date()}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(_, selected) => {
            setShowFromPicker(false);
            if (!selected) return;
            const y = selected.getFullYear();
            const m = String(selected.getMonth() + 1).padStart(2, '0');
            const d = String(selected.getDate()).padStart(2, '0');
            setDateFrom(`${y}-${m}-${d}`);
          }}
        />
      )}
      {showToPicker && (
        <DateTimePicker
          value={dateTo ? new Date(dateTo + 'T00:00:00') : new Date()}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(_, selected) => {
            setShowToPicker(false);
            if (!selected) return;
            const y = selected.getFullYear();
            const m = String(selected.getMonth() + 1).padStart(2, '0');
            const d = String(selected.getDate()).padStart(2, '0');
            setDateTo(`${y}-${m}-${d}`);
          }}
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
  dateFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  dateBtn: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadius,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    backgroundColor: Colors.surface,
  },
  dateBtnLabel: {
    ...Typography.small,
    color: Colors.textSecondary,
  },
  dateBtnValue: {
    ...Typography.captionBold,
    color: Colors.text,
  },
  clearBtn: {
    marginLeft: 'auto',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  clearBtnText: {
    ...Typography.captionBold,
    color: Colors.primary,
  },
  projectWiseCard: {
    marginBottom: Spacing.md,
  },
  projectWiseTitle: {
    ...Typography.captionBold,
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
  },
  projectWiseEmpty: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  projectWiseRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.xs,
  },
  projectWiseProject: {
    ...Typography.caption,
    color: Colors.text,
    flex: 1,
    marginRight: Spacing.sm,
  },
  projectWiseAmount: {
    ...Typography.captionBold,
    color: Colors.text,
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
