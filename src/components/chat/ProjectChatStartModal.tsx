import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, Shadows } from '../../theme';
import { getProjects } from '../../api/endpoints/projects';
import type { Project } from '../../types/models';

const selectableStatuses = new Set(['draft', 'open', 'active', 'in_progress', 'completed']);

interface ProjectChatStartModalProps {
  visible: boolean;
  targetLabel: string;
  onClose: () => void;
  onStartChat: (projectId: string) => void;
}

function formatDateRange(startDate: string, endDate: string): string {
  const start = new Date(startDate);
  const end = new Date(endDate);
  return `${start.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} - ${end.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`;
}

export default function ProjectChatStartModal({
  visible,
  targetLabel,
  onClose,
  onStartChat,
}: ProjectChatStartModalProps) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;

    const fetchProjects = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await getProjects();
        const filtered = data
          .filter((p) => selectableStatuses.has(p.status))
          .sort((a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime());
        setProjects(filtered);
      } catch (err: any) {
        setError(err?.message ?? 'Failed to load projects');
      } finally {
        setLoading(false);
      }
    };

    fetchProjects();
  }, [visible]);

  const handleClose = () => {
    setProjects([]);
    setError(null);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.headerTitle}>Start Project Chat</Text>
            <Text style={styles.headerSubtitle}>
              Select a project before chatting with {targetLabel}
            </Text>
          </View>
          <TouchableOpacity onPress={handleClose} activeOpacity={0.7}>
            <Ionicons name="close" size={24} color={Colors.text} />
          </TouchableOpacity>
        </View>

        {/* Content */}
        <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={Colors.primary} />
            </View>
          ) : error ? (
            <View style={styles.errorCard}>
              <Ionicons name="alert-circle-outline" size={24} color={Colors.error} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : projects.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="folder-outline" size={48} color={Colors.textTertiary} />
              <Text style={styles.emptyTitle}>No projects available for chat.</Text>
              <Text style={styles.emptySubtitle}>Create a project first, then start a project-wise chat.</Text>
            </View>
          ) : (
            <View style={styles.projectsList}>
              {projects.map((project) => (
                <TouchableOpacity
                  key={project.id}
                  style={styles.projectCard}
                  onPress={() => onStartChat(project.id)}
                  activeOpacity={0.7}
                >
                  <View style={styles.projectCardHeader}>
                    <View style={styles.projectCardInfo}>
                      <Text style={styles.projectCardTitle}>{project.title}</Text>
                      <Text style={styles.projectCardDate}>
                        {formatDateRange(project.startDate, project.endDate)}
                      </Text>
                    </View>
                    <View style={styles.chatBadge}>
                      <Ionicons name="chatbubble" size={12} color={Colors.primary} />
                      <Text style={styles.chatBadgeText}>Chat</Text>
                    </View>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.screenPadding,
    paddingVertical: Spacing.lg,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerText: {
    flex: 1,
    marginRight: Spacing.md,
  },
  headerTitle: {
    ...Typography.h3,
    color: Colors.text,
  },
  headerSubtitle: {
    ...Typography.small,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
  },

  // Body
  body: {
    flex: 1,
  },
  bodyContent: {
    padding: Spacing.screenPadding,
  },

  // Loading
  loadingContainer: {
    paddingVertical: Spacing.xxl,
    alignItems: 'center',
  },

  // Error
  errorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.errorLight,
    borderRadius: Spacing.borderRadius,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  errorText: {
    ...Typography.body,
    color: Colors.error,
    flex: 1,
  },

  // Empty
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: Spacing.xxxl,
  },
  emptyTitle: {
    ...Typography.bodyBold,
    color: Colors.text,
    marginTop: Spacing.lg,
    textAlign: 'center',
  },
  emptySubtitle: {
    ...Typography.body,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
    textAlign: 'center',
  },

  // Projects list
  projectsList: {
    gap: Spacing.sm,
  },
  projectCard: {
    backgroundColor: Colors.surface,
    borderRadius: Spacing.borderRadius,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  projectCardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  projectCardInfo: {
    flex: 1,
  },
  projectCardTitle: {
    ...Typography.bodyBold,
    color: Colors.text,
  },
  projectCardDate: {
    ...Typography.small,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  chatBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: Spacing.borderRadiusFull,
    gap: 3,
  },
  chatBadgeText: {
    ...Typography.small,
    color: Colors.primary,
    fontWeight: '600',
  },
});
