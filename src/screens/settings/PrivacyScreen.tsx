import React from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Header from '../../components/ui/Header';
import { Colors, Typography, Spacing } from '../../theme';
import { TAB_BAR_HEIGHT } from '../../navigation/tabConfig';

export default function PrivacyScreen({ navigation }: any) {
  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <Header
        title="Privacy Policy"
        showBack
        onBack={() => navigation.goBack()}
      />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.lastUpdated}>Last updated: March 2025</Text>

        <Text style={styles.heading}>1. Information we collect</Text>
        <Text style={styles.paragraph}>
          We collect information you provide when registering (name, email, profile details, company or vendor information), messages and bookings you make through the app, and usage data to improve the service.
        </Text>

        <Text style={styles.heading}>2. How we use it</Text>
        <Text style={styles.paragraph}>
          We use your information to provide and improve the Claapo service, process bookings, send relevant notifications, support you, and comply with legal obligations. We do not sell your personal data to third parties for marketing.
        </Text>

        <Text style={styles.heading}>3. Sharing</Text>
        <Text style={styles.paragraph}>
          Your profile and activity may be visible to other users as needed for the marketplace (e.g. companies see freelancer profiles when searching). We may share data with service providers that help us run the app, under strict confidentiality.
        </Text>

        <Text style={styles.heading}>4. Security</Text>
        <Text style={styles.paragraph}>
          We use industry-standard measures to protect your data. Passwords are hashed; sensitive data is stored securely. You are responsible for keeping your device and account secure.
        </Text>

        <Text style={styles.heading}>5. Your rights</Text>
        <Text style={styles.paragraph}>
          You can access and update your profile in the app. You may request deletion of your account and associated data by contacting us. Applicable law may give you additional rights (e.g. access, correction, portability).
        </Text>

        <Text style={styles.heading}>6. Contact</Text>
        <Text style={styles.paragraph}>
          For privacy-related questions or requests, contact us via the app or the details provided in Settings.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scroll: { flex: 1 },
  content: {
    padding: Spacing.screenPadding,
    paddingBottom: TAB_BAR_HEIGHT + 40,
  },
  lastUpdated: {
    ...Typography.caption,
    color: Colors.textTertiary,
    marginBottom: Spacing.lg,
  },
  heading: {
    ...Typography.h4,
    color: Colors.text,
    marginBottom: Spacing.sm,
    marginTop: Spacing.md,
  },
  paragraph: {
    ...Typography.body,
    color: Colors.textSecondary,
    lineHeight: 22,
    marginBottom: Spacing.md,
  },
});
