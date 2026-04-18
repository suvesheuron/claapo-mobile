import type { BottomTabNavigationOptions } from '@react-navigation/bottom-tabs';
import { Platform, View } from 'react-native';
import { Colors } from '../theme/index';

export const TAB_BAR_HEIGHT = 60;
export const TAB_ICON_SIZE = 24;

export const buildTabScreenOptions = (bottomInset: number): BottomTabNavigationOptions => ({
  tabBarActiveTintColor: Colors.primary,
  tabBarInactiveTintColor: Colors.textTertiary,
  tabBarLabelStyle: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  tabBarIconStyle: {
    marginTop: 0,
  },
  tabBarStyle: {
    backgroundColor: Colors.surface,
    borderTopWidth: 0,
    height: TAB_BAR_HEIGHT + Math.max(bottomInset, 8),
    paddingBottom: Math.max(bottomInset, 8),
    paddingTop: 4,
    ...(Platform.OS === 'android' ? { elevation: 0, shadowOpacity: 0 } : {}),
    shadowColor: 'transparent',
  },
  tabBarHideOnKeyboard: true,
  tabBarShowLabel: true,
  headerStyle: {
    backgroundColor: Colors.surface,
  },
  headerTitleStyle: {
    fontWeight: '700',
    fontSize: 18,
    color: Colors.text,
    letterSpacing: -0.3,
  },
  headerShadowVisible: false,
  headerTintColor: Colors.primary,
});
