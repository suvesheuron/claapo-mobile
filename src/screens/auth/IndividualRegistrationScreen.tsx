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
import { Colors, Typography, Spacing } from '../../theme';
import { Ionicons } from '@expo/vector-icons';
import { registerIndividual } from '../../api/endpoints/auth';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Header from '../../components/ui/Header';
import {
  INDIVIDUAL_GENRES,
  INDIVIDUAL_SKILL_ROLES,
  normalizeSkill,
  getSkillDisplay,
} from '../../constants/roles';
import type { AuthStackParamList } from '../../types/navigation';

type NavProp = NativeStackNavigationProp<AuthStackParamList, 'IndividualRegistration'>;

export default function IndividualRegistrationScreen() {
  const navigation = useNavigation<NavProp>();
  const toast = useToast();

  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [genre, setGenre] = useState('');
  const [showGenrePicker, setShowGenrePicker] = useState(false);
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [showSkillsPicker, setShowSkillsPicker] = useState(false);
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
    if (!genre.trim()) e.genre = 'Select a genre';
    if (selectedSkills.length === 0) e.skills = 'Select at least one skill';
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleSubmit() {
    if (!validate()) return;
    setLoading(true);
    try {
      await registerIndividual({
        email: email.trim(),
        phone: `+91${phone.trim()}`,
        password,
      });
      toast.show({
        type: 'success',
        text1: 'Account Created',
        text2: 'Check backend terminal for OTP (DEV mode)',
      });
      navigation.navigate('OtpVerify', {
        phone: `+91${phone.trim()}`,
        type: 'registration',
        registrationRole: 'individual',
        profileSetup: {
          genre: genre || undefined,
          skills: selectedSkills.length ? selectedSkills : undefined,
        },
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
        title="Individual Registration"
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
          <Text style={styles.heading}>Create Your Account</Text>
          <Text style={styles.subheading}>
            Join Claapo as a freelancer to find film projects
          </Text>

          <Input
            label="Email"
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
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

          {/* Genre Picker */}
          <View style={styles.pickerContainer}>
            <Text style={styles.pickerLabel}>Genre</Text>
            <TouchableOpacity
              style={styles.pickerButton}
              onPress={() => setShowGenrePicker(!showGenrePicker)}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.pickerText,
                  !genre && styles.pickerPlaceholder,
                ]}
              >
                {genre || 'Select genre'}
              </Text>
              <Ionicons
                name={showGenrePicker ? 'chevron-up' : 'chevron-down'}
                size={20}
                color={Colors.textTertiary}
              />
            </TouchableOpacity>

            {showGenrePicker && (
              <View style={styles.pickerDropdown}>
                {INDIVIDUAL_GENRES.map((opt) => (
                  <TouchableOpacity
                    key={opt}
                    style={[
                      styles.pickerOptionBtn,
                      opt === genre && styles.pickerOptionSelected,
                    ]}
                    onPress={() => {
                      setGenre(opt);
                      setShowGenrePicker(false);
                    }}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.pickerOption,
                        opt === genre && styles.pickerOptionTextActive,
                      ]}
                    >
                      {opt}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {errors.genre ? <Text style={styles.errorText}>{errors.genre}</Text> : null}
          </View>

          {/* Skills Picker (multi-select) */}
          <View style={styles.pickerContainer}>
            <Text style={styles.pickerLabel}>Skills</Text>
            <TouchableOpacity
              style={styles.pickerButton}
              onPress={() => setShowSkillsPicker(!showSkillsPicker)}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.pickerText,
                  selectedSkills.length === 0 && styles.pickerPlaceholder,
                ]}
              >
                {selectedSkills.length
                  ? `${selectedSkills.length} selected`
                  : 'Select skills'}
              </Text>
              <Ionicons
                name={showSkillsPicker ? 'chevron-up' : 'chevron-down'}
                size={20}
                color={Colors.textTertiary}
              />
            </TouchableOpacity>

            {showSkillsPicker && (
              <ScrollView
                style={styles.skillsDropdown}
                nestedScrollEnabled
                contentContainerStyle={{ paddingBottom: 4 }}
              >
                {INDIVIDUAL_SKILL_ROLES.map((opt) => {
                  const n = normalizeSkill(opt);
                  const active = selectedSkills.includes(n);
                  return (
                    <TouchableOpacity
                      key={opt}
                      style={[
                        styles.pickerOptionBtn,
                        active && styles.pickerOptionSelected,
                      ]}
                      onPress={() => {
                        setSelectedSkills((prev) =>
                          prev.includes(n)
                            ? prev.filter((x) => x !== n)
                            : [...prev, n],
                        );
                      }}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[
                          styles.pickerOption,
                          active && styles.pickerOptionTextActive,
                        ]}
                      >
                        {getSkillDisplay(n)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}

            {selectedSkills.length > 0 ? (
              <View style={styles.skillsChipsRow}>
                {selectedSkills.slice(0, 10).map((n) => (
                  <View key={n} style={styles.skillChip}>
                    <Text style={styles.skillChipText}>{getSkillDisplay(n)}</Text>
                  </View>
                ))}
                {selectedSkills.length > 10 ? (
                  <Text style={styles.moreSkillsText}>
                    +{selectedSkills.length - 10}
                  </Text>
                ) : null}
              </View>
            ) : null}

            {errors.skills ? <Text style={styles.errorText}>{errors.skills}</Text> : null}
          </View>

          <Button
            title="Create Account"
            onPress={handleSubmit}
            loading={loading}
            fullWidth
            size="lg"
          />

          <View style={styles.loginRow}>
            <Text style={styles.loginText}>Already have an account? </Text>
            <TouchableOpacity onPress={() => navigation.navigate('Login')}>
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
    paddingTop: Spacing.xxl,
    paddingBottom: Spacing.xxxl,
  },
  heading: {
    ...Typography.h2,
    marginBottom: Spacing.xs,
  },
  subheading: {
    ...Typography.body,
    color: Colors.textSecondary,
    marginBottom: Spacing.xxl,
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
  skillsDropdown: {
    marginTop: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadius,
    backgroundColor: Colors.surface,
    maxHeight: 260,
  },
  skillsChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  skillChip: {
    backgroundColor: Colors.primaryLight,
    borderRadius: Spacing.borderRadiusFull,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  skillChipText: {
    ...Typography.captionBold,
    color: Colors.primary,
  },
  moreSkillsText: {
    ...Typography.captionBold,
    color: Colors.textTertiary,
    alignSelf: 'center',
  },
});
