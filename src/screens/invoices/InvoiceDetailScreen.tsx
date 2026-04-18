import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  StyleSheet,
  Linking,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, Shadows } from '../../theme';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import {
  getInvoiceDetail,
  sendInvoice,
  cancelInvoice,
  markAsPaid,
  getInvoiceAttachmentUploadUrl,
  addInvoiceAttachment,
} from '../../api/endpoints/invoices';
import { formatPaise } from '../../utils/currency';
import { useAuthStore } from '../../stores/authStore';
import type { Invoice, InvoiceStatus } from '../../types/models';
import { TAB_BAR_HEIGHT } from '../../navigation/tabConfig';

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
  const [attachmentLoading, setAttachmentLoading] = useState(false);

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
            await sendInvoice(invoiceId);
            await fetchInvoice();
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
            await markAsPaid(invoiceId);
            await fetchInvoice();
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
            await cancelInvoice(invoiceId);
            await fetchInvoice();
          } catch (err: any) {
            Alert.alert('Error', err?.message ?? 'Failed to cancel invoice');
          } finally {
            setActionLoading(false);
          }
        },
      },
    ]);
  };

  const handleAddAttachment = async () => {
    if (!invoiceId) return;
    if (attachmentLoading) return;

    const isIssuerNow = user?.id === invoice?.issuerUserId;
    const canAddAttachments =
      (user?.role === 'individual' || user?.role === 'vendor') &&
      isIssuerNow &&
      (invoice?.status === 'draft' || invoice?.status === 'sent');

    if (!canAddAttachments) {
      Alert.alert('Not allowed', 'Only the invoice issuer can add attachments for draft/sent invoices.');
      return;
    }

    try {
      setAttachmentLoading(true);

      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Permission needed', 'Please allow access to your photo library.');
        return;
      }

      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsMultipleSelection: false,
        quality: 0.85,
      });

      if (picked.canceled) return;
      const asset = picked.assets?.[0];
      if (!asset?.uri) {
        Alert.alert('Error', 'No image selected.');
        return;
      }

      const mimeType = asset.mimeType ?? 'image/jpeg';
      const fileName =
        asset.fileName ?? `invoice-${invoiceId}-${Date.now()}.jpg`;

      // Convert local file URI -> Blob for both upload and size.
      const fileResp = await fetch(asset.uri);
      const blob = await fileResp.blob();
      const size = blob.size;

      const { uploadUrl, key } = await getInvoiceAttachmentUploadUrl(invoiceId, mimeType);

      await fetch(uploadUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': mimeType,
        },
        body: blob,
      });

      await addInvoiceAttachment(invoiceId, {
        fileKey: key,
        fileName,
        mimeType,
        size,
      });

      await fetchInvoice();
    } catch (err: any) {
      Alert.alert('Error', err?.message ?? 'Failed to upload attachment');
    } finally {
      setAttachmentLoading(false);
    }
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
  const canMarkPaid = user?.role === 'company' && invoice.status === 'sent';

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

        {/* Bill From / Bill To */}
        <Card style={styles.section}>
          <View style={styles.partyRow}>
            {/* From Section */}
            <View style={styles.partyCol}>
              <Text style={styles.partyLabel}>Bill From</Text>
              <Text style={styles.partyName}>{getDisplayName(invoice.issuer)}</Text>
              {invoice.issuer?.email && (
                <Text style={styles.partyEmail}>{invoice.issuer.email}</Text>
              )}
              
              {/* GST and PAN numbers */}
              {(invoice.issuerDetails?.gstNumber || invoice.issuerDetails?.panNumber) && (
                <View style={styles.taxNumbers}>
                  {invoice.issuerDetails?.gstNumber && (
                    <Text style={styles.taxNumberText}>
                      GST: {invoice.issuerDetails.gstNumber}
                    </Text>
                  )}
                  {invoice.issuerDetails?.panNumber && (
                    <Text style={styles.taxNumberText}>
                      PAN: {invoice.issuerDetails.panNumber}
                    </Text>
                  )}
                </View>
              )}
              
              {/* Address */}
              {invoice.issuerDetails?.address && (
                <Text style={styles.partyAddress} numberOfLines={3}>
                  {invoice.issuerDetails.address}
                </Text>
              )}
              
              {/* Bank Details */}
              {(invoice.issuerDetails?.bankName || 
                invoice.issuerDetails?.bankAccountName || 
                invoice.issuerDetails?.bankAccountNumber || 
                invoice.issuerDetails?.ifscCode ||
                invoice.issuerDetails?.upiId) && (
                <View style={styles.bankDetails}>
                  <Text style={styles.bankDetailsLabel}>Bank details</Text>
                  {invoice.issuerDetails?.bankName && (
                    <Text style={styles.bankDetailText}>{invoice.issuerDetails.bankName}</Text>
                  )}
                  {invoice.issuerDetails?.bankAccountName && (
                    <Text style={styles.bankDetailText}>{invoice.issuerDetails.bankAccountName}</Text>
                  )}
                  {invoice.issuerDetails?.bankAccountNumber && (
                    <Text style={styles.bankDetailText}>
                      A/c {invoice.issuerDetails.bankAccountNumber}
                    </Text>
                  )}
                  {invoice.issuerDetails?.ifscCode && (
                    <Text style={styles.bankDetailText}>
                      IFSC {invoice.issuerDetails.ifscCode}
                    </Text>
                  )}
                  {invoice.issuerDetails?.upiId && (
                    <Text style={styles.bankDetailText}>
                      UPI {invoice.issuerDetails.upiId}
                    </Text>
                  )}
                </View>
              )}
            </View>
            
            <Ionicons name="arrow-forward" size={20} color={Colors.textTertiary} />
            
            {/* To Section */}
            <View style={styles.partyCol}>
              <Text style={styles.partyLabel}>Bill To</Text>
              <Text style={styles.partyName}>{getDisplayName(invoice.recipient)}</Text>
              {invoice.recipient?.email && (
                <Text style={styles.partyEmail}>{invoice.recipient.email}</Text>
              )}
              
              {/* GST and PAN numbers */}
              {invoice.recipientDetails?.gstNumber && (
                <Text style={styles.taxNumberText}>
                  GST: {invoice.recipientDetails.gstNumber}
                </Text>
              )}
              {invoice.recipientDetails?.panNumber && (
                <Text style={styles.taxNumberText}>
                  PAN: {invoice.recipientDetails.panNumber}
                </Text>
              )}
              
              {/* Address */}
              {invoice.recipientDetails?.address && (
                <Text style={styles.partyAddress} numberOfLines={3}>
                  {invoice.recipientDetails.address}
                </Text>
              )}
              
              {/* Bank Details */}
              {(invoice.recipientDetails?.bankName || 
                invoice.recipientDetails?.bankAccountName || 
                invoice.recipientDetails?.bankAccountNumber || 
                invoice.recipientDetails?.ifscCode) && (
                <View style={styles.bankDetails}>
                  <Text style={styles.bankDetailsLabel}>Bank details</Text>
                  {invoice.recipientDetails?.bankName && (
                    <Text style={styles.bankDetailText}>{invoice.recipientDetails.bankName}</Text>
                  )}
                  {invoice.recipientDetails?.bankAccountName && (
                    <Text style={styles.bankDetailText}>{invoice.recipientDetails.bankAccountName}</Text>
                  )}
                  {invoice.recipientDetails?.bankAccountNumber && (
                    <Text style={styles.bankDetailText}>
                      A/c {invoice.recipientDetails.bankAccountNumber}
                    </Text>
                  )}
                  {invoice.recipientDetails?.ifscCode && (
                    <Text style={styles.bankDetailText}>
                      IFSC {invoice.recipientDetails.ifscCode}
                    </Text>
                  )}
                </View>
              )}
            </View>
          </View>
        </Card>

        {/* Project */}
        {invoice.project && (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => {
              const projectId = invoice.project?.id ?? invoice.projectId;
              if (!projectId) return;

              if (user?.role === 'company') {
                navigation.navigate('Projects', {
                  screen: 'ProjectDetail',
                  params: { projectId, project: invoice.project },
                });
              } else {
                // Non-company users can access project detail via their Home stack.
                navigation.navigate('Home', {
                  screen: 'ProjectDetail',
                  params: { projectId, project: invoice.project },
                });
              }
            }}
          >
            <Card style={styles.projectCard}>
              <View style={styles.projectHeader}>
                <Ionicons name="folder-outline" size={18} color={Colors.primary} />
                <Text style={styles.projectLabel}>Project Details</Text>
              </View>
              <Text style={styles.projectTitle}>{invoice.project.title}</Text>
              
              {/* Shoot Dates */}
              {invoice.project.shootDates && invoice.project.shootDates.length > 0 && (
                <View style={styles.projectDetailRow}>
                  <Ionicons name="calendar-outline" size={14} color={Colors.textTertiary} style={styles.projectDetailIcon} />
                  <Text style={styles.projectDetailLabel}>Shoot Dates:</Text>
                  <Text style={styles.projectDetailValue}>
                    {invoice.project.shootDates.map((d) => 
                      new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
                    ).join(', ')}
                  </Text>
                </View>
              )}
              
              {/* Shoot Locations */}
              {invoice.project.shootLocations && invoice.project.shootLocations.length > 0 && (
                <View style={styles.projectDetailRow}>
                  <Ionicons name="location-outline" size={14} color={Colors.textTertiary} style={styles.projectDetailIcon} />
                  <Text style={styles.projectDetailLabel}>Location:</Text>
                  <Text style={styles.projectDetailValue}>
                    {invoice.project.shootLocations.join(', ')}
                  </Text>
                </View>
              )}
              
              <View style={styles.projectTapHint}>
                <Ionicons name="arrow-forward" size={14} color={Colors.textTertiary} />
                <Text style={styles.projectTapHintText}>Tap to view project</Text>
              </View>
            </Card>
          </TouchableOpacity>
        )}

        {/* Attachments */}
        <Card style={styles.section}>
          <Text style={styles.sectionLabel}>Attachments</Text>

          {(invoice.attachments ?? []).length === 0 ? (
            <Text style={styles.emptyText}>No attachments</Text>
          ) : (
            <View>
              {(invoice.attachments ?? []).map((a) => (
                <TouchableOpacity
                  key={a.id}
                  style={styles.attachmentRow}
                  onPress={() => {
                    if (a.downloadUrl) {
                      Linking.openURL(a.downloadUrl).catch(() => {});
                    } else {
                      Alert.alert('Unavailable', 'Attachment download url not available.');
                    }
                  }}
                  activeOpacity={0.7}
                >
                  <Ionicons name="document-text-outline" size={18} color={Colors.textTertiary} />
                  <Text style={styles.attachmentName} numberOfLines={1}>
                    {a.fileName}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {(
            user?.role === 'individual' ||
            user?.role === 'vendor'
          ) && isIssuer && (invoice.status === 'draft' || invoice.status === 'sent') && (
            <View style={styles.attachmentButtonWrap}>
              <Button
                title={attachmentLoading ? 'Uploading...' : 'Add Attachment'}
                onPress={handleAddAttachment}
                icon="add-circle-outline"
                loading={attachmentLoading}
                fullWidth
                variant="outline"
              />
            </View>
          )}
        </Card>

        {/* Particulars */}
        <Card style={styles.section}>
          <Text style={styles.sectionLabel}>Particulars</Text>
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

        <Card style={styles.section}>
          <View style={styles.payableSignatureRow}>
            <View style={styles.signatureCol}>
              <Text style={styles.sectionLabel}>Signature</Text>
              <View style={styles.signatureLine} />
              <Text style={styles.signatureHint}>Authorised Signatory</Text>
            </View>
            <View style={styles.payableCol}>
              <Text style={styles.sectionLabel}>Bill Payable To</Text>
              {!!invoice.issuerDetails?.bankAccountName && (
                <Text style={styles.payableText}>{invoice.issuerDetails.bankAccountName}</Text>
              )}
              {!!invoice.issuerDetails?.bankName && (
                <Text style={styles.payableSubText}>{invoice.issuerDetails.bankName}</Text>
              )}
              {!!invoice.issuerDetails?.bankAccountNumber && (
                <Text style={styles.payableSubText}>A/c {invoice.issuerDetails.bankAccountNumber}</Text>
              )}
              {!!invoice.issuerDetails?.ifscCode && (
                <Text style={styles.payableSubText}>IFSC {invoice.issuerDetails.ifscCode}</Text>
              )}
              {!!invoice.issuerDetails?.upiId && (
                <Text style={styles.payableSubText}>UPI {invoice.issuerDetails.upiId}</Text>
              )}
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
          {canMarkPaid && (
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
    paddingBottom: TAB_BAR_HEIGHT + 40,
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
  taxNumbers: {
    marginTop: Spacing.xs,
  },
  taxNumberText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  partyAddress: {
    ...Typography.caption,
    color: Colors.text,
    marginTop: Spacing.xs,
    lineHeight: 18,
  },
  bankDetails: {
    marginTop: Spacing.sm,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
  bankDetailsLabel: {
    ...Typography.captionBold,
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  bankDetailText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  projectCard: {
    marginBottom: Spacing.md,
    backgroundColor: Colors.primaryLight,
    borderWidth: 1,
    borderColor: Colors.primary + '20',
  },
  projectHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  projectLabel: {
    ...Typography.captionBold,
    color: Colors.primary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    fontSize: 11,
  },
  projectTitle: {
    ...Typography.bodyBold,
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  projectDetailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: Spacing.xs,
    gap: Spacing.xs,
  },
  projectDetailIcon: {
    marginTop: 2,
  },
  projectDetailLabel: {
    ...Typography.caption,
    color: Colors.textTertiary,
    fontWeight: '600',
    width: 80,
  },
  projectDetailValue: {
    ...Typography.caption,
    color: Colors.text,
    flex: 1,
    fontWeight: '500',
  },
  projectTapHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.sm,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.primary + '20',
  },
  projectTapHintText: {
    ...Typography.small,
    color: Colors.primary,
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
  emptyText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
  },
  attachmentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  attachmentName: {
    flex: 1,
    marginLeft: Spacing.sm,
    ...Typography.body,
    color: Colors.text,
  },
  attachmentButtonWrap: {
    marginTop: Spacing.md,
  },
  payableSignatureRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  signatureCol: {
    flex: 1,
  },
  signatureLine: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    marginTop: Spacing.lg,
    marginBottom: Spacing.sm,
  },
  signatureHint: {
    ...Typography.small,
    color: Colors.textTertiary,
  },
  payableCol: {
    flex: 1,
    borderLeftWidth: 1,
    borderLeftColor: Colors.borderLight,
    paddingLeft: Spacing.md,
  },
  payableText: {
    ...Typography.bodyBold,
    color: Colors.text,
    marginBottom: 2,
  },
  payableSubText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
});
