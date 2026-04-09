import React from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, Shadows } from '../../theme';
import Card from '../../components/ui/Card';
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
        <Text style={styles.heading}>Choose Your Role</Text>
        <Text style={styles.subheading}>
          Select how you want to use Claapo
        </Text>

        <View style={styles.cardsContainer}>
          {roles.map((role) => (
            <Card
              key={role.key}
              style={styles.card}
              onPress={() => navigation.navigate(role.key as any)}
            >
              <View style={styles.iconCircle}>
                <Ionicons
                  name={role.icon}
                  size={32}
                  color={Colors.primary}
                />
              </View>
              <Text style={styles.cardTitle}>{role.title}</Text>
              <Text style={styles.cardSubtitle}>{role.subtitle}</Text>
              <Text style={styles.cardDescription}>{role.description}</Text>
            </Card>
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
  heading: {
    ...Typography.h1,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  subheading: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: Spacing.xxxl,
  },
  cardsContainer: {
    gap: Spacing.lg,
  },
  card: {
    alignItems: 'center',
    paddingVertical: Spacing.xxl,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
    ...Shadows.sm,
  },
  cardTitle: {
    ...Typography.h3,
    marginBottom: 2,
  },
  cardSubtitle: {
    ...Typography.captionBold,
    color: Colors.primary,
    marginBottom: Spacing.sm,
  },
  cardDescription: {
    ...Typography.body,
    color: Colors.textSecondary,
  },
});
