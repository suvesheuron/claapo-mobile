import React, { useCallback, useState } from 'react';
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
import { useFocusEffect } from '@react-navigation/native';
import { Colors, Typography, Spacing, Shadows } from '../../theme';
import Card from '../../components/ui/Card';
import EmptyState from '../../components/ui/EmptyState';
import { getInvoices } from '../../api/endpoints/invoices';
import { formatPaise } from '../../utils/currency';
import { useAuthStore } from '../../stores/authStore';
import type { Invoice, InvoiceStatus } from '../../types/models';

const TABS: { label: string; value: InvoiceStatus | 'all' }[] = [
  { label: 'All', value: 'all' },
  { label: 'Draft', value: 'draft' },
  { label: 'Sent', value: 'sent' },
  { label: 'Paid', value: 'paid' },
  { label: 'Overdue', value: 'overdue' },
];

const statusColors: Record<InvoiceStatus, { text: string; bg: string }> = {
  draft: { text: Colors.textSecondary, bg: Colors.borderLight },
  sent: { text: Colors.info, bg: Colors.infoLight },
  paid: { text: Colors.success, bg: Colors.successLight },
  overdue: { text: Colors.warning, bg: Colors.warningLight },
  cancelled: { text: Colors.statusCancelled, bg: Colors.statusCancelledBg },
};

