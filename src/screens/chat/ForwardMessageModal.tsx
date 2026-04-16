import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useToast } from '../../contexts/ToastContext';
import { Colors, Typography, Spacing, Shadows } from '../../theme';
import Avatar from '../../components/ui/Avatar';
import {
  getConversations,
  forwardMessage,
  type ConversationListItem,
} from '../../api/endpoints/chat';

interface ForwardMessageModalProps {
  visible: boolean;
  messageId: string | null;
  onClose: () => void;
  onForwarded: () => void;
}

const ForwardMessageModal: React.FC<ForwardMessageModalProps> = ({
  visible,
  messageId,
  onClose,
  onForwarded,
}) => {
  const toast = useToast();
  const [conversations, setConversations] = useState<ConversationListItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [forwarding, setForwarding] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // ── Fetch conversations ─────────────────────────────────────────────

  const fetchConversations = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getConversations(100);
      setConversations(data);
    } catch (err: any) {
      toast.show({
        type: 'error',
        text1: 'Error',
        text2: err?.message ?? 'Failed to load conversations',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (visible) {
      fetchConversations();
      setSearchQuery('');
    }
  }, [visible, fetchConversations]);

  // ── Filter conversations ──────────────────────────────────────────────

  const filtered = conversations.filter((conv) => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase();
    return (
      conv.otherUser.displayName.toLowerCase().includes(query) ||
      (conv.project?.title ?? '').toLowerCase().includes(query)
    );
  });

  // ── Forward handler ───────────────────────────────────────────────────

  const handleForward = async (conv: ConversationListItem) => {
    if (!messageId || forwarding) return;

    setForwarding(true);
    try {
      await forwardMessage(messageId, conv.id);
      onForwarded();
    } catch (err: any) {
      toast.show({
        type: 'error',
        text1: 'Error',
        text2: err?.message ?? 'Failed to forward message',
      });
    } finally {
      setForwarding(false);
    }
  };

  // ── Render conversation item ──────────────────────────────────────────

  const renderItem = ({ item }: { item: ConversationListItem }) => (
    <TouchableOpacity
      style={styles.conversationItem}
      onPress={() => handleForward(item)}
      activeOpacity={0.6}
      disabled={forwarding}
    >
      <Avatar
        src={item.otherUser.avatarUrl ?? undefined}
        name={item.otherUser.displayName}
        size="md"
      />
      <View style={styles.itemContent}>
        <Text style={styles.itemName} numberOfLines={1}>
          {item.otherUser.displayName}
        </Text>
        {item.lastMessage?.content && (
          <Text style={styles.itemPreview} numberOfLines={1}>
            {item.lastMessage.content}
          </Text>
        )}
        {!!item.project?.title && (
          <Text style={styles.itemProject} numberOfLines={1}>
            {item.project.title}
          </Text>
        )}
      </View>
      <Ionicons name="arrow-redo" size={20} color={Colors.textTertiary} />
    </TouchableOpacity>
  );

  // ── Render ────────────────────────────────────────────────────────────

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Forward message</Text>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              activeOpacity={0.7}
            >
              <Ionicons name="close" size={24} color={Colors.text} />
            </TouchableOpacity>
          </View>

          {/* Search */}
          <View style={styles.searchContainer}>
            <View style={styles.searchBar}>
              <Ionicons
                name="search"
                size={18}
                color={Colors.textTertiary}
              />
              <TextInput
                style={styles.searchInput}
                placeholder="Search conversations..."
                placeholderTextColor={Colors.textTertiary}
                value={searchQuery}
                onChangeText={setSearchQuery}
                autoCapitalize="none"
                returnKeyType="search"
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Ionicons
                    name="close-circle"
                    size={18}
                    color={Colors.textTertiary}
                  />
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Content */}
          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={Colors.primary} />
            </View>
          ) : (
            <FlatList
              data={filtered}
              keyExtractor={(item) => item.id}
              renderItem={renderItem}
              contentContainerStyle={
                filtered.length === 0
                  ? styles.emptyContent
                  : styles.listContent
              }
              ListEmptyComponent={
                <View style={styles.emptyContainer}>
                  <Ionicons
                    name="chatbubbles-outline"
                    size={48}
                    color={Colors.textTertiary}
                  />
                  <Text style={styles.emptyText}>
                    {searchQuery
                      ? 'No matching conversations'
                      : 'No conversations available'}
                  </Text>
                </View>
              }
              showsVerticalScrollIndicator={false}
            />
          )}

          {/* Forwarding overlay */}
          {forwarding && (
            <View style={styles.forwardingOverlay}>
              <ActivityIndicator size="large" color={Colors.primary} />
              <Text style={styles.forwardingText}>Forwarding...</Text>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: Colors.overlay,
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Spacing.borderRadiusLg,
    borderTopRightRadius: Spacing.borderRadiusLg,
    maxHeight: '80%',
    minHeight: '50%',
  },

  // Header
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.screenPadding,
    paddingVertical: Spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  modalTitle: {
    ...Typography.h3,
    color: Colors.text,
  },
  closeBtn: {
    padding: Spacing.xs,
  },

  // Search
  searchContainer: {
    paddingHorizontal: Spacing.screenPadding,
    paddingVertical: Spacing.sm,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background,
    borderRadius: Spacing.borderRadius,
    paddingHorizontal: Spacing.md,
    height: 40,
  },
  searchInput: {
    flex: 1,
    ...Typography.body,
    color: Colors.text,
    marginLeft: Spacing.sm,
    paddingVertical: 0,
  },

  // Loading
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xxxl * 2,
  },

  // List
  listContent: {
    paddingBottom: Spacing.xxxl,
  },
  emptyContent: {
    flexGrow: 1,
  },

  // Conversation item
  conversationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.screenPadding,
    paddingVertical: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.borderLight,
  },
  itemContent: {
    flex: 1,
    marginLeft: Spacing.md,
    marginRight: Spacing.sm,
  },
  itemName: {
    ...Typography.body,
    fontWeight: '600',
    color: Colors.text,
  },
  itemPreview: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  itemProject: {
    ...Typography.small,
    color: Colors.primary,
    marginTop: 2,
  },

  // Empty
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xxxl * 2,
  },
  emptyText: {
    ...Typography.body,
    color: Colors.textTertiary,
    marginTop: Spacing.md,
  },

  // Forwarding overlay
  forwardingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255,255,255,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    borderTopLeftRadius: Spacing.borderRadiusLg,
    borderTopRightRadius: Spacing.borderRadiusLg,
  },
  forwardingText: {
    ...Typography.body,
    color: Colors.text,
    marginTop: Spacing.md,
  },
});

export default ForwardMessageModal;
