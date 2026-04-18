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

/**
 * Chat threads live under the Chat tab stack. `navigation.navigate()` does not throw
 * when a route name is missing (only a dev warning), so we must not use try/catch
 * to "probe" for ChatScreen — always navigate via the Chat tab.
 */
export function navigateToChatList(navigation: NavigationProp<Record<string, object | undefined>> | any) {
  navigation.navigate('Chat' as never, { screen: 'ChatList' } as never);
}

export function navigateToChatThread(
  navigation: NavigationProp<Record<string, object | undefined>> | any,
  params: ChatThreadParams,
) {
  navigation.navigate('Chat' as never, {
    screen: 'ChatScreen',
    params,
  } as never);
}
