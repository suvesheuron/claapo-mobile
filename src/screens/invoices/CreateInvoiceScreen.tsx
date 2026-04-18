import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  StyleSheet,
  Platform,
  Modal,
  Pressable,
  ActionSheetIOS,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, Shadows } from '../../theme';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import {
  createInvoice,
  getInvoiceAttachmentUploadUrl,
  addInvoiceAttachment,
} from '../../api/endpoints/invoices';
import { getIncomingBookings } from '../../api/endpoints/bookings';
import { getProjectDetail } from '../../api/endpoints/projects';
import { formatPaise } from '../../utils/currency';
import type { Project } from '../../types/models';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useAuthStore } from '../../stores/authStore';
import { useFocusEffect } from '@react-navigation/native';
import { getMyProfile } from '../../api/endpoints/profile';
import { TAB_BAR_HEIGHT } from '../../navigation/tabConfig';

interface LineItem {
  key: string;
  description: string;
  quantity: string;
  unitPrice: string;
}

interface PendingAttachment {
  key: string;
  uri: string;
  name: string;
  mimeType: string;
  size: number;
}

function generateKey(): string {
  return Math.random().toString(36).substring(2, 10);
}

function parseYMD(ymd: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
  return dt;
}

export default function CreateInvoiceScreen({ navigation, route }: any) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [showProjectPicker, setShowProjectPicker] = useState(false);
  const [lineItems, setLineItems] = useState<LineItem[]>([
    { key: generateKey(), description: '', quantity: '1', unitPrice: '' },
  ]);
  const [dueDate, setDueDate] = useState('');
  const [duePickerVisible, setDuePickerVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
  const [hasValidGst, setHasValidGst] = useState(false);
  const user = useAuthStore((s) => s.user);

  // Get params from calendar date click (optional)
  const initialProjectId = route?.params?.projectId;
  const initialRecipientUserId = route?.params?.recipientUserId;
  const initialBooking = route?.params?.booking;

  useEffect(() => {
    (async () => {
      try {
        // Individual/Vendor can not access GET /projects (company-only).
        // Instead, build selectable projects from bookings where they are accepted/locked.
        const bookings = await getIncomingBookings();
        const acceptedOrLocked = (bookings ?? []).filter(
          (b) => b.status === 'accepted' || b.status === 'locked',
        );

        const seen = new Set<string>();
        const uniqueProjects: Project[] = [];
        for (const b of acceptedOrLocked) {
          const p = b.project;
          if (!p?.id || seen.has(p.id)) continue;
          seen.add(p.id);
          uniqueProjects.push(p as Project);
        }
        setProjects(uniqueProjects);
        
        // Pre-select project if provided from calendar
        if (initialProjectId) {
          setSelectedProjectId(initialProjectId);
          
          // Pre-fill line item if booking info is available
          if (initialBooking) {
            const rolePart = initialBooking.roleName?.trim();
            const titlePart = initialBooking.projectTitle?.trim();
            const description = [titlePart, rolePart].filter(Boolean).join(' — ') || 'Services rendered';
            if (initialBooking.rateOffered != null) {
              setLineItems([{
                key: generateKey(),
                description,
                quantity: '1',
                unitPrice: String(initialBooking.rateOffered / 100),
              }]);
            } else {
              setLineItems([{
                key: generateKey(),
                description,
                quantity: '1',
                unitPrice: '',
              }]);
            }
          }
        }
      } catch {
        // silently fail
      } finally {
        setProjectsLoading(false);
      }
    })();
  }, [initialProjectId, initialBooking]);

  useEffect(() => {
    (async () => {
      try {
        const profile: any = await getMyProfile();
        const gst =
          profile?.individualProfile?.gstNumber
          ?? profile?.vendorProfile?.gstNumber
          ?? null;
        if (typeof gst === 'string') {
          const valid = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gst.trim().toUpperCase());
          setHasValidGst(valid);
          return;
        }
      } catch {
        // keep false
      }
      setHasValidGst(false);
    })();
  }, []);

  const selectedProject = projects.find((p) => p.id === selectedProjectId);

  const removeAttachment = (key: string) => {
    setAttachments((prev) => prev.filter((a) => a.key !== key));
  };

  const addPickedAttachment = (att: Omit<PendingAttachment, 'key'>) => {
    setAttachments((prev) => [
      ...prev,
      { key: generateKey(), ...att },
    ]);
  };

  const pickFromLibrary = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission needed', 'Please allow access to photo library.');
      return;
    }
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: false,
      quality: 0.85,
    });
    if (picked.canceled) return;
    const asset = picked.assets?.[0];
    if (!asset?.uri) return;
    addPickedAttachment({
      uri: asset.uri,
      name: asset.fileName ?? `image-${Date.now()}.jpg`,
      mimeType: asset.mimeType ?? 'image/jpeg',
      size: asset.fileSize ?? 0,
    });
  };

  const pickFromCamera = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission needed', 'Please allow camera access.');
      return;
    }
    const picked = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.85,
    });
    if (picked.canceled) return;
    const asset = picked.assets?.[0];
    if (!asset?.uri) return;
    addPickedAttachment({
      uri: asset.uri,
      name: asset.fileName ?? `camera-${Date.now()}.jpg`,
      mimeType: asset.mimeType ?? 'image/jpeg',
      size: asset.fileSize ?? 0,
    });
  };

  const pickDocumentFile = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      multiple: false,
      copyToCacheDirectory: true,
      type: '*/*',
    });
    if (result.canceled) return;
    const file = result.assets?.[0];
    if (!file?.uri) return;
    addPickedAttachment({
      uri: file.uri,
      name: file.name ?? `file-${Date.now()}`,
      mimeType: file.mimeType ?? 'application/octet-stream',
      size: file.size ?? 0,
    });
  };

  const openAttachmentOptions = () => {
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: ['Camera', 'Photo Library', 'File', 'Cancel'],
          cancelButtonIndex: 3,
        },
        (index) => {
          if (index === 0) void pickFromCamera();
          if (index === 1) void pickFromLibrary();
          if (index === 2) void pickDocumentFile();
        },
      );
      return;
    }
    Alert.alert('Attach File', 'Choose source', [
      { text: 'Camera', onPress: () => void pickFromCamera() },
      { text: 'Photo Library', onPress: () => void pickFromLibrary() },
      { text: 'File', onPress: () => void pickDocumentFile() },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const updateLineItem = (key: string, field: keyof LineItem, value: string) => {
    setLineItems((prev) =>
      prev.map((item) =>
        item.key === key ? { ...item, [field]: value } : item,
      ),
    );
  };

  const addLineItem = () => {
    setLineItems((prev) => [
      ...prev,
      { key: generateKey(), description: '', quantity: '1', unitPrice: '' },
    ]);
  };

  const removeLineItem = (key: string) => {
    if (lineItems.length <= 1) return;
    setLineItems((prev) => prev.filter((item) => item.key !== key));
  };

  const getItemAmount = (item: LineItem): number => {
    const qty = parseFloat(item.quantity) || 0;
    const price = parseFloat(item.unitPrice) || 0;
    return Math.round(qty * price * 100); // paise
  };

  const subtotal = lineItems.reduce((sum, item) => sum + getItemAmount(item), 0);
  const gst = hasValidGst ? Math.round(subtotal * 0.18) : 0;
  const total = subtotal + gst;

  const handleCreate = async () => {
    if (!selectedProjectId) {
      Alert.alert('Error', 'Please select a project');
      return;
    }

    let recipientUserId = initialRecipientUserId ?? selectedProject?.companyUserId;
    // Fallback: incoming booking project might not contain companyUserId, so fetch full project.
    if (!recipientUserId) {
      try {
        const freshProject = await getProjectDetail(selectedProjectId);
        recipientUserId = freshProject?.companyUserId;
      } catch {
        // handled below
      }
    }

    if (!recipientUserId) {
      Alert.alert('Error', 'Project recipient is missing. Please reselect the project.');
      return;
    }

    const validItems = lineItems.filter(
      (item) =>
        item.description.trim() &&
        parseFloat(item.quantity) > 0 &&
        parseFloat(item.unitPrice) > 0,
    );

    if (validItems.length === 0) {
      Alert.alert('Error', 'Please add at least one valid line item');
      return;
    }

    if (dueDate) {
      const due = parseYMD(dueDate);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (!due || isNaN(due.getTime())) {
        Alert.alert('Error', 'Please enter a valid due date (YYYY-MM-DD)');
        return;
      }
      if (due < today) {
        Alert.alert('Error', 'Due date must be today or later');
        return;
      }
    }

    setLoading(true);
    try {
      const created = await createInvoice({
        projectId: selectedProjectId,
        recipientUserId,
        lineItems: validItems.map((item) => ({
          description: item.description.trim(),
          quantity: parseFloat(item.quantity),
          unitPrice: Math.round(parseFloat(item.unitPrice) * 100), // paise
        })),
        dueDate: dueDate || undefined,
      });
      if (created?.id && attachments.length > 0) {
        for (const att of attachments) {
          try {
            const upload = await getInvoiceAttachmentUploadUrl(created.id, att.mimeType);
            const fileResp = await fetch(att.uri);
            const blob = await fileResp.blob();
            await fetch(upload.uploadUrl, {
              method: 'PUT',
              headers: { 'Content-Type': att.mimeType || 'application/octet-stream' },
              body: blob,
            });
            await addInvoiceAttachment(created.id, {
              fileKey: upload.key,
              fileName: att.name,
              mimeType: att.mimeType || 'application/octet-stream',
              size: att.size || blob.size || 0,
            });
          } catch {
            // keep invoice creation successful even if one attachment fails
          }
        }
      }
      Alert.alert('Success', 'Invoice created successfully', [
        {
          text: 'OK',
          onPress: () => {
            if (created?.id) navigation.replace('InvoiceDetail', { invoiceId: created.id });
            else navigation.goBack();
          },
        },
      ]);
    } catch (err: any) {
      Alert.alert('Error', err?.message ?? 'Failed to create invoice');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} activeOpacity={0.7}>
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <View style={styles.headerIcon}>
            <Ionicons name="document-text" size={20} color={Colors.primary} />
          </View>
          <View>
            <Text style={styles.headerTitle}>Create Invoice</Text>
            <Text style={styles.headerSubtitle}>For a project you were booked on</Text>
          </View>
        </View>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Project Picker */}
        <Card style={styles.section}>
          <Text style={styles.sectionLabel}>Project</Text>
          <TouchableOpacity
            style={styles.pickerButton}
            onPress={() => setShowProjectPicker(!showProjectPicker)}
          >
            <Text
              style={[
                styles.pickerText,
                !selectedProject && styles.pickerPlaceholder,
              ]}
            >
              {selectedProject?.title ?? 'Select a project'}
            </Text>
            <Ionicons
              name={showProjectPicker ? 'chevron-up' : 'chevron-down'}
              size={20}
              color={Colors.textTertiary}
            />
          </TouchableOpacity>
          {showProjectPicker && (
            <Modal
              transparent
              visible={showProjectPicker}
              animationType="fade"
              onRequestClose={() => setShowProjectPicker(false)}
            >
              <Pressable
                style={styles.pickerModalBackdrop}
                onPress={() => setShowProjectPicker(false)}
              >
                <Pressable style={styles.pickerModalCard}>
                  <ScrollView
                    nestedScrollEnabled
                    showsVerticalScrollIndicator
                    style={styles.pickerModalScroll}
                    keyboardShouldPersistTaps="handled"
                  >
                    {projectsLoading ? (
                      <Text style={styles.pickerOption}>Loading...</Text>
                    ) : projects.length === 0 ? (
                      <Text style={styles.pickerOption}>No projects available</Text>
                    ) : (
                      projects.map((p) => (
                        <TouchableOpacity
                          key={p.id}
                          style={[
                            styles.pickerOptionBtn,
                            p.id === selectedProjectId && styles.pickerOptionSelected,
                          ]}
                          onPress={() => {
                            setSelectedProjectId(p.id);
                            setShowProjectPicker(false);
                          }}
                        >
                          <Text
                            style={[
                              styles.pickerOption,
                              p.id === selectedProjectId && styles.pickerOptionTextActive,
                            ]}
                          >
                            {p.title}
                          </Text>
                        </TouchableOpacity>
                      ))
                    )}
                  </ScrollView>
                </Pressable>
              </Pressable>
            </Modal>
          )}
        </Card>

        {/* Particulars */}
        <Card style={styles.section}>
          <View style={styles.lineItemsHeader}>
            <Text style={styles.sectionLabel}>Particulars</Text>
            <TouchableOpacity style={styles.addItemBtn} onPress={addLineItem}>
              <Ionicons name="add-circle-outline" size={18} color={Colors.primary} />
              <Text style={styles.addItemText}>Add Item</Text>
            </TouchableOpacity>
          </View>
          
          {lineItems.map((item, idx) => (
            <View key={item.key} style={styles.lineItem}>
              <View style={styles.lineItemHeader}>
                <Text style={styles.lineItemIndex}>Item {idx + 1}</Text>
                {lineItems.length > 1 && (
                  <TouchableOpacity onPress={() => removeLineItem(item.key)}>
                    <Ionicons name="trash-outline" size={18} color={Colors.error} />
                  </TouchableOpacity>
                )}
              </View>
              <Input
                label="Description"
                value={item.description}
                onChangeText={(val) => updateLineItem(item.key, 'description', val)}
                placeholder="Service description (e.g. Direction services)"
              />
              <View style={styles.lineItemRow}>
                <View style={styles.lineItemHalf}>
                  <Input
                    label="Qty"
                    value={item.quantity}
                    onChangeText={(val) => updateLineItem(item.key, 'quantity', val)}
                    keyboardType="numeric"
                    placeholder="1"
                  />
                </View>
                <View style={styles.lineItemGap} />
                <View style={styles.lineItemHalf}>
                  <Input
                    label="₹ Rate"
                    value={item.unitPrice}
                    onChangeText={(val) => updateLineItem(item.key, 'unitPrice', val)}
                    keyboardType="numeric"
                    placeholder="0"
                  />
                </View>
              </View>
              <View style={styles.lineItemAmount}>
                <Text style={styles.lineItemAmountLabel}>Amount:</Text>
                <Text style={styles.lineItemAmountValue}>
                  {formatPaise(getItemAmount(item))}
                </Text>
              </View>
            </View>
          ))}
        </Card>

        {/* Totals */}
        <Card style={styles.section}>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Subtotal</Text>
            <Text style={styles.totalValue}>{formatPaise(subtotal)}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>{hasValidGst ? 'GST (18%)' : 'GST (Not Applied)'}</Text>
            <Text style={styles.totalValue}>{formatPaise(gst)}</Text>
          </View>
          <View style={[styles.totalRow, styles.grandTotalRow]}>
            <Text style={styles.grandTotalLabel}>Total</Text>
            <Text style={styles.grandTotalValue}>{formatPaise(total)}</Text>
          </View>
        </Card>

        {/* GST Note */}
        <View style={styles.gstNote}>
          <Ionicons name="information-circle-outline" size={18} color={Colors.textTertiary} style={styles.gstNoteIcon} />
          <Text style={styles.gstNoteText}>
            {hasValidGst
              ? 'GST @ 18% is auto-calculated and added to your invoice total.'
              : 'GST is not applied because no valid GST number is present on your profile.'}
            The invoice will be created as a <Text style={styles.gstNoteBold}>Draft</Text> — you can review and send it from the invoice detail page.
          </Text>
        </View>

        {/* Due Date */}
        <Card style={styles.section}>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => setDuePickerVisible(true)}
            style={styles.pickerButton}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionLabel}>Due Date</Text>
              <Text style={dueDate ? styles.dateValueText : styles.pickerPlaceholder}>
                {dueDate
                  ? new Date(`${dueDate}T00:00:00`).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })
                  : 'Select due date'}
              </Text>
            </View>
            <Ionicons name="calendar-outline" size={20} color={Colors.textTertiary} />
          </TouchableOpacity>

          {duePickerVisible && (
            <DateTimePicker
              value={parseYMD(dueDate) ?? new Date()}
              mode="date"
              display={Platform.OS === 'ios' ? 'inline' : 'default'}
              onChange={(event, selected) => {
                setDuePickerVisible(false);
                if (selected) setDueDate(`${selected.getFullYear()}-${String(selected.getMonth() + 1).padStart(2, '0')}-${String(selected.getDate()).padStart(2, '0')}`);
              }}
            />
          )}
        </Card>

        {/* Attach Files */}
        <Card style={styles.section}>
          <View style={styles.lineItemsHeader}>
            <Text style={styles.sectionLabel}>Attach File</Text>
            <TouchableOpacity style={styles.addItemBtn} onPress={openAttachmentOptions}>
              <Ionicons name="attach-outline" size={18} color={Colors.primary} />
              <Text style={styles.addItemText}>Camera/Image/File</Text>
            </TouchableOpacity>
          </View>
          {attachments.length === 0 ? (
            <Text style={styles.emptyAttachmentText}>No files attached</Text>
          ) : (
            <View style={styles.attachmentList}>
              {attachments.map((att) => (
                <View key={att.key} style={styles.attachmentRow}>
                  <Ionicons name="document-text-outline" size={16} color={Colors.textTertiary} />
                  <Text style={styles.attachmentName} numberOfLines={1}>{att.name}</Text>
                  <TouchableOpacity onPress={() => removeAttachment(att.key)}>
                    <Ionicons name="close-circle" size={18} color={Colors.error} />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}
        </Card>

        {/* Submit */}
        <Button
          title="Create Invoice"
          onPress={handleCreate}
          icon="receipt-outline"
          fullWidth
          loading={loading}
          size="lg"
        />
      </ScrollView>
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
    paddingVertical: Spacing.lg,
  },
  headerCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    flex: 1,
  },
  headerIcon: {
    width: 40,
    height: 40,
    borderRadius: Spacing.borderRadius,
    backgroundColor: Colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    ...Typography.h3,
    color: Colors.text,
  },
  headerSubtitle: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  content: {
    padding: Spacing.screenPadding,
    paddingBottom: TAB_BAR_HEIGHT + 40,
  },
  section: {
    marginBottom: Spacing.lg,
  },
  sectionLabel: {
    ...Typography.captionBold,
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: Spacing.md,
  },
  lineItemsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  addItemBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  addItemText: {
    ...Typography.captionBold,
    color: Colors.primary,
    marginLeft: Spacing.xs,
  },
  pickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadius,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.surface,
    minHeight: 48,
  },
  pickerText: {
    ...Typography.body,
    color: Colors.text,
    flex: 1,
  },
  pickerPlaceholder: {
    color: Colors.textTertiary,
  },
  dateValueText: {
    ...Typography.body,
    color: Colors.text,
    marginTop: 2,
  },
  pickerDropdown: {
    marginTop: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadius,
    backgroundColor: Colors.surface,
    maxHeight: 200,
  },
  pickerModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'flex-end',
    paddingHorizontal: Spacing.screenPadding,
  },
  pickerModalCard: {
    backgroundColor: Colors.surface,
    borderRadius: Spacing.borderRadius,
    padding: Spacing.md,
    maxHeight: 420,
    width: '100%',
    alignSelf: 'stretch',
    overflow: 'hidden',
  },
  pickerModalScroll: {
    maxHeight: 360,
  },
  pickerOptionBtn: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  pickerOptionSelected: {
    backgroundColor: Colors.primaryLight,
  },
  pickerOption: {
    ...Typography.body,
    color: Colors.text,
  },
  pickerOptionTextActive: {
    color: Colors.primary,
    fontWeight: '600',
  },
  lineItem: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
    paddingBottom: Spacing.md,
    marginBottom: Spacing.md,
  },
  lineItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  lineItemIndex: {
    ...Typography.captionBold,
    color: Colors.primary,
  },
  lineItemRow: {
    flexDirection: 'row',
  },
  lineItemHalf: {
    flex: 1,
  },
  lineItemGap: {
    width: Spacing.md,
  },
  lineItemAmount: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  lineItemAmountLabel: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginRight: Spacing.sm,
  },
  lineItemAmountValue: {
    ...Typography.bodyBold,
    color: Colors.text,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  totalLabel: {
    ...Typography.body,
    color: Colors.textSecondary,
  },
  totalValue: {
    ...Typography.bodyBold,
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
  gstNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.screenPadding,
    marginBottom: Spacing.lg,
    padding: Spacing.md,
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Spacing.borderRadius,
  },
  gstNoteIcon: {
    marginTop: 2,
  },
  gstNoteText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    flex: 1,
    lineHeight: 20,
  },
  gstNoteBold: {
    fontWeight: '600',
    color: Colors.text,
  },
  emptyAttachmentText: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  attachmentList: {
    gap: Spacing.sm,
  },
  attachmentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    borderRadius: Spacing.borderRadius,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  attachmentName: {
    ...Typography.caption,
    color: Colors.text,
    flex: 1,
  },
});
