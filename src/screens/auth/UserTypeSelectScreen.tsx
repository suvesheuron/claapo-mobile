import React from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, Shadows } from '../../theme';
import { LinearGradient } from 'expo-linear-gradient';
import type { AuthStackParamList } from '../../types/navigation';

type NavProp = NativeStackNavigationProp<AuthStackParamList, 'UserTypeSelect'>;

interface RoleOption {
  key: keyof AuthStackParamList;
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  description: string;
}

const roles: RoleOption[] = [
  {
    key: 'IndividualRegistration',
    icon: 'person-outline',
    title: 'Individual',
    subtitle: 'Freelancer',
    description: 'Find Film Projects',
  },
  {
    key: 'CompanyRegistration',
    icon: 'business-outline',
    title: 'Company',
    subtitle: 'Production House',
    description: 'Hire Crew & Vendors',
  },
  {
    key: 'VendorRegistration',
    icon: 'car-outline',
    title: 'Vendor',
    subtitle: 'Equipment & Services',
    description: 'Rent Equipment & Services',
  },
];

export default function UserTypeSelectScreen() {
  const navigation = useNavigation<NavProp>();

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Decorative Background */}
        <View style={styles.backgroundDecoration}>
          <View style={[styles.circle, styles.circle1]} />
          <View style={[styles.circle, styles.circle2]} />
          <View style={[styles.circle, styles.circle3]} />
        </View>

        {/* Header */}
        <View style={styles.header}>
          <LinearGradient
            colors={Colors.gradients.primary}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.logoContainer}
          >
            <Ionicons name="film" size={32} color={Colors.textInverse} />
          </LinearGradient>
          <Text style={styles.heading}>Choose Your Role</Text>
          <Text style={styles.subheading}>
            Select how you want to use Claapo
          </Text>
        </View>

        {/* Role Cards */}
        <View style={styles.cardsContainer}>
          {roles.map((role) => (
            <TouchableOpacity
              key={role.key}
              style={styles.card}
              onPress={() => navigation.navigate(role.key as any)}
              activeOpacity={0.8}
            >
              <LinearGradient
                colors={['rgba(59, 91, 219, 0.05)', 'rgba(99, 102, 241, 0.05)']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.cardGradient}
              >
                <View style={styles.iconCircle}>
                  <LinearGradient
                    colors={Colors.gradients.primary}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.iconGradient}
                  >
                    <Ionicons
                      name={role.icon}
                      size={28}
                      color={Colors.textInverse}
                    />
                  </LinearGradient>
                </View>
                <Text style={styles.cardTitle}>{role.title}</Text>
                <Text style={styles.cardSubtitle}>{role.subtitle}</Text>
                <Text style={styles.cardDescription}>{role.description}</Text>
                <View style={styles.arrowContainer}>
                  <Ionicons name="arrow-forward" size={20} color={Colors.primary} />
                </View>
              </LinearGradient>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: Spacing.screenPadding,
    paddingTop: 40,
    paddingBottom: Spacing.xxxl,
  },
  backgroundDecoration: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 300,
    overflow: 'hidden',
  },
  circle: {
    position: 'absolute',
    borderRadius: 1000,
    opacity: 0.06,
  },
  circle1: {
    width: 200,
    height: 200,
    backgroundColor: Colors.primary,
    top: -50,
    right: -50,
  },
  circle2: {
    width: 150,
    height: 150,
    backgroundColor: Colors.accent,
    top: 50,
    left: -30,
  },
  circle3: {
    width: 100,
    height: 100,
    backgroundColor: Colors.success,
    top: 150,
    right: 50,
  },
  header: {
    alignItems: 'center',
    marginBottom: Spacing.xxl,
  },
  logoContainer: {
    width: 64,
    height: 64,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.lg,
    ...Shadows.md,
    shadowColor: Colors.primary,
  },
  heading: {
    ...Typography.h1,
    textAlign: 'center',
    marginBottom: Spacing.sm,
    color: Colors.text,
  },
  subheading: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  cardsContainer: {
    gap: Spacing.lg,
  },
  card: {
    borderRadius: Spacing.borderRadiusLg,
    overflow: 'hidden',
    ...Shadows.md,
    shadowColor: Colors.primary,
    shadowOpacity: 0.15,
  },
  cardGradient: {
    paddingVertical: Spacing.xxl,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
  },
  iconCircle: {
    marginBottom: Spacing.md,
  },
  iconGradient: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    ...Shadows.sm,
  },
  cardTitle: {
    ...Typography.h3,
    marginBottom: 2,
    color: Colors.text,
  },
  cardSubtitle: {
    ...Typography.captionBold,
    color: Colors.primary,
    marginBottom: Spacing.sm,
  },
  cardDescription: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  arrowContainer: {
    marginTop: Spacing.md,
  },
});
