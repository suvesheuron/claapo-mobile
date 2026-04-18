import React from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  StyleSheet,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing } from '../../theme';
import { useAuthStore } from '../../stores/authStore';
import Button from '../../components/ui/Button';
import { TAB_BAR_HEIGHT } from '../../navigation/tabConfig';

interface SettingsItem {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  destructive?: boolean;
}

interface SettingsSection {
  title: string;
  items: SettingsItem[];
}

export default function SettingsScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const logout = useAuthStore((s) => s.logout);

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          await logout();
        },
      },
    ]);
  };

  const sections: SettingsSection[] = [
    {
      title: 'Account',
      items: [
        {
          icon: 'person-outline',
          label: 'Edit Profile',
          onPress: () => navigation.navigate('ProfileEdit'),
        },
        {
          icon: 'lock-closed-outline',
          label: 'Change Password',
          onPress: () => {
            // Navigate to ProfileEdit where password change is integrated for company/vendor
            navigation.navigate('ProfileEdit');
          },
        },
      ],
    },
    {
      title: 'Notifications',
      items: [
        {
          icon: 'notifications-outline',
          label: 'Notification Preferences',
          onPress: () => {
            Alert.alert(
              'Notification Preferences',
              'Push notifications are enabled by default. To customize notification settings, please visit Settings > Apps > Claapo in your device settings.',
            );
          },
        },
      ],
    },
    {
      title: 'Support',
      items: [
        {
          icon: 'information-circle-outline',
          label: 'About',
          onPress: () => navigation.navigate('About'),
        },
        {
          icon: 'shield-checkmark-outline',
          label: 'Privacy Policy',
          onPress: () => navigation.navigate('Privacy'),
        },
        {
          icon: 'document-text-outline',
          label: 'Terms of Service',
          onPress: () => navigation.navigate('Terms'),
        },
      ],
    },
    {
      title: 'App',
      items: [
        {
          icon: 'code-slash-outline',
          label: 'Version 1.0.0',
          onPress: () => {},
        },
      ],
    },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: TAB_BAR_HEIGHT + 30 + insets.bottom }]}
      >
        {sections.map((section) => (
          <View key={section.title} style={styles.section}>
            <Text style={styles.sectionTitle}>{section.title}</Text>
            <View style={styles.sectionCard}>
              {section.items.map((item, idx) => (
                <TouchableOpacity
                  key={item.label}
                  style={[
                    styles.settingsItem,
                    idx < section.items.length - 1 && styles.settingsItemBorder,
                  ]}
                  onPress={item.onPress}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name={item.icon}
                    size={20}
                    color={item.destructive ? Colors.error : Colors.text}
                  />
                  <Text
                    style={[
                      styles.settingsLabel,
                      item.destructive && styles.settingsLabelDestructive,
                    ]}
                  >
                    {item.label}
                  </Text>
                  <Ionicons
                    name="chevron-forward"
                    size={18}
                    color={Colors.textTertiary}
                  />
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ))}

        <View style={styles.logoutSection}>
          <Button
            title="Logout"
            onPress={handleLogout}
            variant="danger"
            icon="log-out-outline"
            fullWidth
            size="lg"
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    padding: Spacing.screenPadding,
    paddingBottom: 30,
  },
  section: {
    marginBottom: Spacing.xxl,
  },
  sectionTitle: {
    ...Typography.captionBold,
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: Spacing.sm,
    marginLeft: Spacing.xs,
  },
  sectionCard: {
    backgroundColor: Colors.glassCard,
    borderRadius: Spacing.borderRadiusLg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.glassBorder,
  },
  settingsItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.lg,
  },
  settingsItemBorder: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  settingsLabel: {
    ...Typography.body,
    color: Colors.text,
    flex: 1,
    marginLeft: Spacing.md,
  },
  settingsLabelDestructive: {
    color: Colors.error,
  },
  logoutSection: {
    marginTop: Spacing.lg,
  },
});
