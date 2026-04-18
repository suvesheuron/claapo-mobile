import React from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Header from '../../components/ui/Header';
import { Colors, Typography, Spacing } from '../../theme';
import { TAB_BAR_HEIGHT } from '../../navigation/tabConfig';

export default function TermsScreen({ navigation }: any) {
  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <Header
        title="Terms of Service"
        showBack
        onBack={() => navigation.goBack()}
      />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.lastUpdated}>Last updated: March 2025</Text>

        <Text style={styles.heading}>1. Acceptance</Text>
        <Text style={styles.paragraph}>
          By using the Claapo app and services (“Service”), you agree to these Terms of Service. If you do not agree, do not use the Service.
        </Text>

        <Text style={styles.heading}>2. Description of Service</Text>
        <Text style={styles.paragraph}>
          Claapo is a marketplace platform connecting freelancers, production companies, and vendors in the film production industry. We facilitate bookings, messaging, invoicing, and related features. We do not employ crew or guarantee bookings.
        </Text>

        <Text style={styles.heading}>3. Accounts</Text>
        <Text style={styles.paragraph}>
          You must provide accurate information when registering. You are responsible for keeping your password secure and for all activity under your account.
        </Text>

        <Text style={styles.heading}>4. Use of the Service</Text>
        <Text style={styles.paragraph}>
          You agree to use the Service only for lawful purposes. You must not misuse the platform, harass other users, or violate any applicable laws. We may suspend or terminate accounts that breach these terms.
        </Text>

        <Text style={styles.heading}>5. Bookings and Payments</Text>
        <Text style={styles.paragraph}>
          Bookings and payment terms are between you and the other party. Claapo facilitates the connection but is not a party to any booking or payment agreement unless otherwise stated.
        </Text>

        <Text style={styles.heading}>6. Changes</Text>
        <Text style={styles.paragraph}>
          We may update these Terms from time to time. Continued use of the Service after changes constitutes acceptance. Material changes will be communicated in the app or by email.
        </Text>

        <Text style={styles.paragraph}>
          For questions about these Terms, contact us via the app or the contact details provided in Settings.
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
