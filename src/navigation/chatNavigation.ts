import type { NavigationProp } from '@react-navigation/native';

export interface ChatThreadParams {
  userId: string;
  displayName: string;
  avatarUrl?: string | null;
  role?: string;
  companyName?: string;
  projectId?: string;
  projectTitle?: string;
}

function tryNavigate(navigation: any, route: string, params?: object) {
  try {
    navigation.navigate(route as never, params as never);
    return true;
  } catch {
    return false;
  }
}

export function navigateToChatList(navigation: NavigationProp<Record<string, object | undefined>> | any) {
  if (tryNavigate(navigation, 'ChatList')) return;
  if (tryNavigate(navigation, 'Chat', { screen: 'ChatList' })) return;
  const parent = navigation.getParent?.();
  if (parent && tryNavigate(parent, 'Chat', { screen: 'ChatList' })) return;
}

export function navigateToChatThread(
  navigation: NavigationProp<Record<string, object | undefined>> | any,
  params: ChatThreadParams,
) {
  if (tryNavigate(navigation, 'ChatScreen', params)) return;
  if (tryNavigate(navigation, 'Chat', { screen: 'ChatScreen', params })) return;
  const parent = navigation.getParent?.();
  if (parent && tryNavigate(parent, 'Chat', { screen: 'ChatScreen', params })) return;
  // Last fallback to chat list to avoid dead-ends.
  navigateToChatList(navigation);
}
