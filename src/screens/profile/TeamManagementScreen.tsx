import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Avatar from '../../components/ui/Avatar';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';
import { Colors, Typography, Spacing } from '../../theme';
import { useToast } from '../../contexts/ToastContext';
import type { Project } from '../../types/models';
import {
  assignSubUserProject,
  createSubUser,
  deleteSubUser,
  listSubUsers,
  transferSubUser,
  type SubUser,
} from '../../api/endpoints/profile';
import { getProjectsLimited } from '../../api/endpoints/projects';

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function normalizePhone(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  // Keep a leading "+" if present; strip everything else to digits.
  const hasPlus = trimmed.startsWith('+');
  const digitsOnly = trimmed.replace(/[^0-9]/g, '');
  return hasPlus ? `+${digitsOnly}` : digitsOnly;
}

function isValidPhone(input: string): boolean {
  const phone = normalizePhone(input);
  // Matches backend: /^\+?[0-9]{10,15}$/
  return /^\+?[0-9]{10,15}$/.test(phone);
}

function isValidUuid(uuid: string): boolean {
  const v = uuid.trim();
  return /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$/.test(
    v,
  );
}

export default function TeamManagementScreen() {
  const toast = useToast();

  const [subUsers, setSubUsers] = useState<SubUser[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);

  const [loadingSubUsers, setLoadingSubUsers] = useState(true);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [projectsError, setProjectsError] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);

  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);

  const [assigningUser, setAssigningUser] = useState<SubUser | null>(null);
  const [assignProjectId, setAssignProjectId] = useState('');
  const [assignPickerOpen, setAssignPickerOpen] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [assignError, setAssignError] = useState<string | null>(null);
  const [showAssign, setShowAssign] = useState(false);

  const [transferringUser, setTransferringUser] = useState<SubUser | null>(null);
  const [targetMainUserId, setTargetMainUserId] = useState('');
  const [transfering, setTransfering] = useState(false);
  const [transferError, setTransferError] = useState<string | null>(null);
  const [showTransfer, setShowTransfer] = useState(false);

  const [viewingUser, setViewingUser] = useState<SubUser | null>(null);
  const [showViewModal, setShowViewModal] = useState(false);

  const isMainOnlyRestriction = useMemo(() => {
    return (usersError?.toLowerCase().includes('main') ?? false) as boolean;
  }, [usersError]);

  const canManageTeam = !isMainOnlyRestriction && !usersError;

  const projectTitleById = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of projects) map.set(p.id, p.title);
    return map;
  }, [projects]);

  const resetCreate = useCallback(() => {
    setEmail('');
    setPhone('');
    setPassword('');
    setCreateError(null);
  }, []);

  const resetAssign = useCallback(() => {
    setAssigningUser(null);
    setAssignProjectId('');
    setAssignPickerOpen(false);
    setAssignError(null);
  }, []);

  const resetTransfer = useCallback(() => {
    setTransferringUser(null);
    setTargetMainUserId('');
    setTransferError(null);
  }, []);

  const resetView = useCallback(() => {
    setViewingUser(null);
    setShowViewModal(false);
  }, []);

  const viewSubUser = useCallback((u: SubUser) => {
    setViewingUser(u);
    setShowViewModal(true);
  }, []);

  const fetchAll = useCallback(async () => {
    setUsersError(null);
    setProjectsError(null);

    setLoadingSubUsers(true);
    setLoadingProjects(true);

    try {
      const [usersRes, projectsRes] = await Promise.allSettled([
        listSubUsers(),
        getProjectsLimited(100),
      ]);

      if (usersRes.status === 'fulfilled') setSubUsers(usersRes.value);
      else setUsersError((usersRes.reason as any)?.message ?? 'Failed to load sub-users.');

      if (projectsRes.status === 'fulfilled') setProjects(projectsRes.value);
      else setProjectsError((projectsRes.reason as any)?.message ?? 'Failed to load projects.');
    } finally {
      setLoadingSubUsers(false);
      setLoadingProjects(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const openCreate = useCallback(() => {
    if (!canManageTeam) {
      Alert.alert('Main account required', 'Only the main account can create and manage team members.');
      return;
    }
    setCreateError(null);
    resetCreate();
    setShowCreate(true);
  }, [canManageTeam, resetCreate]);

  const openAssign = useCallback(
    (u: SubUser) => {
      if (!canManageTeam) {
        Alert.alert('Main account required', 'Only the main account can assign projects to sub-users.');
        return;
      }
      setAssignError(null);
      setAssigningUser(u);
      setAssignProjectId('');
      setAssignPickerOpen(false);
      setShowAssign(true);
    },
    [canManageTeam],
  );

  const openTransfer = useCallback(
    (u: SubUser) => {
      if (!canManageTeam) {
        Alert.alert('Main account required', 'Only the main account can transfer sub-users.');
        return;
      }
      setTransferError(null);
      setTransferringUser(u);
      setTargetMainUserId('');
      setShowTransfer(true);
    },
    [canManageTeam],
  );

  const onRemove = useCallback(
    async (u: SubUser) => {
      if (!canManageTeam) {
        Alert.alert('Main account required', 'Only the main account can remove sub-users.');
        return;
      }
      Alert.alert(
        'Remove sub-user?',
        `${u.email} will no longer be able to log in or access assigned projects.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Remove',
            style: 'destructive',
            onPress: async () => {
              try {
                await deleteSubUser(u.id);
                toast.show({ type: 'success', text1: 'Sub-user removed.' });
                await fetchAll();
              } catch (err: any) {
                toast.show({
                  type: 'error',
                  text1: 'Failed to remove sub-user',
                  text2: err?.payload?.message ?? err?.message,
                });
              }
            },
          },
        ],
      );
    },
    [canManageTeam, fetchAll, toast],
  );

  const handleCreate = useCallback(async () => {
    const normPhone = normalizePhone(phone);
    if (!isValidEmail(email)) {
      setCreateError('Enter a valid email address.');
      return;
    }
    if (!isValidPhone(normPhone)) {
      setCreateError('Enter a valid phone number (10-15 digits).');
      return;
    }
    if (!password || password.length < 8) {
      setCreateError('Password must be at least 8 characters.');
      return;
    }
    setCreating(true);
    setCreateError(null);
    try {
      await createSubUser({
        email: email.trim(),
        phone: normPhone,
        password,
      });
      toast.show({ type: 'success', text1: 'Sub-user created.' });
      setShowCreate(false);
      resetCreate();
      await fetchAll();
    } catch (err: any) {
      const msg = err?.payload?.message ?? err?.message ?? 'Failed to create sub-user.';
      setCreateError(msg);
      toast.show({ type: 'error', text1: 'Create failed', text2: msg });
    } finally {
      setCreating(false);
    }
  }, [email, fetchAll, password, phone, resetCreate, toast]);

  const selectedAssignProjectTitle = assignProjectId
    ? projectTitleById.get(assignProjectId) ?? ''
    : '';

  const handleAssign = useCallback(async () => {
    if (!assigningUser || !assignProjectId) {
      setAssignError('Select a project.');
      return;
    }
    setAssigning(true);
    setAssignError(null);
    try {
      await assignSubUserProject(assigningUser.id, assignProjectId);
      toast.show({ type: 'success', text1: 'Project assigned.' });
      setShowAssign(false);
      resetAssign();
      await fetchAll();
    } catch (err: any) {
      const msg = err?.payload?.message ?? err?.message ?? 'Failed to assign project.';
      setAssignError(msg);
      toast.show({ type: 'error', text1: 'Assign failed', text2: msg });
    } finally {
      setAssigning(false);
    }
  }, [assignProjectId, assignSubUserProject, assigningUser, fetchAll, resetAssign, toast]);

  const handleTransfer = useCallback(async () => {
    const v = targetMainUserId.trim();
    if (!transferringUser) return;
    if (!v) {
      setTransferError('Enter the target main account User ID (UUID).');
      return;
    }
    if (!isValidUuid(v)) {
      setTransferError('Enter a valid UUID.');
      return;
    }

    setTransfering(true);
    setTransferError(null);
    try {
      await transferSubUser(transferringUser.id, v);
      toast.show({ type: 'success', text1: 'Sub-user transferred.' });
      setShowTransfer(false);
      resetTransfer();
      await fetchAll();
    } catch (err: any) {
      const msg = err?.payload?.message ?? err?.message ?? 'Failed to transfer sub-user.';
      setTransferError(msg);
      toast.show({ type: 'error', text1: 'Transfer failed', text2: msg });
    } finally {
      setTransfering(false);
    }
  }, [fetchAll, resetTransfer, targetMainUserId, toast, transferringUser]);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={styles.headerIcon}>
            <Ionicons name="people" size={18} color={Colors.primary} />
          </View>
          <View style={styles.headerTextWrap}>
            <Text style={styles.headerTitle}>Team Management</Text>
            <Text style={styles.headerSubtitle}>Create sub-user accounts and assign them to projects</Text>
          </View>
        </View>

        {isMainOnlyRestriction ? (
          <Card style={styles.alertCard} glass={false}>
            <View style={styles.alertRow}>
              <Ionicons name="alert-circle-outline" size={18} color={Colors.warning} />
              <Text style={styles.alertText}>
                You need to log in with the main account to view and manage sub-users.
              </Text>
            </View>
          </Card>
        ) : null}

        {usersError && !isMainOnlyRestriction ? (
          <Card style={styles.alertCard} glass={false}>
            <View style={styles.alertRow}>
              <Ionicons name="alert-circle-outline" size={18} color={Colors.error} />
              <Text style={styles.alertText}>{usersError}</Text>
            </View>
          </Card>
        ) : null}

        <Card style={styles.infoCard} glass={false}>
          <Text style={styles.infoTitle}>How Sub-user IDs work</Text>
          <Text style={styles.infoText}>
            Sub-users can log in with their own email/password and can access only projects you assign.
            They inherit your account role (Company/Vendor).
          </Text>
        </Card>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Sub-Users</Text>
          <Text style={styles.sectionCount}>
            {subUsers.length} member{subUsers.length !== 1 ? 's' : ''}
          </Text>
        </View>

        {(loadingSubUsers && loadingProjects) || (loadingSubUsers && !projects.length) ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={Colors.primary} />
          </View>
        ) : subUsers.length === 0 && canManageTeam ? (
          <EmptyState
            icon="people-outline"
            title="No sub-users yet"
            subtitle="Add team members to collaborate on your projects together"
            actionLabel="Add First Sub-User"
            onAction={openCreate}
          />
        ) : subUsers.length === 0 && !canManageTeam ? (
          <EmptyState
            icon="people-outline"
            title="Sub-users unavailable"
            subtitle="Switch to the main account to manage sub-users."
          />
        ) : (
          <View style={styles.list}>
            {subUsers.map((u) => (
              <Card key={u.id} style={styles.subUserCard} glass={false}>
                <TouchableOpacity
                  style={styles.subUserCardTouchable}
                  onPress={() => viewSubUser(u)}
                  activeOpacity={0.7}
                >
                  <View style={styles.subUserRow}>
                    <Avatar
                      src={undefined}
                      name={u.email}
                      size="md"
                      style={styles.subUserAvatar}
                    />
                    <View style={styles.subUserMain}>
                      <View style={styles.subUserTopRow}>
                        <Text style={styles.subUserEmail} numberOfLines={1}>
                          {u.email}
                        </Text>
                        <View style={styles.badgeWrap}>
                          <Badge
                            text={u.isActive ? 'Active' : 'Inactive'}
                            variant={u.isActive ? 'success' : 'neutral'}
                            size="sm"
                          />
                        </View>
                      </View>
                      <Text style={styles.subUserPhone} numberOfLines={1}>
                        {u.phone}
                      </Text>
                      {u.assignedProjects && u.assignedProjects.length > 0 && (
                        <Text style={styles.subUserProjects} numberOfLines={1}>
                          {u.assignedProjects.length} project(s) assigned
                        </Text>
                      )}
                    </View>
                    <Ionicons name="chevron-forward" size={20} color={Colors.textTertiary} />
                  </View>
                </TouchableOpacity>

                <View style={styles.subUserActionsDivider} />

                <View style={styles.subUserActions}>
                  <TouchableOpacity
                    style={[styles.actionBtn, styles.actionBtnOutline]}
                    onPress={() => openAssign(u)}
                    disabled={!canManageTeam}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="add" size={16} color={Colors.primary} />
                    <Text style={[styles.actionBtnText, { color: Colors.primary }]}>
                      Assign
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actionBtn, styles.actionBtnAmber]}
                    onPress={() => openTransfer(u)}
                    disabled={!canManageTeam}
                    activeOpacity={0.7}
                  >
                    <Ionicons
                      name="swap-horizontal-outline"
                      size={16}
                      color={Colors.warning}
                    />
                    <Text style={[styles.actionBtnText, { color: Colors.warning }]}>
                      Transfer
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actionBtn, styles.actionBtnDanger]}
                    onPress={() => onRemove(u)}
                    disabled={!canManageTeam}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="trash-outline" size={16} color={Colors.error} />
                    <Text style={[styles.actionBtnText, { color: Colors.error }]}>
                      Remove
                    </Text>
                  </TouchableOpacity>
                </View>
              </Card>
            ))}
          </View>
        )}

        {!isMainOnlyRestriction && canManageTeam ? (
          <View style={styles.footerBtn}>
            <Button
              title="Add Sub-User"
              onPress={openCreate}
              variant="primary"
              icon="add-circle-outline"
              fullWidth
            />
          </View>
        ) : null}
      </ScrollView>

      {/* ── Create Sub-user ───────────────────────────────────────────── */}
      <Modal
        visible={showCreate}
        animationType="slide"
        onRequestClose={() => setShowCreate(false)}
        presentationStyle="pageSheet"
      >
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity
              onPress={() => {
                setShowCreate(false);
                resetCreate();
              }}
              activeOpacity={0.7}
            >
              <Ionicons name="close" size={24} color={Colors.text} />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Add Sub-User</Text>
            <View style={{ width: 24 }} />
          </View>

          <ScrollView contentContainerStyle={styles.modalBody}>
            {createError ? (
              <Card style={styles.errorCard} glass={false}>
                <Text style={styles.errorText}>{createError}</Text>
              </Card>
            ) : null}

            <Input
              label="Email"
              value={email}
              onChangeText={setEmail}
              placeholder="subuser@example.com"
              autoCapitalize="none"
              keyboardType="email-address"
            />
            <Input
              label="Phone"
              value={phone}
              onChangeText={setPhone}
              placeholder="+919900112233"
              keyboardType="phone-pad"
            />
            <Input
              label="Password"
              value={password}
              onChangeText={setPassword}
              placeholder="Min 8 characters"
              secureTextEntry
            />

            <View style={styles.modalSpacer} />
          </ScrollView>

          <View style={styles.modalFooter}>
            <View style={styles.modalFooterRow}>
              <View style={styles.modalFooterFlex}>
                <Button
                  title="Cancel"
                  onPress={() => {
                    setShowCreate(false);
                    resetCreate();
                  }}
                  variant="outline"
                  fullWidth
                />
              </View>
              <View style={styles.modalFooterFlex}>
                <Button
                  title={creating ? 'Creating...' : 'Create Sub-User'}
                  onPress={handleCreate}
                  loading={creating}
                  disabled={creating}
                  variant="primary"
                  fullWidth
                  icon="people-outline"
                />
              </View>
            </View>
          </View>
        </SafeAreaView>
      </Modal>

      {/* ── Assign Project ───────────────────────────────────────────── */}
      <Modal
        visible={showAssign}
        animationType="slide"
        onRequestClose={() => {
          setShowAssign(false);
          resetAssign();
        }}
        presentationStyle="pageSheet"
      >
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity
              onPress={() => {
                setShowAssign(false);
                resetAssign();
              }}
              activeOpacity={0.7}
            >
              <Ionicons name="close" size={24} color={Colors.text} />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Assign Project</Text>
            <View style={{ width: 24 }} />
          </View>

          <ScrollView contentContainerStyle={styles.modalBody}>
            {assigningUser ? (
              <View style={styles.userPill}>
                <Avatar name={assigningUser.email} size="sm" />
                <Text style={styles.userPillText} numberOfLines={1}>
                  {assigningUser.email}
                </Text>
              </View>
            ) : null}

            {assignError ? (
              <Card style={styles.errorCard} glass={false}>
                <Text style={styles.errorText}>{assignError}</Text>
              </Card>
            ) : null}

            <Text style={styles.label}>Select Project</Text>
            <TouchableOpacity
              style={[
                styles.pickerButton,
                !assignProjectId ? styles.pickerPlaceholder : undefined,
              ]}
              onPress={() => setAssignPickerOpen((v) => !v)}
              activeOpacity={0.7}
              disabled={assigning}
            >
              <Text
                style={[
                  styles.pickerButtonText,
                  !assignProjectId ? styles.pickerPlaceholderText : undefined,
                ]}
                numberOfLines={1}
              >
                {assignProjectId
                  ? selectedAssignProjectTitle || 'Selected project'
                  : 'Choose a project...'}
              </Text>
              <Ionicons
                name={assignPickerOpen ? 'chevron-up' : 'chevron-down'}
                size={20}
                color={Colors.textSecondary}
              />
            </TouchableOpacity>

            {assignPickerOpen ? (
              <View style={styles.dropdown}>
                <ScrollView style={{ maxHeight: 320 }}>
                  {projects.length === 0 ? (
                    <Text style={styles.noProjectsText}>No projects available.</Text>
                  ) : (
                    projects.map((p) => (
                      <TouchableOpacity
                        key={p.id}
                        style={[
                          styles.dropdownOption,
                          assignProjectId === p.id ? styles.dropdownOptionSelected : undefined,
                        ]}
                        onPress={() => {
                          setAssignProjectId(p.id);
                          setAssignPickerOpen(false);
                        }}
                        activeOpacity={0.7}
                        disabled={assigning}
                      >
                        <Text
                          style={[
                            styles.dropdownOptionText,
                            assignProjectId === p.id ? styles.dropdownOptionTextSelected : undefined,
                          ]}
                          numberOfLines={2}
                        >
                          {p.title}
                        </Text>
                        {assignProjectId === p.id ? (
                          <Ionicons name="checkmark" size={18} color={Colors.primary} />
                        ) : null}
                      </TouchableOpacity>
                    ))
                  )}
                </ScrollView>
              </View>
            ) : null}

            {projectsError ? (
              <Card style={styles.errorCard} glass={false}>
                <Text style={styles.errorText}>{projectsError}</Text>
              </Card>
            ) : null}
          </ScrollView>

          <View style={styles.modalFooter}>
            <View style={styles.modalFooterRow}>
              <View style={styles.modalFooterFlex}>
                <Button
                  title="Cancel"
                  onPress={() => {
                    setShowAssign(false);
                    resetAssign();
                  }}
                  variant="outline"
                  fullWidth
                  disabled={assigning}
                />
              </View>
              <View style={styles.modalFooterFlex}>
                <Button
                  title={assigning ? 'Assigning...' : 'Assign'}
                  onPress={handleAssign}
                  loading={assigning}
                  disabled={assigning || !assignProjectId}
                  variant="primary"
                  fullWidth
                  icon="people-outline"
                />
              </View>
            </View>
          </View>
        </SafeAreaView>
      </Modal>

      {/* ── Transfer Sub-user ─────────────────────────────────────────── */}
      <Modal
        visible={showTransfer}
        animationType="slide"
        onRequestClose={() => {
          setShowTransfer(false);
          resetTransfer();
        }}
        presentationStyle="pageSheet"
      >
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity
              onPress={() => {
                setShowTransfer(false);
                resetTransfer();
              }}
              activeOpacity={0.7}
            >
              <Ionicons name="close" size={24} color={Colors.text} />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Transfer Sub-User</Text>
            <View style={{ width: 24 }} />
          </View>

          <ScrollView contentContainerStyle={styles.modalBody}>
            {transferringUser ? (
              <View style={styles.userPill}>
                <Avatar name={transferringUser.email} size="sm" />
                <Text style={styles.userPillText} numberOfLines={1}>
                  {transferringUser.email}
                </Text>
              </View>
            ) : null}

            {transferError ? (
              <Card style={styles.errorCard} glass={false}>
                <Text style={styles.errorText}>{transferError}</Text>
              </Card>
            ) : null}

            <Input
              label="Target main account User ID (UUID)"
              value={targetMainUserId}
              onChangeText={setTargetMainUserId}
              placeholder="550e8400-e29b-41d4-a716-446655440000"
              autoCapitalize="none"
              editable={!transfering}
            />
          </ScrollView>

          <View style={styles.modalFooter}>
            <View style={styles.modalFooterRow}>
              <View style={styles.modalFooterFlex}>
                <Button
                  title="Cancel"
                  onPress={() => {
                    setShowTransfer(false);
                    resetTransfer();
                  }}
                  variant="outline"
                  fullWidth
                  disabled={transfering}
                />
              </View>
              <View style={styles.modalFooterFlex}>
                <Button
                  title={transfering ? 'Transferring...' : 'Transfer'}
                  onPress={handleTransfer}
                  loading={transfering}
                  disabled={transfering}
                  variant="primary"
                  fullWidth
                  icon="swap-horizontal-outline"
                />
              </View>
            </View>
          </View>
        </SafeAreaView>
      </Modal>

      {/* ── View Sub-user Details ─────────────────────────────────────────── */}
      <Modal
        visible={showViewModal}
        animationType="slide"
        onRequestClose={() => {
          setShowViewModal(false);
          resetView();
        }}
        presentationStyle="pageSheet"
      >
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity
              onPress={() => {
                setShowViewModal(false);
                resetView();
              }}
              activeOpacity={0.7}
            >
              <Ionicons name="close" size={24} color={Colors.text} />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Sub-User Details</Text>
            <View style={{ width: 24 }} />
          </View>

          <ScrollView contentContainerStyle={styles.modalBody}>
            {viewingUser && (
              <>
                <View style={styles.viewUserHeader}>
                  <Avatar name={viewingUser.email} size="lg" />
                  <View style={styles.viewUserInfo}>
                    <Text style={styles.viewUserName} numberOfLines={1}>
                      {viewingUser.email}
                    </Text>
                    <Badge
                      text={viewingUser.isActive ? 'Active' : 'Inactive'}
                      variant={viewingUser.isActive ? 'success' : 'neutral'}
                      size="sm"
                    />
                  </View>
                </View>

                <Card style={styles.viewSection} glass={false}>
                  <Text style={styles.viewSectionLabel}>Contact Information</Text>
                  <View style={styles.viewRow}>
                    <Ionicons name="mail-outline" size={18} color={Colors.textTertiary} />
                    <Text style={styles.viewRowText}>{viewingUser.email}</Text>
                  </View>
                  <View style={styles.viewRow}>
                    <Ionicons name="call-outline" size={18} color={Colors.textTertiary} />
                    <Text style={styles.viewRowText}>{viewingUser.phone}</Text>
                  </View>
                  <View style={styles.viewRow}>
                    <Ionicons name="calendar-outline" size={18} color={Colors.textTertiary} />
                    <Text style={styles.viewRowText}>
                      Joined {new Date(viewingUser.createdAt).toLocaleDateString('en-IN', {
                        month: 'short',
                        year: 'numeric',
                      })}
                    </Text>
                  </View>
                </Card>

                <Card style={styles.viewSection} glass={false}>
                  <Text style={styles.viewSectionLabel}>Assigned Projects</Text>
                  {viewingUser.assignedProjects && viewingUser.assignedProjects.length > 0 ? (
                    <View style={styles.projectList}>
                      {viewingUser.assignedProjects.map((proj) => (
                        <View key={proj.id} style={styles.projectItem}>
                          <Ionicons name="folder-outline" size={16} color={Colors.primary} />
                          <Text style={styles.projectItemText} numberOfLines={1}>
                            {proj.title}
                          </Text>
                        </View>
                      ))}
                    </View>
                  ) : (
                    <View style={styles.noProjectsView}>
                      <Ionicons name="folder-open-outline" size={32} color={Colors.textTertiary} />
                      <Text style={styles.noProjectsText}>No projects assigned yet</Text>
                      <Text style={styles.noProjectsSubtext}>
                        Assign projects to this sub-user to give them access
                      </Text>
                    </View>
                  )}
                </Card>

                <View style={styles.viewActions}>
                  <Button
                    title="Assign Project"
                    onPress={() => {
                      setShowViewModal(false);
                      openAssign(viewingUser);
                    }}
                    icon="add-circle-outline"
                    fullWidth
                    disabled={!canManageTeam}
                  />
                </View>
              </>
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>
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
    paddingBottom: 120,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: Spacing.xl,
    gap: Spacing.md,
  },
  headerIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextWrap: { flex: 1 },
  headerTitle: {
    ...Typography.h2,
    color: Colors.text,
  },
  headerSubtitle: {
    ...Typography.body,
    color: Colors.textSecondary,
    marginTop: 6,
  },
  alertCard: {
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
    borderColor: Colors.border,
  },
  alertRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  alertText: {
    ...Typography.body,
    color: Colors.text,
    flex: 1,
  },
  infoCard: {
    padding: Spacing.lg,
    marginBottom: Spacing.xl,
    borderColor: Colors.border,
  },
  infoTitle: {
    ...Typography.captionBold,
    color: Colors.primary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: Spacing.sm,
  },
  infoText: {
    ...Typography.body,
    color: Colors.textSecondary,
    lineHeight: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  sectionTitle: {
    ...Typography.h3,
    color: Colors.text,
  },
  sectionCount: {
    ...Typography.captionBold,
    color: Colors.textTertiary,
  },
  center: { alignItems: 'center', justifyContent: 'center', paddingVertical: 40 },
  list: { gap: Spacing.md },
  subUserCard: {
    padding: Spacing.lg,
    borderColor: Colors.border,
  },
  subUserCardTouchable: {
    borderRadius: Spacing.borderRadiusLg,
  },
  subUserRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  subUserAvatar: { marginRight: 0 },
  subUserMain: { flex: 1 },
  subUserTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  subUserEmail: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '700',
    flex: 1,
  },
  badgeWrap: { marginTop: 2 },
  subUserPhone: {
    ...Typography.body,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  subUserActionsDivider: {
    height: 1,
    backgroundColor: Colors.borderLight,
    marginVertical: Spacing.md,
  },
  subUserActions: {
    width: 190,
    gap: Spacing.sm,
  },
  actionBtn: {
    borderRadius: Spacing.borderRadiusLg,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderWidth: 1,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  actionBtnOutline: {
    backgroundColor: Colors.primaryLight,
    borderColor: Colors.primaryLight,
  },
  actionBtnAmber: {
    backgroundColor: Colors.warningLight,
    borderColor: Colors.warningLight,
  },
  actionBtnDanger: {
    backgroundColor: Colors.errorLight,
    borderColor: Colors.errorLight,
  },
  actionBtnText: {
    ...Typography.small,
    fontWeight: '700',
  },
  footerBtn: { marginTop: Spacing.xl },
  modalContainer: { flex: 1, backgroundColor: Colors.background },
  modalHeader: {
    paddingHorizontal: Spacing.screenPadding,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: { ...Typography.h3, color: Colors.text, flex: 1, textAlign: 'center' },
  modalBody: { padding: Spacing.screenPadding, paddingBottom: 40 },
  modalSpacer: { height: 14 },
  modalFooter: {
    padding: Spacing.screenPadding,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
    backgroundColor: Colors.background,
  },
  modalFooterRow: { flexDirection: 'row', gap: Spacing.md },
  modalFooterFlex: { flex: 1 },
  errorCard: { padding: Spacing.md, marginBottom: Spacing.lg, borderColor: Colors.errorLight },
  errorText: { ...Typography.body, color: Colors.error },
  label: { ...Typography.captionBold, color: Colors.textSecondary, marginBottom: Spacing.sm },
  pickerButton: {
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadius,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pickerPlaceholder: { backgroundColor: Colors.surface },
  pickerButtonText: { ...Typography.body, color: Colors.text, flex: 1, marginRight: Spacing.md },
  pickerPlaceholderText: { color: Colors.textTertiary },
  dropdown: {
    marginTop: Spacing.sm,
    borderRadius: Spacing.borderRadiusLg,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
    overflow: 'hidden',
  },
  dropdownOption: {
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  dropdownOptionSelected: {
    backgroundColor: Colors.primaryLight,
  },
  dropdownOptionText: { ...Typography.body, color: Colors.textSecondary, flex: 1 },
  dropdownOptionTextSelected: { color: Colors.primary, fontWeight: '700' },
  noProjectsText: { ...Typography.body, color: Colors.textSecondary, padding: Spacing.lg, textAlign: 'center' },
  userPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    borderRadius: Spacing.borderRadiusLg,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    backgroundColor: Colors.surface,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
  },
  userPillText: { ...Typography.body, color: Colors.text, flex: 1, fontWeight: '700' },
  subUserProjects: {
    ...Typography.small,
    color: Colors.textTertiary,
    marginTop: 2,
  },
  viewUserHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  viewUserInfo: { flex: 1 },
  viewUserName: { ...Typography.h3, color: Colors.text, fontWeight: '700' },
  viewSection: {
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
    borderColor: Colors.border,
  },
  viewSectionLabel: {
    ...Typography.captionBold,
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: Spacing.md,
  },
  viewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  viewRowText: {
    ...Typography.body,
    color: Colors.text,
    marginLeft: Spacing.md,
    flex: 1,
  },
  projectList: {
    gap: Spacing.sm,
  },
  projectItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    gap: Spacing.sm,
  },
  projectItemText: {
    ...Typography.body,
    color: Colors.text,
    flex: 1,
  },
  noProjectsView: {
    alignItems: 'center',
    paddingVertical: Spacing.xl,
  },
  noProjectsText: {
    ...Typography.captionBold,
    color: Colors.textSecondary,
    marginTop: Spacing.md,
  },
  noProjectsSubtext: {
    ...Typography.small,
    color: Colors.textTertiary,
    textAlign: 'center',
    marginTop: Spacing.xs,
    paddingHorizontal: Spacing.lg,
  },
  viewActions: {
    marginTop: Spacing.lg,
    marginBottom: Spacing.xl,
  },
});

