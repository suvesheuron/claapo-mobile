import React from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Header from '../../components/ui/Header';
import { Colors, Typography, Spacing } from '../../theme';
import { TAB_BAR_HEIGHT } from '../../navigation/tabConfig';

export default function AboutScreen({ navigation }: any) {
  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <Header
        title="About"
        showBack
        onBack={() => navigation.goBack()}
      />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.logo}>Claapo</Text>
        <Text style={styles.tagline}>Film Production Marketplace</Text>
        <Text style={styles.version}>Version 1.0.0</Text>

        <Text style={styles.paragraph}>
          Claapo connects film crew (freelancers), production companies, and vendors in one marketplace. Book talent, manage projects, send invoices, and chat — all in one app.
        </Text>

        <Text style={styles.heading}>What you can do</Text>
        <Text style={styles.bullet}>• Freelancers: Set availability, get booked, track earnings</Text>
        <Text style={styles.bullet}>• Companies: Post projects, search crew, manage bookings</Text>
        <Text style={styles.bullet}>• Vendors: List equipment and services, receive bookings</Text>

        <Text style={styles.paragraph}>
          For support or feedback, contact us through the app or visit the Help section in Settings.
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
  logo: {
    fontSize: 28,
    fontWeight: '700',
    color: Colors.primary,
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  tagline: {
    ...Typography.body,
    color: Colors.textSecondary,
    marginBottom: 8,
  },
  version: {
    ...Typography.caption,
    color: Colors.textTertiary,
    marginBottom: Spacing.xl,
  },
  heading: {
    ...Typography.h4,
    color: Colors.text,
    marginBottom: Spacing.sm,
    marginTop: Spacing.lg,
  },
  paragraph: {
    ...Typography.body,
    color: Colors.textSecondary,
    lineHeight: 22,
    marginBottom: Spacing.md,
  },
  bullet: {
    ...Typography.body,
    color: Colors.textSecondary,
    lineHeight: 24,
    marginBottom: 4,
  },
});
