import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { buildTabScreenOptions, TAB_ICON_SIZE } from './tabConfig';
import IndividualDashboard from '../screens/dashboard/IndividualDashboard';
import NotificationsScreen from '../screens/notifications/NotificationsScreen';
import EarningsDashboardScreen from '../screens/reports/EarningsDashboardScreen';
import BookingsListScreen from '../screens/bookings/BookingsListScreen';
import BookingDetailScreen from '../screens/bookings/BookingDetailScreen';
import ConversationsListScreen from '../screens/chat/ConversationsListScreen';
import ChatScreen from '../screens/chat/ChatScreen';
import InvoicesListScreen from '../screens/invoices/InvoicesListScreen';
import InvoiceDetailScreen from '../screens/invoices/InvoiceDetailScreen';
import CreateInvoiceScreen from '../screens/invoices/CreateInvoiceScreen';
import EnhancedProfileView from '../screens/profile/EnhancedProfileView';
import ProfileEditScreen from '../screens/profile/ProfileEditScreen';
import SettingsScreen from '../screens/settings/SettingsScreen';
import AboutScreen from '../screens/settings/AboutScreen';
import TermsScreen from '../screens/settings/TermsScreen';
import PrivacyScreen from '../screens/settings/PrivacyScreen';
import OtherUserProfileScreen from '../screens/profile/OtherUserProfileScreen';
import AvailabilityScreen from '../screens/availability/AvailabilityScreen';
import OngoingProjectsScreen from '../screens/projects/OngoingProjectsScreen';
import PastProjectsScreen from '../screens/projects/PastProjectsScreen';
import ProjectDetailScreen from '../screens/projects/ProjectDetailScreen';

// Stack navigators for each tab
const HomeStack = createNativeStackNavigator();
function HomeStackScreen() {
  return (
    <HomeStack.Navigator screenOptions={{ headerShown: false }}>
      <HomeStack.Screen name="HomeMain" component={IndividualDashboard} />
      <HomeStack.Screen name="Notifications" component={NotificationsScreen} />
      <HomeStack.Screen name="EarningsDashboard" component={EarningsDashboardScreen} />
      <HomeStack.Screen name="Availability" component={AvailabilityScreen} />
      <HomeStack.Screen name="OngoingProjects" component={OngoingProjectsScreen} />
      <HomeStack.Screen name="PastProjects" component={PastProjectsScreen} />
      <HomeStack.Screen name="ProjectDetail" component={ProjectDetailScreen} />
    </HomeStack.Navigator>
  );
}

const BookingsStack = createNativeStackNavigator();
function BookingsStackScreen() {
  return (
    <BookingsStack.Navigator screenOptions={{ headerShown: false }}>
      <BookingsStack.Screen name="BookingsList" component={BookingsListScreen} />
      <BookingsStack.Screen name="BookingDetail" component={BookingDetailScreen} />
    </BookingsStack.Navigator>
  );
}

const ChatStack = createNativeStackNavigator();
function ChatStackScreen() {
  return (
    <ChatStack.Navigator screenOptions={{ headerShown: false }}>
      <ChatStack.Screen name="ChatList" component={ConversationsListScreen} />
      <ChatStack.Screen name="ChatScreen" component={ChatScreen} />
    </ChatStack.Navigator>
  );
}

const InvoicesStack = createNativeStackNavigator();
function InvoicesStackScreen() {
  return (
    <InvoicesStack.Navigator screenOptions={{ headerShown: false }}>
      <InvoicesStack.Screen name="InvoicesList" component={InvoicesListScreen} />
      <InvoicesStack.Screen name="InvoiceDetail" component={InvoiceDetailScreen} />
      <InvoicesStack.Screen name="CreateInvoice" component={CreateInvoiceScreen} />
    </InvoicesStack.Navigator>
  );
}

const ProfileStack = createNativeStackNavigator();
function ProfileStackScreen() {
  return (
    <ProfileStack.Navigator screenOptions={{ headerShown: false }}>
      <ProfileStack.Screen name="ProfileMain" component={EnhancedProfileView} />
      <ProfileStack.Screen name="ProfileEdit" component={ProfileEditScreen} />
      <ProfileStack.Screen name="Settings" component={SettingsScreen} />
      <ProfileStack.Screen name="About" component={AboutScreen} />
      <ProfileStack.Screen name="Terms" component={TermsScreen} />
      <ProfileStack.Screen name="Privacy" component={PrivacyScreen} />
      <ProfileStack.Screen name="OtherUserProfile" component={OtherUserProfileScreen} />
    </ProfileStack.Navigator>
  );
}

const Tab = createBottomTabNavigator();

export default function IndividualTabs() {
  const insets = useSafeAreaInsets();
  return (
    <Tab.Navigator screenOptions={buildTabScreenOptions(insets.bottom)}>
      <Tab.Screen
        name="Home"
        component={HomeStackScreen}
        options={{
          headerShown: false,
          tabBarIcon: ({ color }) => (
            <Ionicons name="home" size={TAB_ICON_SIZE} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Bookings"
        component={BookingsStackScreen}
        options={{
          headerShown: false,
          tabBarIcon: ({ color }) => (
            <Ionicons name="calendar" size={TAB_ICON_SIZE} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Chat"
        component={ChatStackScreen}
        options={{
          headerShown: false,
          tabBarIcon: ({ color }) => (
            <Ionicons name="chatbubbles" size={TAB_ICON_SIZE} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Invoices"
        component={InvoicesStackScreen}
        options={{
          headerShown: false,
          tabBarIcon: ({ color }) => (
            <Ionicons name="document-text" size={TAB_ICON_SIZE} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileStackScreen}
        options={{
          headerShown: false,
          tabBarIcon: ({ color }) => (
            <Ionicons name="person" size={TAB_ICON_SIZE} color={color} />
          ),
        }}
      />
    </Tab.Navigator>
  );
}
