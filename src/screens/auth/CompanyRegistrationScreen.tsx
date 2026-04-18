import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useToast } from '../../contexts/ToastContext';
import { Colors, Typography, Spacing, Shadows } from '../../theme';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { registerCompany } from '../../api/endpoints/auth';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Header from '../../components/ui/Header';
import {
  ORGANIZATION_COMPANY_TYPES,
} from '../../constants/roles';
import type { AuthStackParamList } from '../../types/navigation';

type NavProp = NativeStackNavigationProp<AuthStackParamList, 'CompanyRegistration'>;

export default function CompanyRegistrationScreen() {
  const navigation = useNavigation<NavProp>();
  const toast = useToast();

  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [companyType, setCompanyType] = useState('');
  const [showCompanyTypePicker, setShowCompanyTypePicker] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  function validate(): boolean {
    const e: Record<string, string> = {};
    if (!email.trim()) e.email = 'Email is required';
    else if (!/\S+@\S+\.\S+/.test(email.trim())) e.email = 'Enter a valid email';
    if (!phone.trim()) e.phone = 'Phone number is required';
    else if (!/^\d{10}$/.test(phone.trim())) e.phone = 'Enter a valid 10-digit phone number';
    if (!password) e.password = 'Password is required';
    else if (password.length < 8) e.password = 'Password must be at least 8 characters';
    if (!confirmPassword) e.confirmPassword = 'Please confirm your password';
    else if (password !== confirmPassword) e.confirmPassword = 'Passwords do not match';
    if (gstNumber.trim() && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[A-Z0-9]{1}Z[A-Z0-9]{1}$/.test(gstNumber.trim().toUpperCase())) {
      e.gstNumber = 'Enter a valid GST number';
    }
    if (!companyType.trim()) {
      e.companyType = 'Select company type';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleSubmit() {
    if (!validate()) return;
    setLoading(true);
    try {
      const data: { email: string; phone: string; password: string; gstNumber?: string } = {
        email: email.trim(),
        phone: `+91${phone.trim()}`,
        password,
      };
      if (gstNumber.trim()) {
        data.gstNumber = gstNumber.trim().toUpperCase();
      }
      await registerCompany(data);
      toast.show({
        type: 'success',
        text1: 'Account Created',
        text2: 'Check backend terminal for OTP (DEV mode)',
      });
      navigation.navigate('OtpVerify', {
        phone: `+91${phone.trim()}`,
        type: 'registration',
        registrationRole: 'company',
        profileSetup: { companyType: companyType.trim() || undefined },
      });
    } catch (err: any) {
      const message =
        err?.payload?.message || err?.message || 'Registration failed. Please try again.';
      toast.show({ type: 'error', text1: 'Error', text2: message });
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <Header
        title="Company Registration"
        showBack
        onBack={() => navigation.goBack()}
      />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Decorative Background */}
          <View style={styles.backgroundDecoration}>
            <View style={[styles.circle, styles.circle1]} />
            <View style={[styles.circle, styles.circle2]} />
          </View>

          {/* Header Section */}
          <View style={styles.headerSection}>
            <LinearGradient
              colors={Colors.gradients.primary}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.iconContainer}
            >
              <Ionicons name="business" size={28} color={Colors.textInverse} />
            </LinearGradient>
            <Text style={styles.heading}>Create Company Account</Text>
            <Text style={styles.subheading}>
              Register your production house on Claapo
            </Text>
          </View>

          <Input
            label="Email"
            value={email}
            onChangeText={setEmail}
            placeholder="company@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            leftIcon="mail-outline"
            error={errors.email}
          />

          <Text style={styles.phoneLabel}>Phone Number</Text>
          <View style={styles.phoneRow}>
            <View style={styles.prefixContainer}>
              <Text style={styles.prefixText}>+91</Text>
            </View>
            <View style={styles.phoneInputWrapper}>
              <Input
                value={phone}
                onChangeText={(t) => setPhone(t.replace(/\D/g, ''))}
                placeholder="9876543210"
                keyboardType="phone-pad"
                maxLength={10}
                error={errors.phone}
              />
            </View>
          </View>

          <Input
            label="Password"
            value={password}
            onChangeText={setPassword}
            placeholder="Min 8 characters"
            secureTextEntry
            leftIcon="lock-closed-outline"
            error={errors.password}
          />

          <Input
            label="Confirm Password"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            placeholder="Re-enter password"
            secureTextEntry
            leftIcon="lock-closed-outline"
            error={errors.confirmPassword}
          />

          <Input
            label="GST Number (Optional)"
            value={gstNumber}
            onChangeText={(t) => setGstNumber(t.toUpperCase())}
            placeholder="22AAAAA0000A1Z5"
            autoCapitalize="characters"
            leftIcon="document-text-outline"
            error={errors.gstNumber}
          />

          {/* Company Type Picker */}
          <View style={styles.pickerContainer}>
            <Text style={styles.pickerLabel}>Company Type</Text>
            <TouchableOpacity
              style={styles.pickerButton}
              onPress={() => setShowCompanyTypePicker(!showCompanyTypePicker)}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.pickerText,
                  !companyType && styles.pickerPlaceholder,
                ]}
              >
                {companyType || 'Select type'}
              </Text>
              <Ionicons
                name={showCompanyTypePicker ? 'chevron-up' : 'chevron-down'}
                size={20}
                color={Colors.textTertiary}
              />
            </TouchableOpacity>
            {showCompanyTypePicker && (
              <View style={styles.pickerDropdown}>
                {ORGANIZATION_COMPANY_TYPES.map((opt) => (
                  <TouchableOpacity
                    key={opt}
                    style={[
                      styles.pickerOptionBtn,
                      opt === companyType && styles.pickerOptionSelected,
                    ]}
                    onPress={() => {
                      setCompanyType(opt);
                      setShowCompanyTypePicker(false);
                    }}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.pickerOption,
                        opt === companyType && styles.pickerOptionTextActive,
                      ]}
                    >
                      {opt}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
            {errors.companyType ? (
              <Text style={styles.errorText}>{errors.companyType}</Text>
            ) : null}
          </View>

          <Button
            title="Create Account"
            onPress={handleSubmit}
            loading={loading}
            fullWidth
            size="lg"
            style={styles.submitButton}
          />

          <View style={styles.loginRow}>
            <Text style={styles.loginText}>Already have an account? </Text>
            <TouchableOpacity onPress={() => navigation.replace('Login')}>
              <Text style={styles.linkText}>Login</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.screenPadding,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.xxxl,
  },
  backgroundDecoration: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 250,
    overflow: 'hidden',
  },
  circle: {
    position: 'absolute',
    borderRadius: 1000,
    opacity: 0.06,
  },
  circle1: {
    width: 180,
    height: 180,
    backgroundColor: Colors.primary,
    top: -40,
    right: -40,
  },
  circle2: {
    width: 120,
    height: 120,
    backgroundColor: Colors.accent,
    top: 60,
    left: -20,
  },
  headerSection: {
    alignItems: 'center',
    marginBottom: Spacing.xxl,
  },
  iconContainer: {
    width: 64,
    height: 64,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.md,
    ...Shadows.md,
    shadowColor: Colors.primary,
  },
  heading: {
    ...Typography.h2,
    marginBottom: Spacing.xs,
    color: Colors.text,
  },
  subheading: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  phoneLabel: {
    ...Typography.captionBold,
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  prefixContainer: {
    height: 48,
    paddingHorizontal: Spacing.md,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.borderLight,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadius,
    borderTopRightRadius: 0,
    borderBottomRightRadius: 0,
  },
  prefixText: {
    ...Typography.body,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  phoneInputWrapper: {
    flex: 1,
  },
  loginRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: Spacing.xl,
  },
  loginText: {
    ...Typography.body,
    color: Colors.textSecondary,
  },
  linkText: {
    ...Typography.bodyBold,
    color: Colors.primary,
  },
  pickerContainer: {
    marginTop: Spacing.xl,
    marginBottom: Spacing.xl,
  },
  pickerLabel: {
    ...Typography.captionBold,
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  pickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadius,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.surface,
    minHeight: 48,
  },
  pickerText: {
    ...Typography.body,
    color: Colors.text,
    flex: 1,
    marginRight: Spacing.sm,
  },
  pickerPlaceholder: {
    color: Colors.textTertiary,
  },
  pickerDropdown: {
    marginTop: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadius,
    backgroundColor: Colors.surface,
    maxHeight: 220,
  },
  pickerOptionBtn: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  pickerOptionSelected: {
    backgroundColor: Colors.primaryLight,
  },
  pickerOption: {
    ...Typography.body,
    color: Colors.text,
  },
  pickerOptionTextActive: {
    color: Colors.primary,
    fontWeight: '600',
  },
  errorText: {
    ...Typography.caption,
    color: Colors.error,
    marginTop: Spacing.sm,
  },
  submitButton: {
    marginTop: Spacing.xxl,
    ...Shadows.md,
    shadowColor: Colors.primary,
  },
});
