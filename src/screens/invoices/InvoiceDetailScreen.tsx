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
import { Colors, Typography, Spacing } from '../../theme';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import { getInvoiceDetail, sendInvoice, cancelInvoice, markAsPaid } from '../../api/endpoints/invoices';
import { formatPaise } from '../../utils/currency';
import { useAuthStore } from '../../stores/authStore';
import type { Invoice, InvoiceStatus } from '../../types/models';

const statusColors: Record<InvoiceStatus, { text: string; bg: string }> = {
  draft: { text: Colors.textSecondary, bg: Colors.borderLight },
  sent: { text: Colors.info, bg: Colors.infoLight },
  paid: { text: Colors.success, bg: Colors.successLight },
  overdue: { text: Colors.warning, bg: Colors.warningLight },
  cancelled: { text: Colors.statusCancelled, bg: Colors.statusCancelledBg },
};

export default function InvoiceDetailScreen({ route, navigation }: any) {
  const invoiceId = route.params?.invoiceId;
  const user = useAuthStore((s) => s.user);
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [loading, setLoading] = useState(!!invoiceId);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchInvoice = useCallback(async () => {
    if (!invoiceId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await getInvoiceDetail(invoiceId);
      setInvoice(data);
    } catch (err: any) {
      setError(err?.message ?? 'Failed to load invoice');
    } finally {
      setLoading(false);
    }
  }, [invoiceId]);

  useEffect(() => {
    fetchInvoice();
  }, [fetchInvoice]);

  if (!invoiceId) {
    if (navigation?.canGoBack?.()) navigation.goBack();
    return null;
  }

  const handleSend = async () => {
    Alert.alert('Send Invoice', 'Are you sure you want to send this invoice?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Send',
        onPress: async () => {
          setActionLoading(true);
          try {
            const updated = await sendInvoice(invoiceId);
            setInvoice(updated);
          } catch (err: any) {
            Alert.alert('Error', err?.message ?? 'Failed to send invoice');
          } finally {
            setActionLoading(false);
          }
        },
      },
    ]);
  };

  const handleMarkPaid = async () => {
    Alert.alert('Mark as Paid', 'Confirm this invoice has been paid?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Mark Paid',
        onPress: async () => {
          setActionLoading(true);
          try {
            const updated = await markAsPaid(invoiceId);
            setInvoice(updated);
          } catch (err: any) {
            Alert.alert('Error', err?.message ?? 'Failed to mark as paid');
          } finally {
            setActionLoading(false);
          }
        },
      },
    ]);
  };

  const handleCancel = async () => {
    Alert.alert('Cancel Invoice', 'Are you sure you want to cancel this invoice?', [
      { text: 'No', style: 'cancel' },
      {
        text: 'Cancel Invoice',
        style: 'destructive',
        onPress: async () => {
          setActionLoading(true);
          try {
            const updated = await cancelInvoice(invoiceId);
            setInvoice(updated);
          } catch (err: any) {
            Alert.alert('Error', err?.message ?? 'Failed to cancel invoice');
          } finally {
            setActionLoading(false);
          }
        },
      },
    ]);
  };

  const getDisplayName = (u: any): string => {
    if (u?.individualProfile) return u.individualProfile.displayName;
    if (u?.companyProfile) return u.companyProfile.companyName;
    if (u?.vendorProfile) return u.vendorProfile.companyName;
    return u?.email ?? 'Unknown';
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

  if (error || !invoice) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.center}>
          <Text style={styles.errorText}>{error ?? 'Invoice not found'}</Text>
          <Button title="Retry" onPress={fetchInvoice} variant="outline" />
        </View>
      </SafeAreaView>
    );
  }

  const colors = statusColors[invoice.status];
  const isIssuer = user?.id === invoice.issuerUserId;
  const isRecipient = user?.id === invoice.recipientUserId;

  return (
    <SafeAreaView style={styles.container}>
      {/* Nav Header */}
      <View style={styles.navHeader}>
        <TouchableOpacity onPress={() => navigation.goBack()} activeOpacity={0.7}>
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.navHeaderTitle}>Invoice Details</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <Card style={styles.headerCard}>
          <View style={styles.headerRow}>
            <Text style={styles.invoiceNumber}>{invoice.invoiceNumber}</Text>
            <View style={[styles.badge, { backgroundColor: colors.bg }]}>
              <Text style={[styles.badgeText, { color: colors.text }]}>
                {invoice.status.charAt(0).toUpperCase() + invoice.status.slice(1)}
              </Text>
            </View>
          </View>
          {invoice.dueDate && (
            <Text style={styles.dueDate}>
              Due:{' '}
              {new Date(invoice.dueDate).toLocaleDateString('en-IN', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })}
            </Text>
          )}
        </Card>

        {/* From / To */}
        <Card style={styles.section}>
          <View style={styles.partyRow}>
            <View style={styles.partyCol}>
              <Text style={styles.partyLabel}>From</Text>
              <Text style={styles.partyName}>{getDisplayName(invoice.issuer)}</Text>
              {invoice.issuer?.email && (
                <Text style={styles.partyEmail}>{invoice.issuer.email}</Text>
              )}
            </View>
            <Ionicons name="arrow-forward" size={20} color={Colors.textTertiary} />
            <View style={[styles.partyCol, { alignItems: 'flex-end' }]}>
              <Text style={styles.partyLabel}>To</Text>
              <Text style={styles.partyName}>{getDisplayName(invoice.recipient)}</Text>
              {invoice.recipient?.email && (
                <Text style={styles.partyEmail}>{invoice.recipient.email}</Text>
              )}
            </View>
          </View>
        </Card>

        {/* Project */}
        {invoice.project && (
          <Card style={styles.section}>
            <Text style={styles.sectionLabel}>Project</Text>
            <Text style={styles.projectTitle}>{invoice.project.title}</Text>
          </Card>
        )}

        {/* Line Items */}
        <Card style={styles.section}>
          <Text style={styles.sectionLabel}>Line Items</Text>
          {/* Table Header */}
          <View style={styles.tableHeader}>
            <Text style={[styles.tableHeaderText, { flex: 2 }]}>Description</Text>
            <Text style={[styles.tableHeaderText, styles.tableCenter]}>Qty</Text>
            <Text style={[styles.tableHeaderText, styles.tableRight]}>Price</Text>
            <Text style={[styles.tableHeaderText, styles.tableRight]}>Amount</Text>
          </View>
          {(invoice.lineItems ?? []).map((item, idx) => (
            <View key={item.id ?? idx} style={styles.tableRow}>
              <Text style={[styles.tableCell, { flex: 2 }]} numberOfLines={2}>
                {item.description}
              </Text>
              <Text style={[styles.tableCell, styles.tableCenter]}>{item.quantity}</Text>
              <Text style={[styles.tableCell, styles.tableRight]}>
                {formatPaise(item.unitPrice)}
              </Text>
              <Text style={[styles.tableCell, styles.tableRight]}>
                {formatPaise(item.amount)}
              </Text>
            </View>
          ))}

          {/* Totals */}
          <View style={styles.totalsSection}>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Subtotal</Text>
              <Text style={styles.totalValue}>{formatPaise(invoice.amount)}</Text>
            </View>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>GST (18%)</Text>
              <Text style={styles.totalValue}>{formatPaise(invoice.gstAmount)}</Text>
            </View>
            <View style={[styles.totalRow, styles.grandTotalRow]}>
              <Text style={styles.grandTotalLabel}>Total</Text>
              <Text style={styles.grandTotalValue}>
                {formatPaise(invoice.totalAmount)}
              </Text>
            </View>
          </View>
        </Card>

        {/* Actions */}
        <View style={styles.actions}>
          {invoice.status === 'draft' && isIssuer && (
            <>
              <Button
                title="Send Invoice"
                onPress={handleSend}
                icon="send-outline"
                fullWidth
                loading={actionLoading}
              />
              <View style={styles.actionSpacer} />
              <Button
                title="Cancel Invoice"
                onPress={handleCancel}
                variant="danger"
                icon="close-circle-outline"
                fullWidth
                loading={actionLoading}
              />
            </>
          )}
          {invoice.status === 'sent' && isRecipient && (
            <Button
              title="Mark as Paid"
              onPress={handleMarkPaid}
              icon="checkmark-circle-outline"
              fullWidth
              loading={actionLoading}
            />
          )}
          {invoice.status === 'sent' && isIssuer && (
            <Button
              title="Cancel Invoice"
              onPress={handleCancel}
              variant="danger"
              icon="close-circle-outline"
              fullWidth
              loading={actionLoading}
            />
          )}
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
  navHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.screenPadding,
    paddingVertical: Spacing.md,
  },
  navHeaderTitle: {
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
    padding: Spacing.screenPadding,
  },
  errorText: {
    ...Typography.body,
    color: Colors.error,
    marginBottom: Spacing.lg,
  },
  headerCard: {
    marginBottom: Spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  invoiceNumber: {
    ...Typography.h2,
    color: Colors.text,
  },
  badge: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: Spacing.borderRadiusFull,
  },
  badgeText: {
    ...Typography.smallBold,
  },
  dueDate: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: Spacing.sm,
  },
  section: {
    marginBottom: Spacing.md,
  },
  sectionLabel: {
    ...Typography.captionBold,
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: Spacing.md,
  },
  partyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  partyCol: {
    flex: 1,
  },
  partyLabel: {
    ...Typography.small,
    color: Colors.textTertiary,
    marginBottom: Spacing.xs,
  },
  partyName: {
    ...Typography.bodyBold,
    color: Colors.text,
  },
  partyEmail: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  projectTitle: {
    ...Typography.bodyBold,
    color: Colors.text,
  },
  tableHeader: {
    flexDirection: 'row',
    paddingBottom: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    marginBottom: Spacing.sm,
  },
  tableHeaderText: {
    ...Typography.smallBold,
    color: Colors.textTertiary,
    flex: 1,
  },
  tableCenter: {
    textAlign: 'center',
  },
  tableRight: {
    textAlign: 'right',
  },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  tableCell: {
    ...Typography.caption,
    color: Colors.text,
    flex: 1,
    flexShrink: 1,
  },
  totalsSection: {
    marginTop: Spacing.lg,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  totalLabel: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  totalValue: {
    ...Typography.captionBold,
    color: Colors.text,
  },
  grandTotalRow: {
    marginTop: Spacing.sm,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  grandTotalLabel: {
    ...Typography.h3,
    color: Colors.text,
  },
  grandTotalValue: {
    ...Typography.h3,
    color: Colors.primary,
  },
  actions: {
    marginTop: Spacing.lg,
  },
  actionSpacer: {
    height: Spacing.md,
  },
});
