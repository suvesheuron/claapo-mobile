import React, { useCallback, useState, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  TextInput,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ProjectStatus } from '../../types/models';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Platform } from 'react-native';
import { Colors, Typography, Spacing, Shadows } from '../../theme';
import Card from '../../components/ui/Card';
import EmptyState from '../../components/ui/EmptyState';
import { getInvoices } from '../../api/endpoints/invoices';
import { getProjectsWithStats, type ProjectWithStats } from '../../api/endpoints/projects';
import { formatPaise } from '../../utils/currency';
import { useAuthStore } from '../../stores/authStore';
import type { Invoice, InvoiceStatus } from '../../types/models';

function formatProjectDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' });
}

const PROJECT_STATUS_BADGE: Record<
  ProjectStatus,
  { label: string; bg: string; text: string; border: string }
> = {
  active: { label: 'active', bg: Colors.successLight, text: Colors.success, border: Colors.success },
  completed: { label: 'completed', bg: Colors.infoLight, text: Colors.info, border: Colors.info },
  draft: { label: 'draft', bg: Colors.backgroundAlt, text: Colors.textSecondary, border: Colors.border },
  open: { label: 'open', bg: Colors.primaryLight, text: Colors.primary, border: Colors.primary },
  cancelled: { label: 'cancelled', bg: Colors.backgroundAlt, text: Colors.textTertiary, border: Colors.border },
};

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
  const insets = useSafeAreaInsets();
  const user = useAuthStore((s) => s.user);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [projects, setProjects] = useState<ProjectWithStats[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<InvoiceStatus | 'all'>('all');
  const [projectSearch, setProjectSearch] = useState('');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [dateFromPicker, setDateFromPicker] = useState(false);
  const [dateToPicker, setDateToPicker] = useState(false);

  // Get issuedOn date from route params (when navigated from calendar date click)
  const issuedOnDate = route?.params?.issuedOn ?? null;

  const fetchInvoices = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const projectScoped = await getInvoices(selectedProjectId ?? undefined);
      const filteredData = projectScoped.filter((inv) => {
        // Drafts created by individual/vendor should not be shown to company before send.
        if (user?.role === 'company' && inv.status === 'draft') {
          const issuerRole = inv.issuer?.role;
          if (issuerRole === 'individual' || issuerRole === 'vendor') return false;
        }
        return true;
      });
      setInvoices(filteredData);
    } catch (err: any) {
      setError(err?.message ?? 'Failed to load invoices');
    } finally {
      setLoading(false);
    }
  }, [selectedProjectId, user?.role]);

  const fetchProjects = useCallback(async () => {
    try {
      const data = await getProjectsWithStats(100);
      setProjects(data);
    } catch {
      setProjects([]);
    }
  }, []);

  // Refetch whenever this screen comes back into focus (e.g. after creating an invoice).
  useFocusEffect(
    useCallback(() => {
      fetchProjects();
      fetchInvoices();
    }, [fetchInvoices, fetchProjects]),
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

  // Filter by date range and search (client-side, aligned with web UI)
  const filteredInvoices = useMemo(() => {
    let result = filteredByDate;
    
    // Apply date range filter
    if (dateFrom || dateTo) {
      result = result.filter((inv) => {
        const invDate = new Date(inv.createdAt).setHours(0, 0, 0, 0);
        const from = dateFrom ? new Date(dateFrom + 'T00:00:00').getTime() : 0;
        const to = dateTo ? new Date(dateTo + 'T23:59:59').getTime() : Infinity;
        return invDate >= from && invDate <= to;
      });
    }
    
    // Apply project search
    if (projectSearch.trim()) {
      result = result.filter((inv) =>
        (inv.project?.title ?? '').toLowerCase().includes(projectSearch.trim().toLowerCase()),
      );
    }
    
    return result;
  }, [filteredByDate, dateFrom, dateTo, projectSearch]);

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
    const counterparty = user?.role === 'company' ? getDisplayName(item) : getRecipientName(item);
    const statusAccentColor = {
      draft: Colors.textSecondary,
      sent: Colors.info,
      paid: Colors.success,
      overdue: Colors.warning,
      cancelled: Colors.statusCancelled,
    }[item.status] ?? Colors.textSecondary;

    return (
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={() => navigation.navigate('InvoiceDetail', { invoiceId: item.id })}
        style={styles.card}
      >
        {/* Status accent line on left */}
        <View style={[styles.statusAccent, { backgroundColor: statusAccentColor }]} />
        
        <View style={styles.cardContent}>
          <View style={styles.cardIcon}>
            <Ionicons name="document-text" size={18} color={Colors.primary} />
          </View>
          
          <View style={styles.cardMain}>
            <View style={styles.cardHeader}>
              <Text style={styles.invoiceNumber} numberOfLines={1}>{item.invoiceNumber}</Text>
              <View style={[styles.badge, { backgroundColor: colors.bg }]}>
                <View style={[styles.badgeDot, { backgroundColor: colors.text }]} />
                <Text style={[styles.badgeText, { color: colors.text }]}>
                  {item.status.charAt(0).toUpperCase() + item.status.slice(1)}
                </Text>
              </View>
            </View>
            
            <Text style={styles.projectText} numberOfLines={1}>
              {item.project?.title ?? 'No project'}
              {' '}
              <Text style={styles.separatorText}>·</Text>
              {' '}
              <Text style={styles.counterpartyLabel}>
                {user?.role === 'company' ? 'From' : 'To'}: <Text style={styles.counterpartyName}>{counterparty}</Text>
              </Text>
            </Text>
            
            {item.dueDate && (
              <Text style={styles.dueDateText}>
                Due {new Date(item.dueDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
              </Text>
            )}
          </View>
          
          <View style={styles.cardAmount}>
            <Text style={styles.amount}>{formatPaise(item.totalAmount)}</Text>
            <Text style={styles.date}>
              {new Date(item.createdAt).toLocaleDateString('en-IN', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })}
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const projectListSubtitle =
    user?.role === 'company'
      ? 'Select a project to view invoices from crew and vendors.'
      : user?.role === 'individual' || user?.role === 'vendor'
        ? 'Select a project to view and manage invoices for that project.'
        : 'Select a project to view invoices.';

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {!selectedProjectId && (
        <FlatList
          style={styles.listFlex}
          data={projects}
          keyExtractor={(item) => item.id}
          contentContainerStyle={
            projects.length
              ? [styles.list, { paddingBottom: Spacing.xxl + insets.bottom }]
              : [styles.emptyContainer, { paddingBottom: Spacing.xxl + insets.bottom }]
          }
          ListHeaderComponent={
            <View style={styles.pageHeader}>
              <View style={styles.pageTitleRow}>
                <View style={styles.pageTitleIcon}>
                  <Ionicons name="document-text" size={20} color={Colors.primary} />
                </View>
                <View style={styles.pageTitleTextBlock}>
                  <Text style={styles.pageTitle}>Invoices</Text>
                  <Text style={styles.pageSubtitle}>{projectListSubtitle}</Text>
                </View>
              </View>
            </View>
          }
          renderItem={({ item }) => {
            const count = item.invoiceCount ?? 0;
            const st = PROJECT_STATUS_BADGE[item.status] ?? PROJECT_STATUS_BADGE.draft;
            return (
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setSelectedProjectId(item.id)}
                style={styles.projectPickCard}
              >
                <View style={styles.projectPickIcon}>
                  <Ionicons name="document-text" size={20} color={Colors.primary} />
                </View>
                <View style={styles.projectPickMain}>
                  <View style={styles.projectPickTop}>
                    <Text style={styles.projectPickTitle} numberOfLines={2}>
                      {item.title}
                    </Text>
                    <View style={[styles.projectStatusPill, { backgroundColor: st.bg, borderColor: st.border }]}>
                      <Text style={[styles.projectStatusPillText, { color: st.text }]}>{item.status}</Text>
                    </View>
                  </View>
                  <Text style={styles.projectPickDates}>
                    {formatProjectDate(item.startDate)} — {formatProjectDate(item.endDate)}
                  </Text>
                  <View style={styles.projectPickFooter}>
                    <View style={styles.invoiceCountPill}>
                      <Ionicons name="document-text-outline" size={12} color={Colors.primary} />
                      <Text style={styles.invoiceCountPillText}>
                        {count} {count === 1 ? 'invoice' : 'invoices'}
                      </Text>
                    </View>
                    {count === 0 && <Text style={styles.noInvoicesHint}>No invoices yet</Text>}
                  </View>
                </View>
              </TouchableOpacity>
            );
          }}
          ListEmptyComponent={
            <EmptyState
              icon="folder-outline"
              title="No projects yet"
              subtitle="Create a project or accept a booking to start managing invoices."
            />
          }
        />
      )}

      {selectedProjectId && (
        <>
      <View style={styles.tabBar}>
        <TouchableOpacity onPress={() => setSelectedProjectId(null)} style={{ marginRight: Spacing.sm }}>
          <Ionicons name="arrow-back" size={20} color={Colors.text} />
        </TouchableOpacity>
      {/* Filter Tabs */}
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

      <View style={styles.scopeHeader}>
        <Text style={styles.scopeProjectTitle} numberOfLines={2}>
          {projects.find((p) => p.id === selectedProjectId)?.title ?? 'Project invoices'}
        </Text>
        <Text style={styles.scopeSubtitle}>
          {user?.role === 'company'
            ? 'Invoices received from crew and vendors'
            : 'Invoices you have sent to clients'}
        </Text>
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

      {/* Search and Date Range Filters (aligned with web UI) */}
      {!loading && invoices.length > 0 && (
        <View style={styles.filtersContainer}>
          {/* Search Bar */}
          <View style={styles.searchBar}>
            <Ionicons name="search" size={18} color={Colors.textTertiary} style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              value={projectSearch}
              onChangeText={setProjectSearch}
              placeholder="Search by project name…"
              placeholderTextColor={Colors.textTertiary}
            />
            {projectSearch.length > 0 && (
              <TouchableOpacity onPress={() => setProjectSearch('')}>
                <Ionicons name="close-circle" size={18} color={Colors.textTertiary} />
              </TouchableOpacity>
            )}
          </View>

          {/* Date Range Filter */}
          <View style={styles.dateRangeCard}>
            <Ionicons name="calendar-outline" size={18} color={Colors.textTertiary} />
            <Text style={styles.dateRangeLabel}>From</Text>
            <TouchableOpacity
              style={styles.dateButton}
              onPress={() => setDateFromPicker(true)}
            >
              <Text style={dateFrom ? styles.dateValueText : styles.datePlaceholderText}>
                {dateFrom
                  ? new Date(dateFrom + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
                  : 'Select date'}
              </Text>
            </TouchableOpacity>
            <Text style={styles.dateRangeLabel}>To</Text>
            <TouchableOpacity
              style={styles.dateButton}
              onPress={() => setDateToPicker(true)}
            >
              <Text style={dateTo ? styles.dateValueText : styles.datePlaceholderText}>
                {dateTo
                  ? new Date(dateTo + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
                  : 'Select date'}
              </Text>
            </TouchableOpacity>
            {(dateFrom || dateTo) && (
              <TouchableOpacity
                style={styles.clearDatesButton}
                onPress={() => {
                  setDateFrom('');
                  setDateTo('');
                }}
              >
                <Text style={styles.clearDatesText}>Clear</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Active date filter indicator */}
          {(dateFrom || dateTo) && (
            <View style={styles.activeFilterIndicator}>
              <View style={styles.activeFilterDot} />
              <Text style={styles.activeFilterText}>
                Showing invoices from{' '}
                {dateFrom
                  ? new Date(dateFrom + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
                  : '—'}
                {' '}to{' '}
                {dateTo
                  ? new Date(dateTo + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
                  : '—'}
              </Text>
            </View>
          )}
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
      ) : filteredInvoices.length === 0 ? (
        <EmptyState
          icon="receipt-outline"
          title={
            projectSearch.trim()
              ? 'No invoices match your search'
              : issuedOnDate
              ? 'No invoices on this date'
              : dateFrom || dateTo
              ? 'No invoices in this date range'
              : 'No invoices yet'
          }
          subtitle={
            projectSearch.trim()
              ? 'Try a different project name or clear the search'
              : issuedOnDate
              ? 'No invoices were issued on this specific date'
              : dateFrom || dateTo
              ? 'Nothing was issued in this date range'
              : 'Your invoices will appear here'
          }
          actionLabel={
            projectSearch.trim()
              ? 'Clear search'
              : (dateFrom || dateTo)
              ? 'View all invoices'
              : undefined
          }
          onAction={
            projectSearch.trim()
              ? () => setProjectSearch('')
              : (dateFrom || dateTo)
              ? () => { setDateFrom(''); setDateTo(''); }
              : undefined
          }
        />
      ) : (
        <FlatList
          data={filteredInvoices}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={[styles.list, { paddingBottom: Spacing.xxl + insets.bottom }]}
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
      </>
      )}

      {/* Date Pickers */}
      {dateFromPicker && (
        <DateTimePicker
          value={dateFrom ? new Date(dateFrom + 'T00:00:00') : new Date()}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(event, selected) => {
            setDateFromPicker(false);
            if (selected) {
              const y = selected.getFullYear();
              const m = String(selected.getMonth() + 1).padStart(2, '0');
              const d = String(selected.getDate()).padStart(2, '0');
              setDateFrom(`${y}-${m}-${d}`);
            }
          }}
        />
      )}

      {dateToPicker && (
        <DateTimePicker
          value={dateTo ? new Date(dateTo + 'T00:00:00') : new Date()}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(event, selected) => {
            setDateToPicker(false);
            if (selected) {
              const y = selected.getFullYear();
              const m = String(selected.getMonth() + 1).padStart(2, '0');
              const d = String(selected.getDate()).padStart(2, '0');
              setDateTo(`${y}-${m}-${d}`);
            }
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
  listFlex: {
    flex: 1,
  },
  pageHeader: {
    paddingHorizontal: Spacing.screenPadding,
    paddingBottom: Spacing.lg,
  },
  pageTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  pageTitleIcon: {
    width: 44,
    height: 44,
    borderRadius: Spacing.borderRadiusLg,
    backgroundColor: Colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.primarySubtle,
  },
  pageTitleTextBlock: {
    flex: 1,
    minWidth: 0,
  },
  pageTitle: {
    ...Typography.h2,
    color: Colors.text,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  pageSubtitle: {
    ...Typography.body,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
    lineHeight: 22,
  },
  projectPickCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: Colors.surface,
    borderRadius: Spacing.borderRadiusLg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
    ...Shadows.sm,
  },
  projectPickIcon: {
    width: 48,
    height: 48,
    borderRadius: Spacing.borderRadius,
    backgroundColor: Colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.primarySubtle,
  },
  projectPickMain: {
    flex: 1,
    minWidth: 0,
  },
  projectPickTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    marginBottom: Spacing.xs,
  },
  projectPickTitle: {
    ...Typography.bodyBold,
    color: Colors.text,
    flex: 1,
    minWidth: 0,
  },
  projectStatusPill: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Spacing.borderRadiusFull,
    borderWidth: 1,
  },
  projectStatusPillText: {
    ...Typography.smallBold,
    textTransform: 'capitalize',
  },
  projectPickDates: {
    ...Typography.small,
    color: Colors.textTertiary,
    marginBottom: Spacing.sm,
  },
  projectPickFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  invoiceCountPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Spacing.borderRadius,
    backgroundColor: Colors.primaryLight,
    borderWidth: 1,
    borderColor: Colors.primarySubtle,
  },
  invoiceCountPillText: {
    ...Typography.small,
    fontWeight: '700',
    color: Colors.primary,
  },
  noInvoicesHint: {
    ...Typography.small,
    color: Colors.textTertiary,
  },
  scopeHeader: {
    paddingHorizontal: Spacing.screenPadding,
    paddingBottom: Spacing.md,
    backgroundColor: Colors.background,
  },
  scopeProjectTitle: {
    ...Typography.h3,
    color: Colors.text,
    fontWeight: '700',
  },
  scopeSubtitle: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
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
  filtersContainer: {
    paddingHorizontal: Spacing.screenPadding,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadius,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    marginBottom: Spacing.md,
  },
  searchIcon: {
    marginRight: Spacing.sm,
  },
  searchInput: {
    flex: 1,
    ...Typography.body,
    color: Colors.text,
  },
  dateRangeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    backgroundColor: Colors.surface,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderRadius: Spacing.borderRadius,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: Spacing.sm,
  },
  dateRangeLabel: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  dateButton: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm,
    borderRadius: Spacing.borderRadius,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  dateValueText: {
    ...Typography.caption,
    color: Colors.text,
  },
  datePlaceholderText: {
    ...Typography.caption,
    color: Colors.textTertiary,
  },
  clearDatesButton: {
    marginLeft: 'auto',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm,
  },
  clearDatesText: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: '600',
  },
  activeFilterIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  activeFilterDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.primary,
  },
  activeFilterText: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: '600',
    flex: 1,
  },
  list: {
    padding: Spacing.screenPadding,
    paddingTop: Spacing.md,
  },
  emptyContainer: {
    flexGrow: 1,
  },
  card: {
    marginBottom: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: Spacing.borderRadiusLg,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    ...Shadows.sm,
  },
  statusAccent: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
  },
  cardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.lg,
    paddingLeft: Spacing.lg,
  },
  cardIcon: {
    width: 40,
    height: 40,
    borderRadius: Spacing.borderRadius,
    backgroundColor: Colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.md,
  },
  cardMain: {
    flex: 1,
    minWidth: 0,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: 4,
  },
  invoiceNumber: {
    ...Typography.bodyBold,
    color: Colors.text,
    flex: 1,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Spacing.borderRadiusFull,
  },
  badgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 4,
  },
  badgeText: {
    ...Typography.small,
    fontWeight: '600',
  },
  projectText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginBottom: 2,
  },
  separatorText: {
    color: Colors.border,
    marginHorizontal: 2,
  },
  counterpartyLabel: {
    color: Colors.textSecondary,
  },
  counterpartyName: {
    color: Colors.text,
    fontWeight: '500',
  },
  dueDateText: {
    ...Typography.small,
    color: Colors.textTertiary,
    marginTop: 2,
  },
  cardAmount: {
    alignItems: 'flex-end',
    marginLeft: Spacing.md,
  },
  amount: {
    ...Typography.bodyBold,
    color: Colors.text,
  },
  date: {
    ...Typography.small,
    color: Colors.textSecondary,
    marginTop: 2,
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
    borderRadius: Spacing.borderRadius,
    backgroundColor: Colors.primaryLight,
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
