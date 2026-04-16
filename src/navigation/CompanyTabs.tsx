import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { buildTabScreenOptions, TAB_ICON_SIZE } from './tabConfig';
import CompanyDashboard from '../screens/dashboard/CompanyDashboard';
import NotificationsScreen from '../screens/notifications/NotificationsScreen';
import SpendingDashboardScreen from '../screens/reports/SpendingDashboardScreen';
import ProjectsListScreen from '../screens/projects/ProjectsListScreen';
import ProjectDetailScreen from '../screens/projects/ProjectDetailScreen';
import CreateProjectScreen from '../screens/projects/CreateProjectScreen';
import ConversationsListScreen from '../screens/chat/ConversationsListScreen';
import ChatScreen from '../screens/chat/ChatScreen';
import SearchScreen from '../screens/search/SearchScreen';
import OtherUserProfileScreen from '../screens/profile/OtherUserProfileScreen';
import EnhancedProfileView from '../screens/profile/EnhancedProfileView';
import ProfileEditScreen from '../screens/profile/ProfileEditScreen';
import TeamManagementScreen from '../screens/profile/TeamManagementScreen';
import SettingsScreen from '../screens/settings/SettingsScreen';
import AboutScreen from '../screens/settings/AboutScreen';
import TermsScreen from '../screens/settings/TermsScreen';
import PrivacyScreen from '../screens/settings/PrivacyScreen';
import AvailabilityScreen from '../screens/availability/AvailabilityScreen';
import CompanyProjectAvailabilityScreenUI from '../screens/availability/CompanyProjectAvailabilityScreenUI';
import InvoicesListScreen from '../screens/invoices/InvoicesListScreen';
import InvoiceDetailScreen from '../screens/invoices/InvoiceDetailScreen';
import CancelRequestsScreen from '../screens/bookings/CancelRequestsScreen';
import BookingsListScreen from '../screens/bookings/BookingsListScreen';
import BookingDetailScreen from '../screens/bookings/BookingDetailScreen';

const HomeStack = createNativeStackNavigator();
function HomeStackScreen() {
  return (
    <HomeStack.Navigator screenOptions={{ headerShown: false }}>
      <HomeStack.Screen name="HomeMain" component={CompanyDashboard} />
      <HomeStack.Screen name="Notifications" component={NotificationsScreen} />
      <HomeStack.Screen name="SpendingDashboard" component={SpendingDashboardScreen} />
      <HomeStack.Screen name="Availability" component={AvailabilityScreen} />
      <HomeStack.Screen name="CompanyAvailability" component={CompanyProjectAvailabilityScreenUI} />
      <HomeStack.Screen name="InvoicesList" component={InvoicesListScreen} />
      <HomeStack.Screen name="InvoiceDetail" component={InvoiceDetailScreen} />
      <HomeStack.Screen name="CancelRequests" component={CancelRequestsScreen} />
      <HomeStack.Screen name="BookingsList" component={BookingsListScreen} />
      <HomeStack.Screen name="BookingDetail" component={BookingDetailScreen} />
    </HomeStack.Navigator>
  );
}

const ProjectsStack = createNativeStackNavigator();
function ProjectsStackScreen() {
  return (
    <ProjectsStack.Navigator screenOptions={{ headerShown: false }}>
      <ProjectsStack.Screen name="ProjectsList" component={ProjectsListScreen} />
      <ProjectsStack.Screen name="ProjectDetail" component={ProjectDetailScreen} />
      <ProjectsStack.Screen name="CreateProject" component={CreateProjectScreen} />
    </ProjectsStack.Navigator>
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

const SearchStack = createNativeStackNavigator();
function SearchStackScreen() {
  return (
    <SearchStack.Navigator screenOptions={{ headerShown: false }}>
      <SearchStack.Screen name="SearchMain" component={SearchScreen} />
      <SearchStack.Screen name="OtherUserProfile" component={OtherUserProfileScreen} />
      <SearchStack.Screen name="Availability" component={AvailabilityScreen} />
      <SearchStack.Screen name="ChatScreen" component={ChatScreen} />
    </SearchStack.Navigator>
  );
}

const ProfileStack = createNativeStackNavigator();
function ProfileStackScreen() {
  return (
    <ProfileStack.Navigator screenOptions={{ headerShown: false }}>
      <ProfileStack.Screen name="ProfileMain" component={EnhancedProfileView} />
      <ProfileStack.Screen name="ProfileEdit" component={ProfileEditScreen} />
      <ProfileStack.Screen name="Team" component={TeamManagementScreen} />
      <ProfileStack.Screen name="Settings" component={SettingsScreen} />
      <ProfileStack.Screen name="About" component={AboutScreen} />
      <ProfileStack.Screen name="Terms" component={TermsScreen} />
      <ProfileStack.Screen name="Privacy" component={PrivacyScreen} />
    </ProfileStack.Navigator>
  );
}

const Tab = createBottomTabNavigator();

export default function CompanyTabs() {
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
        name="Projects"
        component={ProjectsStackScreen}
        options={{
          headerShown: false,
          tabBarIcon: ({ color }) => (
            <Ionicons name="folder" size={TAB_ICON_SIZE} color={color} />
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
        name="Search"
        component={SearchStackScreen}
        options={{
          headerShown: false,
          tabBarIcon: ({ color }) => (
            <Ionicons name="search" size={TAB_ICON_SIZE} color={color} />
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
