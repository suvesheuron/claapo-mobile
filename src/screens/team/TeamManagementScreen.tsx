import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  RefreshControl,
  Alert,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, Shadows } from '../../theme';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import { listSubUsers, createSubUser, deleteSubUser, assignSubUserProject } from '../../api/endpoints/profile';
import { getProjectsLimited } from '../../api/endpoints/projects';
import type { SubUser, Project } from '../../types/models';

export default function TeamManagementScreen({ navigation }: any) {
  const [subUsers, setSubUsers] = useState<SubUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [assignModalVisible, setAssignModalVisible] = useState(false);
  const [selectedSubUser, setSelectedSubUser] = useState<SubUser | null>(null);

  // Create form
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [creating, setCreating] = useState(false);

  // Projects
  const [projects, setProjects] = useState<Project[]>([]);
  const [assigning, setAssigning] = useState(false);

  const fetchSubUsers = useCallback(async () => {
    try {
      const data = await listSubUsers();
      setSubUsers(data);
    } catch (error: any) {
      console.error('Failed to load sub-users:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchProjects = useCallback(async () => {
    try {
      const data = await getProjectsLimited(50);
      setProjects(data);
    } catch (error: any) {
      console.error('Failed to load projects:', error);
    }
  }, []);

  useEffect(() => {
    fetchSubUsers();
    fetchProjects();
  }, [fetchSubUsers, fetchProjects]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([fetchSubUsers(), fetchProjects()]);
    setRefreshing(false);
  }, [fetchSubUsers, fetchProjects]);

  const handleCreateSubUser = async () => {
    if (!newEmail || !newPhone || !newPassword) {
      Alert.alert('Validation Error', 'All fields are required');
      return;
    }

    setCreating(true);
    try {
      await createSubUser({
        email: newEmail,
        phone: newPhone,
        password: newPassword,
      });

      Alert.alert('Success', 'Team member created successfully');
      setNewEmail('');
      setNewPhone('');
      setNewPassword('');
      setCreateModalVisible(false);
      await fetchSubUsers();
    } catch (error: any) {
      Alert.alert('Error', error?.message || 'Failed to create team member');
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteSubUser = (subUser: SubUser) => {
    Alert.alert(
      'Delete Team Member',
      `Are you sure you want to remove ${subUser.email}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteSubUser(subUser.id);
              await fetchSubUsers();
              Alert.alert('Success', 'Team member removed');
            } catch (error: any) {
              Alert.alert('Error', error?.message || 'Failed to remove team member');
            }
          },
        },
      ],
    );
  };

  const handleAssignProject = async (projectId: string) => {
    if (!selectedSubUser) return;

    setAssigning(true);
    try {
      await assignSubUserProject(selectedSubUser.id, projectId);
      Alert.alert('Success', 'Project assigned successfully');
      setAssignModalVisible(false);
      setSelectedSubUser(null);
      await fetchSubUsers();
    } catch (error: any) {
      Alert.alert('Error', error?.message || 'Failed to assign project');
    } finally {
      setAssigning(false);
    }
  };

  const renderSubUserCard = ({ item }: { item: SubUser }) => {
    const assignedProjects = item.assignedProjects ?? [];

    return (
      <View style={styles.subUserCard}>
        {/* Header */}
        <View style={styles.cardHeader}>
          <View style={styles.avatar}>
            <Ionicons name="person" size={24} color={Colors.primary} />
          </View>
          <View style={styles.headerInfo}>
            <Text style={styles.emailText}>{item.email}</Text>
            <Text style={styles.phoneText}>{item.phone}</Text>
          </View>
          <Badge
            text={item.isActive ? 'Active' : 'Inactive'}
            variant={item.isActive ? 'success' : 'neutral'}
            size="sm"
          />
        </View>

        {/* Assigned Projects */}
        <View style={styles.projectsSection}>
          <View style={styles.projectsHeader}>
            <Ionicons name="briefcase-outline" size={16} color={Colors.textSecondary} />
            <Text style={styles.projectsTitle}>Assigned Projects</Text>
            <TouchableOpacity
              onPress={() => {
                setSelectedSubUser(item);
                setAssignModalVisible(true);
              }}
            >
              <Text style={styles.addProjectLink}>+ Add</Text>
            </TouchableOpacity>
          </View>

          {assignedProjects.length === 0 ? (
            <Text style={styles.noProjectsText}>No projects assigned</Text>
          ) : (
            <View style={styles.projectsList}>
              {assignedProjects.map((proj) => (
                <View key={proj.id} style={styles.projectChip}>
                  <Text style={styles.projectChipText}>{proj.title}</Text>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Actions */}
        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={styles.deleteButton}
            onPress={() => handleDeleteSubUser(item)}
          >
            <Ionicons name="trash-outline" size={18} color={Colors.error} />
            <Text style={styles.deleteButtonText}>Remove</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderEmpty = () => (
    <View style={styles.emptyState}>
      <Ionicons name="people-outline" size={64} color={Colors.textTertiary} />
      <Text style={styles.emptyTitle}>No team members yet</Text>
      <Text style={styles.emptySubtitle}>
        Create sub-accounts to delegate project management
      </Text>
      <Button
        title="Add Team Member"
        onPress={() => setCreateModalVisible(true)}
        style={styles.emptyButton}
        icon="add-circle-outline"
      />
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} activeOpacity={0.7}>
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Team Management</Text>
        <TouchableOpacity
          onPress={() => setCreateModalVisible(true)}
          style={styles.addButton}
        >
          <Ionicons name="add" size={24} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      {/* List */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>Loading team...</Text>
        </View>
      ) : (
        <FlatList
          data={subUsers}
          keyExtractor={(item) => item.id}
          renderItem={renderSubUserCard}
          ListEmptyComponent={renderEmpty}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={Colors.primary}
            />
          }
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Create Sub User Modal */}
      <Modal
        visible={createModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setCreateModalVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setCreateModalVisible(false)}
        >
          <TouchableOpacity activeOpacity={1} onPress={() => {}}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Add Team Member</Text>
                <TouchableOpacity onPress={() => setCreateModalVisible(false)}>
                  <Ionicons name="close" size={24} color={Colors.text} />
                </TouchableOpacity>
              </View>

              <Input
                label="Email"
                value={newEmail}
                onChangeText={setNewEmail}
                placeholder="team@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
              />

              <Input
                label="Phone"
                value={newPhone}
                onChangeText={setNewPhone}
                placeholder="+91 9876543210"
                keyboardType="phone-pad"
              />

              <Input
                label="Password"
                value={newPassword}
                onChangeText={setNewPassword}
                placeholder="Set a password"
                secureTextEntry
              />

              <View style={styles.modalActions}>
                <Button
                  title="Cancel"
                  onPress={() => setCreateModalVisible(false)}
                  variant="outline"
                  style={styles.modalButton}
                />
                <Button
                  title="Create"
                  onPress={handleCreateSubUser}
                  loading={creating}
                  style={styles.modalButton}
                />
              </View>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Assign Project Modal */}
      <Modal
        visible={assignModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setAssignModalVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setAssignModalVisible(false)}
        >
          <TouchableOpacity activeOpacity={1} onPress={() => {}}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Assign Project</Text>
                <TouchableOpacity onPress={() => setAssignModalVisible(false)}>
                  <Ionicons name="close" size={24} color={Colors.text} />
                </TouchableOpacity>
              </View>

              <Text style={styles.assignSubtitle}>
                Assign to: {selectedSubUser?.email}
              </Text>

              <ScrollView style={styles.projectList}>
                {projects.map((project) => (
                  <TouchableOpacity
                    key={project.id}
                    style={styles.projectOption}
                    onPress={() => handleAssignProject(project.id)}
                    disabled={assigning}
                  >
                    <Text style={styles.projectOptionTitle}>{project.title}</Text>
                    <Text style={styles.projectOptionDate}>
                      {project.startDate &&
                        new Date(project.startDate).toLocaleDateString('en-IN', {
                          month: 'short',
                          day: 'numeric',
                        })}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <Button
                title="Cancel"
                onPress={() => setAssignModalVisible(false)}
                variant="outline"
                style={styles.modalCloseButton}
              />
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

import { ScrollView } from 'react-native';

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
  addButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    padding: Spacing.screenPadding,
    gap: Spacing.md,
  },
  subUserCard: {
    backgroundColor: Colors.surface,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.lg,
    ...Shadows.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerInfo: {
    flex: 1,
    marginLeft: Spacing.md,
  },
  emailText: {
    ...Typography.bodyBold,
    color: Colors.text,
    marginBottom: 2,
  },
  phoneText: {
    ...Typography.small,
    color: Colors.textSecondary,
  },
  projectsSection: {
    marginTop: Spacing.md,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
  projectsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
    gap: Spacing.sm,
  },
  projectsTitle: {
    ...Typography.captionBold,
    color: Colors.textSecondary,
    flex: 1,
  },
  addProjectLink: {
    ...Typography.captionBold,
    color: Colors.primary,
  },
  noProjectsText: {
    ...Typography.small,
    color: Colors.textTertiary,
    marginBottom: Spacing.sm,
  },
  projectsList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  projectChip: {
    backgroundColor: Colors.primaryLight,
    borderRadius: Spacing.borderRadiusFull,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  projectChipText: {
    ...Typography.captionBold,
    color: Colors.primary,
  },
  actionsRow: {
    marginTop: Spacing.md,
    alignItems: 'flex-end',
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    padding: Spacing.sm,
  },
  deleteButtonText: {
    ...Typography.captionBold,
    color: Colors.error,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xxxl,
    gap: Spacing.md,
  },
  loadingText: {
    ...Typography.body,
    color: Colors.textSecondary,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xxxl,
    paddingHorizontal: Spacing.xxl,
  },
  emptyTitle: {
    ...Typography.h3,
    color: Colors.textSecondary,
    marginTop: Spacing.lg,
  },
  emptySubtitle: {
    ...Typography.body,
    color: Colors.textTertiary,
    marginTop: Spacing.sm,
    textAlign: 'center',
    marginBottom: Spacing.lg,
  },
  emptyButton: {
    marginTop: Spacing.md,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Spacing.borderRadiusLg,
    borderTopRightRadius: Spacing.borderRadiusLg,
    padding: Spacing.lg,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  modalTitle: {
    ...Typography.h3,
    color: Colors.text,
  },
  modalActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.lg,
  },
  modalButton: {
    flex: 1,
  },
  modalCloseButton: {
    marginTop: Spacing.md,
  },
  assignSubtitle: {
    ...Typography.body,
    color: Colors.textSecondary,
    marginBottom: Spacing.lg,
  },
  projectList: {
    maxHeight: 300,
    marginBottom: Spacing.md,
  },
  projectOption: {
    padding: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  projectOptionTitle: {
    ...Typography.body,
    color: Colors.text,
    marginBottom: 2,
  },
  projectOptionDate: {
    ...Typography.small,
    color: Colors.textTertiary,
  },
});
