import React, { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ActionSheetIOS,
  Alert,
  Animated,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ExpoClipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { useToast } from '../../contexts/ToastContext';
import { Colors, Typography, Spacing, Shadows } from '../../theme';
import Avatar from '../../components/ui/Avatar';
import {
  getConversationWithUser,
  sendMessageToUser,
  deleteMessage,
  togglePinMessage,
  markConversationRead,
  type ConversationWithMessages,
} from '../../api/endpoints/chat';
import { useAuthStore } from '../../stores/authStore';
import { formatTime, formatDateLabel } from '../../utils/date';
import type { Message } from '../../types/models';
import ForwardMessageModal from './ForwardMessageModal';

// ─── Route params ───────────────────────────────────────────────────────────

type ChatRouteParams = {
  ChatScreen: {
    userId: string;
    displayName: string;
    avatarUrl?: string | null;
    role?: string;
    companyName?: string;
  };
};

// ─── Message bubble with date separator ─────────────────────────────────────

interface MessageGroup {
  id: string;
  type: 'date' | 'message';
  date?: string;
  message?: Message;
}

const ChatScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<RouteProp<ChatRouteParams, 'ChatScreen'>>();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const currentUser = useAuthStore((s) => s.user);
  const currentUserId = currentUser?.id ?? '';

  const params = route.params;
  const userId = params?.userId;
  const displayName = params?.displayName ?? 'Unknown';
  const avatarUrl = params?.avatarUrl;
  const userRole = params?.role;
  const companyName = params?.companyName;

  if (!userId) {
    if (navigation.canGoBack()) navigation.goBack();
    return null;
  }

  // ── State ─────────────────────────────────────────────────────────────

  const [data, setData] = useState<ConversationWithMessages | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [inputText, setInputText] = useState('');
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [showScrollFab, setShowScrollFab] = useState(false);
  const [forwardModalVisible, setForwardModalVisible] = useState(false);
  const [forwardMessageId, setForwardMessageId] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(false);
  const [displayRole, setDisplayRole] = useState<string | null>(userRole ?? null);
  const [displayCompanyName, setDisplayCompanyName] = useState<string | null>(companyName ?? null);

  const flatListRef = useRef<FlatList>(null);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── Fetch messages ────────────────────────────────────────────────────

  const fetchMessages = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const result = await getConversationWithUser(userId, 200);
        setData(result);
        setMessages(result.messages);
        setIsOnline(result.otherUser.isOnline ?? false);

        // Extract role and company info from API response
        const otherUser = (result as any).otherUser ?? {};
        if (!displayRole && otherUser.role) {
          setDisplayRole(otherUser.role);
        }
        if (!displayCompanyName && otherUser.companyName) {
          setDisplayCompanyName(otherUser.companyName);
        }

        // Mark as read
        if (result.conversation?.id) {
          markConversationRead(result.conversation.id).catch(() => {});
        }
      } catch (err: any) {
        if (!silent) {
          toast.show({
            type: 'error',
            text1: 'Error',
            text2: err?.message ?? 'Failed to load messages',
          });
        }
      } finally {
        setLoading(false);
      }
    },
    [userId],
  );

  useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  // ── Polling for new messages every 4 seconds ──────────────────────────

  useEffect(() => {
    pollTimerRef.current = setInterval(() => {
      fetchMessages(true);
    }, 4000);

    return () => {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    };
  }, [fetchMessages]);

  // ── Group messages with date separators ───────────────────────────────

  const groupedMessages: MessageGroup[] = useMemo(() => {
    if (messages.length === 0) return [];

    // Messages are shown inverted, so we process in reverse chronological order
    const sorted = [...messages].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );

    const groups: MessageGroup[] = [];
    let lastDateStr = '';

    for (const msg of sorted) {
      const msgDate = new Date(msg.createdAt).toDateString();
      if (msgDate !== lastDateStr) {
        // Insert date separator AFTER the messages for that date (since inverted)
        groups.push({
          id: `date-${msgDate}`,
          type: 'date',
          date: msg.createdAt,
        });
        lastDateStr = msgDate;
      }
      groups.push({
        id: msg.id,
        type: 'message',
        message: msg,
      });
    }

    // Re-sort: messages newest first (for inverted FlatList), date headers after their group
    // Since inverted FlatList renders bottom-to-top, we keep newest first
    // But date headers need to appear above messages of that date
    // In inverted list, items at index 0 are at the bottom
    const result: MessageGroup[] = [];
    let currentDate = '';

    for (let i = sorted.length - 1; i >= 0; i--) {
      const msg = sorted[i];
      const msgDate = new Date(msg.createdAt).toDateString();
      if (msgDate !== currentDate) {
        currentDate = msgDate;
        result.push({
          id: `date-${msgDate}`,
          type: 'date',
          date: msg.createdAt,
        });
      }
      result.push({ id: msg.id, type: 'message', message: msg });
    }

    // Reverse for inverted FlatList (newest = index 0 = bottom)
    return result.reverse();
  }, [messages]);

  // ── Pinned messages ───────────────────────────────────────────────────

  const pinnedMessages = useMemo(
    () => messages.filter((m) => m.isPinned),
    [messages],
  );

  // ── Send message ──────────────────────────────────────────────────────

  const handleSend = async () => {
    const text = inputText.trim();
    if (!text || sending) return;

    setSending(true);
    try {
      const newMsg = await sendMessageToUser(
        userId,
        text,
        replyTo?.id,
      );
      setMessages((prev) => [...prev, newMsg]);
      setInputText('');
      setReplyTo(null);

      // Scroll to bottom
      setTimeout(() => {
        flatListRef.current?.scrollToOffset({ offset: 0, animated: true });
      }, 100);
    } catch (err: any) {
      toast.show({
        type: 'error',
        text1: 'Error',
        text2: err?.message ?? 'Failed to send message',
      });
    } finally {
      setSending(false);
    }
  };

  // ── Context menu (long press) ─────────────────────────────────────────

  const handleLongPress = (msg: Message) => {
    if (msg.deletedAt) return;

    const isMine = msg.senderId === currentUserId;
    const options = ['Reply', 'Forward', 'Copy'];
    if (msg.isPinned) {
      options.push('Unpin');
    } else {
      options.push('Pin');
    }
    if (isMine) options.push('Delete');
    options.push('Cancel');

    const cancelIndex = options.length - 1;

    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options,
          cancelButtonIndex: cancelIndex,
          destructiveButtonIndex: isMine ? options.indexOf('Delete') : undefined,
        },
        (buttonIndex) => handleContextAction(options[buttonIndex], msg),
      );
    } else {
      // Android: use Alert with buttons
      Alert.alert(
        'Message Options',
        undefined,
        [
          ...options.slice(0, -1).map((opt) => ({
            text: opt,
            onPress: () => handleContextAction(opt, msg),
            style: opt === 'Delete' ? ('destructive' as const) : ('default' as const),
          })),
          { text: 'Cancel', style: 'cancel' as const },
        ],
        { cancelable: true },
      );
    }
  };

  const handleContextAction = async (action: string, msg: Message) => {
    switch (action) {
      case 'Reply':
        setReplyTo(msg);
        break;

      case 'Forward':
        setForwardMessageId(msg.id);
        setForwardModalVisible(true);
        break;

      case 'Copy':
        if (msg.content) {
          ExpoClipboard.setStringAsync(msg.content);
          toast.show({ type: 'success', text1: 'Copied to clipboard' });
        }
        break;

      case 'Pin':
      case 'Unpin':
        try {
          await togglePinMessage(msg.id);
          fetchMessages(true);
          toast.show({
            type: 'success',
            text1: action === 'Pin' ? 'Message pinned' : 'Message unpinned',
          });
        } catch (err: any) {
          toast.show({
            type: 'error',
            text1: 'Error',
            text2: err?.message ?? 'Failed to update pin',
          });
        }
        break;

      case 'Delete':
        Alert.alert(
          'Delete Message',
          'Are you sure you want to delete this message?',
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Delete',
              style: 'destructive',
              onPress: async () => {
                try {
                  await deleteMessage(msg.id);
                  setMessages((prev) =>
                    prev.map((m) =>
                      m.id === msg.id
                        ? { ...m, deletedAt: new Date().toISOString(), content: null }
                        : m,
                    ),
                  );
                } catch (err: any) {
                  toast.show({
                    type: 'error',
                    text1: 'Error',
                    text2: err?.message ?? 'Failed to delete message',
                  });
                }
              },
            },
          ],
        );
        break;
    }
  };

  // ── Attachment action sheet ───────────────────────────────────────────

  const handleAttachment = () => {
    const options = ['Camera', 'Photo Library', 'File', 'Cancel'];
    const cancelIndex = 3;

    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        { options, cancelButtonIndex: cancelIndex },
        (buttonIndex) => {
          if (buttonIndex === 0) {
            toast.show({ type: 'info', text1: 'Camera coming soon' });
          } else if (buttonIndex === 1) {
            toast.show({ type: 'info', text1: 'Photo Library coming soon' });
          } else if (buttonIndex === 2) {
            toast.show({ type: 'info', text1: 'File picker coming soon' });
          }
        },
      );
    } else {
      Alert.alert('Attach', undefined, [
        {
          text: 'Camera',
          onPress: () =>
            toast.show({ type: 'info', text1: 'Camera coming soon' }),
        },
        {
          text: 'Photo Library',
          onPress: () =>
            toast.show({ type: 'info', text1: 'Photo Library coming soon' }),
        },
        {
          text: 'File',
          onPress: () =>
            toast.show({ type: 'info', text1: 'File picker coming soon' }),
        },
        { text: 'Cancel', style: 'cancel' },
      ]);
    }
  };

  // ── Scroll-to-bottom FAB ──────────────────────────────────────────────

  const handleScroll = (event: any) => {
    const offset = event.nativeEvent.contentOffset.y;
    setShowScrollFab(offset > 300);
  };

  const scrollToBottom = () => {
    flatListRef.current?.scrollToOffset({ offset: 0, animated: true });
  };

  // ── Read receipts ─────────────────────────────────────────────────────

  const renderReadReceipt = (msg: Message) => {
    if (msg.senderId !== currentUserId) return null;

    return (
      <View style={styles.receiptContainer}>
        <Ionicons
          name="checkmark-done"
          size={14}
          color={msg.isRead ? Colors.primary : Colors.textTertiary}
        />
      </View>
    );
  };

  // ── Render message item ───────────────────────────────────────────────

  const renderItem = ({ item }: { item: MessageGroup }) => {
    if (item.type === 'date') {
      return (
        <View style={styles.dateSeparator}>
          <View style={styles.datePill}>
            <Text style={styles.dateText}>
              {formatDateLabel(item.date!)}
            </Text>
          </View>
        </View>
      );
    }

    const msg = item.message!;
    const isMine = msg.senderId === currentUserId;
    const isDeleted = !!msg.deletedAt;

    return (
      <TouchableOpacity
        activeOpacity={0.8}
        onLongPress={() => handleLongPress(msg)}
        style={[
          styles.messageBubbleWrapper,
          isMine ? styles.messageBubbleRight : styles.messageBubbleLeft,
        ]}
      >
        <View
          style={[
            styles.messageBubble,
            isMine ? styles.bubbleOutgoing : styles.bubbleIncoming,
          ]}
        >
          {/* Forwarded label */}
          {msg.forwardedFromId && !isDeleted && (
            <View style={styles.forwardedRow}>
              <Ionicons
                name="arrow-redo"
                size={12}
                color={Colors.textTertiary}
              />
              <Text style={styles.forwardedText}>Forwarded</Text>
            </View>
          )}

          {/* Pinned indicator */}
          {msg.isPinned && !isDeleted && (
            <View style={styles.pinnedRow}>
              <Ionicons name="pin" size={11} color={Colors.primary} />
              <Text style={styles.pinnedLabel}>Pinned</Text>
            </View>
          )}

          {/* Reply quote */}
          {msg.replyTo && !isDeleted && (
            <View style={styles.replyQuote}>
              <View style={styles.replyQuoteLine} />
              <View style={styles.replyQuoteContent}>
                <Text style={styles.replyQuoteSender} numberOfLines={1}>
                  {msg.replyTo.senderId === currentUserId
                    ? 'You'
                    : msg.replyTo.sender?.individualProfile?.displayName ??
                      msg.replyTo.sender?.companyProfile?.companyName ??
                      displayName}
                </Text>
                <Text style={styles.replyQuoteText} numberOfLines={2}>
                  {msg.replyTo.content ?? 'Message'}
                </Text>
              </View>
            </View>
          )}

          {/* Message content */}
          {isDeleted ? (
            <View style={styles.deletedRow}>
              <Ionicons
                name="ban-outline"
                size={14}
                color={Colors.textTertiary}
              />
              <Text style={styles.deletedText}>
                This message was deleted
              </Text>
            </View>
          ) : (
            <Text
              style={[
                styles.messageText,
                isMine ? styles.messageTextOutgoing : styles.messageTextIncoming,
              ]}
            >
              {msg.content}
            </Text>
          )}

          {/* Timestamp + read receipt */}
          <View style={styles.messageFooter}>
            <Text style={styles.messageTime}>
              {formatTime(msg.createdAt)}
            </Text>
            {renderReadReceipt(msg)}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  // ── Render pinned banner ──────────────────────────────────────────────

  const renderPinnedBanner = () => {
    if (pinnedMessages.length === 0) return null;

    const latestPinned = pinnedMessages[pinnedMessages.length - 1];
    return (
      <TouchableOpacity
        style={styles.pinnedBanner}
        activeOpacity={0.7}
        onPress={() => {
          // Scroll to pinned message
          const index = groupedMessages.findIndex(
            (g) => g.id === latestPinned.id,
          );
          if (index >= 0) {
            flatListRef.current?.scrollToIndex({
              index,
              animated: true,
              viewPosition: 0.5,
            });
          }
        }}
      >
        <Ionicons name="pin" size={16} color={Colors.primary} />
        <Text style={styles.pinnedBannerText} numberOfLines={1}>
          {latestPinned.content ?? 'Pinned message'}
        </Text>
        <Text style={styles.pinnedBannerCount}>
          {pinnedMessages.length > 1
            ? `${pinnedMessages.length} pinned`
            : ''}
        </Text>
      </TouchableOpacity>
    );
  };

  // ── Main render ───────────────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
      >
        {/* Custom header */}
        <View style={styles.header}>
          <View style={styles.headerContent}>
            <TouchableOpacity
              style={styles.backBtn}
              onPress={() => navigation.goBack()}
              activeOpacity={0.7}
            >
              <Ionicons name="arrow-back" size={24} color={Colors.text} />
            </TouchableOpacity>

            <Avatar
              src={avatarUrl ?? undefined}
              name={displayName}
              size="sm"
            />

            <View style={styles.headerInfo}>
              <View style={styles.headerNameRow}>
                <Text style={styles.headerName} numberOfLines={1}>
                  {displayName}
                </Text>
                {displayRole && (
                  <View style={[styles.headerRoleBadge, styles.headerRoleBadgeIndividual]}>
                    <Text style={styles.headerRoleBadgeText}>
                      {displayRole === 'individual' ? 'Crew' : displayRole === 'vendor' ? 'Vendor' : displayRole === 'company' ? 'Company' : displayRole}
                    </Text>
                  </View>
                )}
              </View>
              <Text style={styles.headerStatus}>
                {displayCompanyName && (
                  <>{displayCompanyName} · </>
                )}
                {isOnline ? 'Online' : 'Offline'}
              </Text>
            </View>

            <View style={styles.headerActions}>
              <TouchableOpacity
                style={styles.headerActionBtn}
                activeOpacity={0.7}
                onPress={() =>
                  toast.show({ type: 'info', text1: 'Search in chat coming soon' })
                }
              >
                <Ionicons name="search" size={20} color={Colors.text} />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.headerActionBtn}
                activeOpacity={0.7}
                onPress={() =>
                  toast.show({ type: 'info', text1: 'More options coming soon' })
                }
              >
                <Ionicons
                  name="ellipsis-vertical"
                  size={20}
                  color={Colors.text}
                />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Pinned messages banner */}
        {renderPinnedBanner()}

        {/* Messages list */}
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={Colors.primary} />
          </View>
        ) : (
          <View style={styles.messagesArea}>
            <FlatList
              ref={flatListRef}
              data={groupedMessages}
              keyExtractor={(item) => item.id}
              renderItem={renderItem}
              inverted
              contentContainerStyle={styles.messagesList}
              showsVerticalScrollIndicator={false}
              onScroll={handleScroll}
              scrollEventThrottle={100}
              onScrollToIndexFailed={() => {}}
              ListEmptyComponent={
                <View style={styles.emptyChat}>
                  <Ionicons
                    name="chatbubble-ellipses-outline"
                    size={48}
                    color={Colors.textTertiary}
                  />
                  <Text style={styles.emptyChatText}>
                    Send a message to start the conversation
                  </Text>
                </View>
              }
            />

            {/* Scroll-to-bottom FAB */}
            {showScrollFab && (
              <TouchableOpacity
                style={styles.scrollFab}
                onPress={scrollToBottom}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="chevron-down"
                  size={22}
                  color={Colors.primary}
                />
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Reply preview bar */}
        {replyTo && (
          <View style={styles.replyBar}>
            <View style={styles.replyBarLine} />
            <View style={styles.replyBarContent}>
              <Text style={styles.replyBarSender} numberOfLines={1}>
                {replyTo.senderId === currentUserId ? 'You' : displayName}
              </Text>
              <Text style={styles.replyBarText} numberOfLines={1}>
                {replyTo.content ?? 'Message'}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => setReplyTo(null)}
              style={styles.replyBarClose}
            >
              <Ionicons name="close" size={20} color={Colors.textTertiary} />
            </TouchableOpacity>
          </View>
        )}

        {/* Input bar */}
        <View
          style={[
            styles.inputBar,
            { paddingBottom: Math.max(insets.bottom, Spacing.sm) },
          ]}
        >
          <TouchableOpacity
            style={styles.attachBtn}
            onPress={handleAttachment}
            activeOpacity={0.7}
          >
            <Ionicons name="add-circle" size={28} color={Colors.textTertiary} />
          </TouchableOpacity>

          <View style={styles.inputContainer}>
            <TextInput
              style={styles.textInput}
              placeholder="Type a message..."
              placeholderTextColor={Colors.textTertiary}
              value={inputText}
              onChangeText={setInputText}
              multiline
              maxLength={5000}
            />
          </View>

          {inputText.trim().length > 0 ? (
            <TouchableOpacity
              style={styles.sendBtn}
              onPress={handleSend}
              activeOpacity={0.7}
              disabled={sending}
            >
              {sending ? (
                <ActivityIndicator size="small" color={Colors.surface} />
              ) : (
                <Ionicons name="send" size={18} color={Colors.surface} />
              )}
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.micBtn}
              onPress={() =>
                toast.show({ type: 'info', text1: 'Voice messages coming soon' })
              }
              activeOpacity={0.7}
            >
              <Ionicons name="mic" size={24} color={Colors.textTertiary} />
            </TouchableOpacity>
          )}
        </View>

        {/* Forward modal */}
        <ForwardMessageModal
          visible={forwardModalVisible}
          messageId={forwardMessageId}
          onClose={() => {
            setForwardModalVisible(false);
            setForwardMessageId(null);
          }}
          onForwarded={() => {
            setForwardModalVisible(false);
            setForwardMessageId(null);
            toast.show({ type: 'success', text1: 'Message forwarded' });
          }}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.chatBg,
  },
  flex: {
    flex: 1,
  },

  // Header - Brand blue to match web frontend
  header: {
    backgroundColor: Colors.primary,
    ...Shadows.sm,
    zIndex: 10,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 56,
    paddingHorizontal: Spacing.sm,
  },
  backBtn: {
    padding: Spacing.sm,
    marginRight: Spacing.xs,
  },
  headerInfo: {
    flex: 1,
    marginLeft: Spacing.sm,
  },
  headerNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerName: {
    ...Typography.bodyBold,
    color: Colors.surface,  // White text on blue background
    flex: 1,
  },
  headerRoleBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    marginLeft: Spacing.xs,
  },
  headerRoleBadgeIndividual: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  headerRoleBadgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: Colors.surface,
  },
  headerStatus: {
    ...Typography.small,
    color: 'rgba(255, 255, 255, 0.8)',  // Semi-transparent white
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerActionBtn: {
    padding: Spacing.sm,
  },

  // Pinned banner
  pinnedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: Spacing.screenPadding,
    paddingVertical: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  pinnedBannerText: {
    ...Typography.caption,
    color: Colors.text,
    flex: 1,
    marginLeft: Spacing.sm,
  },
  pinnedBannerCount: {
    ...Typography.small,
    color: Colors.primary,
    fontWeight: '600',
  },

  // Loading
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Messages area
  messagesArea: {
    flex: 1,
    position: 'relative',
  },
  messagesList: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm,
  },

  // Date separator
  dateSeparator: {
    alignItems: 'center',
    marginVertical: Spacing.md,
  },
  datePill: {
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: Spacing.borderRadiusFull,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    ...Shadows.sm,
  },
  dateText: {
    ...Typography.small,
    fontWeight: '600',
    color: Colors.textSecondary,
  },

  // Message bubble
  messageBubbleWrapper: {
    marginVertical: 2,
    maxWidth: '80%',
  },
  messageBubbleRight: {
    alignSelf: 'flex-end',
  },
  messageBubbleLeft: {
    alignSelf: 'flex-start',
  },
  messageBubble: {
    borderRadius: Spacing.borderRadius,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xs,
    minWidth: 80,
  },
  bubbleOutgoing: {
    backgroundColor: Colors.chatOutgoing,
    borderBottomRightRadius: 4,
  },
  bubbleIncoming: {
    backgroundColor: Colors.chatIncoming,
    borderBottomLeftRadius: 4,
    ...Shadows.sm,
  },

  // Forwarded
  forwardedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  forwardedText: {
    ...Typography.small,
    color: Colors.textTertiary,
    fontStyle: 'italic',
    marginLeft: 4,
  },

  // Pinned indicator
  pinnedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  pinnedLabel: {
    ...Typography.small,
    color: Colors.primary,
    marginLeft: 3,
    fontWeight: '600',
  },

  // Reply quote
  replyQuote: {
    flexDirection: 'row',
    marginBottom: Spacing.xs,
    borderRadius: 6,
    backgroundColor: 'rgba(0,0,0,0.04)',
    overflow: 'hidden',
  },
  replyQuoteLine: {
    width: 3,
    backgroundColor: Colors.primary,
  },
  replyQuoteContent: {
    flex: 1,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  replyQuoteSender: {
    ...Typography.smallBold,
    color: Colors.primary,
  },
  replyQuoteText: {
    ...Typography.small,
    color: Colors.textSecondary,
    marginTop: 1,
  },

  // Deleted message
  deletedRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  deletedText: {
    ...Typography.caption,
    color: Colors.textTertiary,
    fontStyle: 'italic',
    marginLeft: Spacing.xs,
  },

  // Message text
  messageText: {
    ...Typography.body,
  },
  messageTextOutgoing: {
    color: Colors.text,
  },
  messageTextIncoming: {
    color: Colors.text,
  },

  // Message footer
  messageFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 2,
  },
  messageTime: {
    fontSize: 10,
    color: Colors.textTertiary,
  },
  receiptContainer: {
    marginLeft: 3,
  },

  // Empty chat
  emptyChat: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xxxl * 2,
  },
  emptyChatText: {
    ...Typography.body,
    color: Colors.textTertiary,
    marginTop: Spacing.md,
    textAlign: 'center',
  },

  // Scroll FAB
  scrollFab: {
    position: 'absolute',
    right: Spacing.screenPadding,
    bottom: Spacing.sm,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.md,
  },

  // Reply bar
  replyBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    paddingHorizontal: Spacing.screenPadding,
    paddingVertical: Spacing.sm,
  },
  replyBarLine: {
    width: 3,
    height: 36,
    backgroundColor: Colors.primary,
    borderRadius: 2,
  },
  replyBarContent: {
    flex: 1,
    marginLeft: Spacing.sm,
  },
  replyBarSender: {
    ...Typography.smallBold,
    color: Colors.primary,
  },
  replyBarText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  replyBarClose: {
    padding: Spacing.xs,
  },

  // Input bar
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: Colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    paddingHorizontal: Spacing.sm,
    paddingTop: Spacing.sm,
  },
  attachBtn: {
    padding: Spacing.xs,
    marginBottom: Spacing.xs,
  },
  inputContainer: {
    flex: 1,
    backgroundColor: Colors.background,
    borderRadius: 22,
    paddingHorizontal: Spacing.md,
    paddingVertical: Platform.OS === 'ios' ? Spacing.sm : 0,
    marginHorizontal: Spacing.sm,
    maxHeight: 120,
    justifyContent: 'center',
  },
  textInput: {
    ...Typography.body,
    color: Colors.text,
    maxHeight: 100,
    paddingVertical: Platform.OS === 'android' ? Spacing.sm : 0,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  micBtn: {
    padding: Spacing.sm,
    marginBottom: Spacing.xs,
  },
});

export default ChatScreen;