export default function InvoicesListScreen({ navigation, route }: any) {
  const user = useAuthStore((s) => s.user);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<InvoiceStatus | 'all'>('all');
  
  // Get issuedOn date from route params (when navigated from calendar date click)
  const issuedOnDate = route?.params?.issuedOn ?? null;

  const fetchInvoices = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getInvoices();
      setInvoices(data);
    } catch (err: any) {
      setError(err?.message ?? 'Failed to load invoices');
    } finally {
      setLoading(false);
    }
  }, []);

  // Refetch whenever this screen comes back into focus (e.g. after creating an invoice).
  useFocusEffect(
    useCallback(() => {
      fetchInvoices();
    }, [fetchInvoices]),
  );

  const filtered =
    activeTab === 'all'
      ? invoices
      : invoices.filter((inv) => inv.status === activeTab);
  
  // Filter by issuedOn date if provided (from calendar date click)
  const filteredByDate = issuedOnDate
    ? filtered.filter((inv) => {
        const invDate = new Date(inv.createdAt);
        const invDateKey = `${invDate.getFullYear()}-${String(invDate.getMonth() + 1).padStart(2, '0')}-${String(invDate.getDate()).padStart(2, '0')}`;
        return invDateKey === issuedOnDate;
      })
    : filtered;

  const getDisplayName = (inv: Invoice): string => {
    if (inv.issuer?.individualProfile) return inv.issuer.individualProfile.displayName;
    if (inv.issuer?.companyProfile) return inv.issuer.companyProfile.companyName;
    if (inv.issuer?.vendorProfile) return inv.issuer.vendorProfile.companyName;
    return inv.issuer?.email ?? 'Unknown';
  };

  const getRecipientName = (inv: Invoice): string => {
    if (inv.recipient?.companyProfile) return inv.recipient.companyProfile.companyName;
    if (inv.recipient?.individualProfile) return inv.recipient.individualProfile.displayName;
    if (inv.recipient?.vendorProfile) return inv.recipient.vendorProfile.companyName;
    return inv.recipient?.email ?? 'Unknown';
  };

  const canCreate = user?.role === 'individual' || user?.role === 'vendor';

  const renderItem = ({ item }: { item: Invoice }) => {
    const colors = statusColors[item.status];
    return (
      <Card
        style={styles.card}
        onPress={() => navigation.navigate('InvoiceDetail', { invoiceId: item.id })}
      >
        <View style={styles.cardHeader}>
          <Text style={styles.invoiceNumber}>{item.invoiceNumber}</Text>
          <View style={[styles.badge, { backgroundColor: colors.bg }]}>
            <Text style={[styles.badgeText, { color: colors.text }]}>
              {item.status.charAt(0).toUpperCase() + item.status.slice(1)}
            </Text>
          </View>
        </View>
        <View style={styles.cardRow}>
          <Text style={styles.labelText}>From:</Text>
          <Text style={styles.valueText} numberOfLines={1}>
            {getDisplayName(item)}
          </Text>
        </View>
        <View style={styles.cardRow}>
          <Text style={styles.labelText}>To:</Text>
          <Text style={styles.valueText} numberOfLines={1}>
            {getRecipientName(item)}
          </Text>
        </View>
        <View style={styles.cardFooter}>
          <Text style={styles.amount}>{formatPaise(item.totalAmount)}</Text>
          <Text style={styles.date}>
            {new Date(item.createdAt).toLocaleDateString('en-IN', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            })}
          </Text>
        </View>
      </Card>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Filter Tabs */}
      <View style={styles.tabBar}>
        {TABS.map((tab) => {
          const isActive = activeTab === tab.value;
          return (
            <TouchableOpacity
              key={tab.value}
              style={[styles.tab, isActive && styles.tabActive]}
              onPress={() => setActiveTab(tab.value)}
            >
              <Text style={[styles.tabText, isActive && styles.tabTextActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Date Filter Header (when navigated from calendar) */}
      {issuedOnDate && (
        <View style={styles.dateFilterHeader}>
          <Ionicons name="calendar-outline" size={20} color={Colors.primary} />
          <Text style={styles.dateFilterText}>
            Invoices issued on {new Date(issuedOnDate + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
          </Text>
          <TouchableOpacity onPress={() => navigation.setParams({ issuedOn: undefined })}>
            <Ionicons name="close-circle" size={20} color={Colors.textTertiary} />
          </TouchableOpacity>
        </View>
      )}

      {/* Content */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity onPress={fetchInvoices} style={styles.retryBtn}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : filteredByDate.length === 0 ? (
        <EmptyState
          icon="receipt-outline"
          title={issuedOnDate ? 'No invoices on this date' : 'No invoices'}
          subtitle={issuedOnDate ? 'No invoices were issued on this specific date' : 'Your invoices will appear here'}
        />
      ) : (
        <FlatList
          data={filteredByDate}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* FAB */}
      {canCreate && (
        <TouchableOpacity
          style={styles.fab}
          onPress={() => navigation.navigate('CreateInvoice')}
          activeOpacity={0.8}
        >
          <Ionicons name="add" size={28} color={Colors.surface} />
        </TouchableOpacity>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  tabBar: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.screenPadding,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  tab: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Spacing.borderRadiusFull,
    marginRight: Spacing.sm,
  },
  tabActive: {
    backgroundColor: Colors.primaryLight,
  },
  tabText: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  tabTextActive: {
    ...Typography.captionBold,
    color: Colors.primary,
  },
  dateFilterHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: Spacing.screenPadding,
    paddingVertical: Spacing.md,
    marginBottom: Spacing.md,
  },
  dateFilterText: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: '600',
    flex: 1,
  },
  list: {
    padding: Spacing.screenPadding,
    paddingBottom: 80,
  },
  card: {
    marginBottom: Spacing.md,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  invoiceNumber: {
    ...Typography.bodyBold,
    color: Colors.text,
  },
  badge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: Spacing.borderRadiusFull,
  },
  badgeText: {
    ...Typography.small,
    fontWeight: '600',
  },
  cardRow: {
    flexDirection: 'row',
    marginBottom: Spacing.xs,
  },
  labelText: {
    ...Typography.caption,
    color: Colors.textTertiary,
    width: 40,
  },
  valueText: {
    ...Typography.caption,
    color: Colors.text,
    flex: 1,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: Spacing.md,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
  amount: {
    ...Typography.h3,
    color: Colors.text,
  },
  date: {
    ...Typography.caption,
    color: Colors.textSecondary,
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
});
