import type { BottomTabNavigationOptions } from '@react-navigation/bottom-tabs';
import { Platform } from 'react-native';
import { Colors } from '../theme/index';

export const defaultTabScreenOptions: BottomTabNavigationOptions = {
  tabBarActiveTintColor: Colors.primary,
  tabBarInactiveTintColor: Colors.textTertiary,
  tabBarLabelStyle: {
    fontSize: 11,
    fontWeight: '600',
  },
  tabBarIconStyle: {
    marginTop: 2,
  },
  tabBarStyle: {
    backgroundColor: Colors.glassTabBar,
    borderTopColor: Colors.glassBorder,
    borderTopWidth: 1,
    height: 60,
    paddingBottom: 8,
    paddingTop: 4,
    ...(Platform.OS === 'android' ? { elevation: 0 } : {}),
  },
  tabBarShowLabel: true,
  headerStyle: {
    backgroundColor: Colors.glass,
  },
  headerTitleStyle: {
    fontWeight: '600',
    fontSize: 17,
    color: Colors.primary,
  },
  headerShadowVisible: false,
  headerTintColor: Colors.primary,
};

export const TAB_ICON_SIZE = 22;
