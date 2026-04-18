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
  BackHandler,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ExpoClipboard from 'expo-clipboard';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, RouteProp, useFocusEffect } from '@react-navigation/native';
import { useToast } from '../../contexts/ToastContext';
import { Colors, Typography, Spacing, Shadows } from '../../theme';
import Avatar from '../../components/ui/Avatar';
import { LinearGradient } from 'expo-linear-gradient';
import {
  getConversationWithUser,
  getConversationWithUserForProject,
  sendMessageToUser,
  sendMessageToProjectUser,
  deleteMessage,
  togglePinMessage,
  markConversationRead,
  searchMessages,
  type ConversationWithMessages,
} from '../../api/endpoints/chat';
import { useAuthStore } from '../../stores/authStore';
import { formatTime, formatDateLabel } from '../../utils/date';
import type { Message } from '../../types/models';
import ForwardMessageModal from './ForwardMessageModal';
import { navigateToChatList } from '../../navigation/chatNavigation';
import {
  ensureChatSocket,
  joinConversationRoom,
  leaveConversationRoom,
} from '../../api/chatSocket';

// ─── Route params ───────────────────────────────────────────────────────────

type ChatRouteParams = {
  ChatScreen: {
    userId: string;
    displayName: string;
    avatarUrl?: string | null;
    role?: string;
    companyName?: string;
    projectId?: string;
    projectTitle?: string;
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
  const projectId = params?.projectId;
  const projectTitle = params?.projectTitle;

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
  const [searchVisible, setSearchVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const flatListRef = useRef<FlatList>(null);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const activeConversationIdRef = useRef<string | null>(null);

  // ── Fetch messages ────────────────────────────────────────────────────

  const fetchMessages = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const result = projectId
          ? await getConversationWithUserForProject(userId, projectId, 200)
          : await getConversationWithUser(userId, 200);
        setData(result);
        setMessages(result.messages);
        activeConversationIdRef.current = result.conversation?.id ?? null;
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
    [projectId, userId],
  );

  useEffect(() => {
    if (!userId) {
      if (navigation.canGoBack()) navigation.goBack();
      else navigateToChatList(navigation);
    }
  }, [navigation, userId]);

  useFocusEffect(
    useCallback(() => {
      const onHardwareBack = () => {
        if (forwardModalVisible) {
          setForwardModalVisible(false);
          setForwardMessageId(null);
          return true;
        }
        if (navigation.canGoBack()) {
          navigation.goBack();
        } else {
          navigateToChatList(navigation);
        }
        return true;
      };

      const sub = BackHandler.addEventListener('hardwareBackPress', onHardwareBack);
      return () => sub.remove();
    }, [forwardModalVisible, navigation]),
  );

  useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  useEffect(() => {
    const socket = ensureChatSocket();
    if (!socket) return;

    const upsertMessage = (incoming: Message) => {
      if (!incoming?.conversationId) return;
      if (activeConversationIdRef.current && incoming.conversationId !== activeConversationIdRef.current) return;
      setMessages((prev) => {
        const idx = prev.findIndex((m) => m.id === incoming.id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = incoming;
          return next;
        }
        return [...prev, incoming];
      });
      setTimeout(() => flatListRef.current?.scrollToOffset({ offset: 0, animated: true }), 80);
    };

    const onMessageCreated = (payload: Message) => upsertMessage(payload);
    const onMessageUpdated = (payload: Message) => upsertMessage(payload);
    const onMessageDeleted = (payload: { id: string }) => {
      setMessages((prev) =>
        prev.map((m) => (m.id === payload.id ? { ...m, deletedAt: new Date().toISOString(), content: null } : m)),
      );
    };
    const onConversationRead = () => fetchMessages(true);

    socket.on('chat:message.created', onMessageCreated);
    socket.on('chat:message.updated', onMessageUpdated);
    socket.on('chat:message.deleted', onMessageDeleted);
    socket.on('chat:conversation.read', onConversationRead);

    return () => {
      socket.off('chat:message.created', onMessageCreated);
      socket.off('chat:message.updated', onMessageUpdated);
      socket.off('chat:message.deleted', onMessageDeleted);
      socket.off('chat:conversation.read', onConversationRead);
    };
  }, [fetchMessages]);

  useEffect(() => {
    const conversationId = data?.conversation?.id;
    if (!conversationId) return;
    joinConversationRoom(conversationId, projectId);
    return () => leaveConversationRoom(conversationId, projectId);
  }, [data?.conversation?.id, projectId]);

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
    const source = searchQuery.trim()
      ? messages.filter((m) =>
          (m.content ?? '').toLowerCase().includes(searchQuery.trim().toLowerCase()),
        )
      : messages;
    if (source.length === 0) return [];

    // Messages are shown inverted, so we process in reverse chronological order
    const sorted = [...source].sort(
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
  }, [messages, searchQuery]);

  const headerMeta = useMemo(() => {
    const parts = [projectTitle, displayCompanyName, isOnline ? 'Online' : 'Offline'].filter(Boolean);
    return parts.join(' · ');
  }, [projectTitle, displayCompanyName, isOnline]);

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
      const newMsg =
        projectId
          ? await sendMessageToProjectUser(projectId, userId, text, replyTo?.id)
          : await sendMessageToUser(userId, text, replyTo?.id);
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
            void handlePickImage(true);
          } else if (buttonIndex === 1) {
            void handlePickImage(false);
          } else if (buttonIndex === 2) {
            void handlePickFile();
          }
        },
      );
    } else {
      Alert.alert('Attach', undefined, [
        {
          text: 'Camera',
          onPress: () => void handlePickImage(true),
        },
        {
          text: 'Photo Library',
          onPress: () => void handlePickImage(false),
        },
        {
          text: 'File',
          onPress: () => void handlePickFile(),
        },
        { text: 'Cancel', style: 'cancel' },
      ]);
    }
  };

  const sendMediaMessage = useCallback(
    async (kind: 'image' | 'file', uri: string, label: string) => {
      try {
        const message = projectId
          ? await sendMessageToProjectUser(projectId, userId, label, undefined, kind, uri)
          : await sendMessageToUser(userId, label, undefined, kind, uri);
        setMessages((prev) => [...prev, message]);
      } catch (err: any) {
        toast.show({
          type: 'error',
          text1: 'Error',
          text2: err?.message ?? 'Failed to send attachment',
        });
      }
    },
    [projectId, userId],
  );

  const handlePickImage = useCallback(
    async (fromCamera: boolean) => {
      const permission = fromCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (permission.status !== 'granted') return;
      const result = fromCamera
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.8 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.8 });
      if (result.canceled || !result.assets?.length) return;
      const asset = result.assets[0];
      await sendMediaMessage('image', asset.uri, asset.fileName || 'Photo');
    },
    [sendMediaMessage],
  );

  const handlePickFile = useCallback(async () => {
    const file = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
    if (file.canceled || !file.assets?.length) return;
    const asset = file.assets[0];
    await sendMediaMessage('file', asset.uri, asset.name || 'Attachment');
  }, [sendMediaMessage]);

  const handleSearchOnServer = useCallback(async () => {
    if (!searchQuery.trim()) return;
    try {
      const found = await searchMessages(searchQuery.trim(), data?.conversation?.id);
      if (found.length > 0) {
        const first = found[0];
        const index = groupedMessages.findIndex((g) => g.id === first.id);
        if (index >= 0) {
          flatListRef.current?.scrollToIndex({ index, animated: true, viewPosition: 0.5 });
        }
      }
    } catch {
      // Keep local search results when server search is unavailable.
    }
  }, [searchQuery, data?.conversation?.id, groupedMessages]);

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
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      {!userId ? (
        <View style={styles.invalidState}>
          <Ionicons name="chatbubble-ellipses-outline" size={28} color={Colors.textTertiary} />
          <Text style={styles.invalidStateTitle}>Chat unavailable</Text>
          <Text style={styles.invalidStateText}>
            This conversation could not be opened. Go back to chats and try again.
          </Text>
          <TouchableOpacity
            style={styles.invalidStateBtn}
            onPress={() => navigateToChatList(navigation)}
            activeOpacity={0.7}
          >
            <Text style={styles.invalidStateBtnText}>Go to Chats</Text>
          </TouchableOpacity>
        </View>
      ) : (
      <>
      <KeyboardAvoidingView
        style={styles.flex}
        // Use "padding" on both platforms — "height" caused a gap when keyboard was closed on Android.
        // iOS: offset status bar; Android: works with softwareKeyboardLayoutMode "resize" in app.json.
        behavior="padding"
        keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top : 0}
      >
        {/* Premium header with gradient */}
        <View style={styles.header}>
          <View style={styles.headerContent}>
            <TouchableOpacity
              style={styles.backBtn}
              onPress={() => navigation.goBack()}
              activeOpacity={0.7}
            >
              <Ionicons name="arrow-back" size={24} color={Colors.surface} />
            </TouchableOpacity>

            {/* User avatar with premium styling */}
            <View style={styles.headerUserAvatar}>
              <Text style={styles.headerUserAvatarText}>{displayName.charAt(0).toUpperCase()}</Text>
            </View>

            <View style={styles.headerInfo}>
              <View style={styles.headerNameRow}>
                <View style={styles.headerNameBlock}>
                  <Text style={styles.headerName} numberOfLines={1} ellipsizeMode="tail">
                    {displayName}
                  </Text>
                </View>
                {displayRole && (
                  <View style={[styles.headerRoleBadge, styles.headerRoleBadgeIndividual]}>
                    <Text style={styles.headerRoleBadgeText}>
                      {displayRole === 'individual' ? 'Crew' : displayRole === 'vendor' ? 'Vendor' : displayRole === 'company' ? 'Company' : displayRole}
                    </Text>
                  </View>
                )}
              </View>
              <Text style={styles.headerStatus}>
                {isOnline && <View style={[styles.headerStatusDot, styles.headerStatusDotActive]} />}
                {headerMeta}
              </Text>
            </View>

            <View style={styles.headerActions}>
              <TouchableOpacity
                style={styles.headerActionBtn}
                activeOpacity={0.7}
                onPress={() => setSearchVisible((prev) => !prev)}
              >
                <Ionicons name="search" size={18} color={Colors.surface} />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.headerActionBtn}
                activeOpacity={0.7}
                onPress={() => {
                  Alert.alert('Chat options', undefined, [
                    { text: 'Refresh', onPress: () => void fetchMessages(true) },
                    { text: 'Clear search', onPress: () => setSearchQuery('') },
                    { text: 'Cancel', style: 'cancel' },
                  ]);
                }}
              >
                <Ionicons
                  name="ellipsis-vertical"
                  size={20}
                  color={Colors.surface}
                />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {searchVisible && (
          <View style={styles.searchContainer}>
            <Ionicons name="search" size={16} color={Colors.textTertiary} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search in this chat..."
              placeholderTextColor={Colors.textTertiary}
              style={styles.searchInput}
              returnKeyType="search"
              onSubmitEditing={() => void handleSearchOnServer()}
            />
            {!!searchQuery && (
              <TouchableOpacity onPress={() => setSearchQuery('')} activeOpacity={0.7}>
                <Ionicons name="close-circle" size={16} color={Colors.textTertiary} />
              </TouchableOpacity>
            )}
          </View>
        )}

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
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
              contentContainerStyle={styles.messagesList}
              showsVerticalScrollIndicator={false}
              onScroll={handleScroll}
              scrollEventThrottle={100}
              onScrollToIndexFailed={() => {}}
              ListEmptyComponent={
                <View style={styles.emptyChat}>
                  <View style={styles.emptyChatIconContainer}>
                    <Ionicons
                      name="chatbubble-ellipses-outline"
                      size={56}
                      color={Colors.primary}
                    />
                  </View>
                  <Text style={styles.emptyChatTitle}>
                    No messages yet
                  </Text>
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
        <View style={styles.inputBar}>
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
      </>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.chatBg,
  },
  invalidState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
  },
  invalidStateTitle: {
    ...Typography.bodyBold,
    color: Colors.text,
    marginTop: Spacing.md,
  },
  invalidStateText: {
    ...Typography.body,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
    textAlign: 'center',
  },
  invalidStateBtn: {
    marginTop: Spacing.lg,
    backgroundColor: Colors.primary,
    borderRadius: Spacing.borderRadius,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  invalidStateBtnText: {
    ...Typography.captionBold,
    color: Colors.surface,
  },
  flex: {
    flex: 1,
    backgroundColor: Colors.background,
  },

  // Header - Premium gradient style
  header: {
    backgroundColor: Colors.gradients.primary[0],
    ...Shadows.xl,
    shadowColor: Colors.primary,
    elevation: 8,
    zIndex: 10,
  },
  backgroundDecoration: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 300,
    overflow: 'hidden',
    zIndex: 0,
  },
  circle: {
    position: 'absolute',
    borderRadius: 1000,
    opacity: 0.06,
  },
  circle1: {
    width: 200,
    height: 200,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    top: -50,
    right: -50,
  },
  circle2: {
    width: 150,
    height: 150,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    top: 50,
    left: -30,
  },
  circle3: {
    width: 100,
    height: 100,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    top: 150,
    right: 50,
  },
  headerGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 60,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm,
  },
  backBtn: {
    padding: Spacing.sm,
    marginRight: Spacing.xs,
  },
  headerUserAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.md,
    borderWidth: 2.5,
    borderColor: 'rgba(255, 255, 255, 0.35)',
    ...Shadows.sm,
  },
  headerUserAvatarText: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.textInverse,
  },
  headerInfo: {
    flex: 1,
    marginRight: Spacing.sm,
    minWidth: 0,
  },
  headerNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  headerNameBlock: {
    flex: 1,
    minWidth: 0,
  },
  headerName: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textInverse,
    letterSpacing: -0.2,
  },
  headerRoleBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
    flexShrink: 0,
  },
  headerRoleBadgeIndividual: {
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  headerRoleBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.textInverse,
    letterSpacing: 0.3,
  },
  headerStatus: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.88)',
    marginTop: 4,
    fontWeight: '500',
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerStatusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    marginRight: 5,
  },
  headerStatusDotActive: {
    backgroundColor: Colors.success,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  headerActionBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    marginLeft: Spacing.xs,
    ...Shadows.sm,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    marginHorizontal: Spacing.md,
    marginBottom: Spacing.sm,
    borderRadius: Spacing.borderRadius,
    paddingHorizontal: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    height: 42,
    ...Shadows.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: Colors.text,
    paddingVertical: Spacing.sm,
    marginLeft: Spacing.sm,
    letterSpacing: 0.1,
  },

  // Pinned banner
  pinnedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: Spacing.screenPadding,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.primarySubtle,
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
    backgroundColor: Colors.background,
  },

  // Messages area
  messagesArea: {
    flex: 1,
    position: 'relative',
    backgroundColor: Colors.background,
  },
  messagesBgPattern: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0.03,
  },
  messagesList: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm,
    // Inverted list: end padding clears the header area when scrolled.
    paddingBottom: Spacing.xxl,
  },

  // Date separator
  dateSeparator: {
    alignItems: 'center',
    marginVertical: Spacing.lg,
  },
  datePill: {
    backgroundColor: Colors.surface,
    borderRadius: Spacing.borderRadiusFull,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.md,
    shadowColor: 'rgba(59, 91, 219, 0.06)',
  },
  dateText: {
    ...Typography.small,
    fontWeight: '600',
    color: Colors.textSecondary,
  },

  // Message bubble
  messageBubbleWrapper: {
    marginVertical: 4,
    maxWidth: '78%',
  },
  messageBubbleRight: {
    alignSelf: 'flex-end',
  },
  messageBubbleLeft: {
    alignSelf: 'flex-start',
  },
  messageBubble: {
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingTop: 11,
    paddingBottom: 8,
    minWidth: 85,
    maxWidth: '100%',
  },
  bubbleOutgoing: {
    backgroundColor: Colors.gradients.primary[0],
    borderBottomRightRadius: 8,
    borderTopRightRadius: 22,
    borderTopLeftRadius: 22,
    ...Shadows.md,
    shadowColor: Colors.primary,
  },
  bubbleIncoming: {
    backgroundColor: Colors.surface,
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 22,
    borderTopLeftRadius: 22,
    ...Shadows.md,
    borderWidth: 1,
    borderColor: Colors.border,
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
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '400',
  },
  messageTextOutgoing: {
    color: Colors.textInverse,
    letterSpacing: 0.2,
  },
  messageTextIncoming: {
    color: Colors.text,
    letterSpacing: 0.15,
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
    paddingHorizontal: Spacing.xl,
  },
  emptyChatIconContainer: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
    ...Shadows.md,
  },
  emptyChatTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: Spacing.xs,
    letterSpacing: -0.2,
  },
  emptyChatText: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },

  // Scroll FAB
  scrollFab: {
    position: 'absolute',
    right: Spacing.screenPadding,
    bottom: Spacing.md,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.lg,
    shadowColor: Colors.primary,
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

  // Input bar - Premium styling
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.sm,
    ...Shadows.xl,
    shadowColor: 'rgba(59, 91, 219, 0.08)',
  },
  attachBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
    ...Shadows.md,
  },
  inputContainer: {
    flex: 1,
    backgroundColor: Colors.backgroundAlt,
    borderRadius: 24,
    paddingHorizontal: Spacing.md,
    paddingVertical: Platform.OS === 'ios' ? Spacing.md : Spacing.sm,
    marginHorizontal: Spacing.sm,
    maxHeight: 120,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.sm,
  },
  textInput: {
    fontSize: 15,
    color: Colors.text,
    maxHeight: 100,
    paddingVertical: Platform.OS === 'android' ? Spacing.sm : 0,
    letterSpacing: 0.15,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.gradients.primary[0],
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
    ...Shadows.xl,
    shadowColor: Colors.primary,
    elevation: 6,
  },
  micBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
    backgroundColor: Colors.border,
    ...Shadows.sm,
  },
});

export default ChatScreen;
