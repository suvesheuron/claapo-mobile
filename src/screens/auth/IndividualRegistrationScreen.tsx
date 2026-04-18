import React, { useState, useCallback, useMemo } from 'react';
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

// Validation helpers
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NAME_RE = /^[A-Za-z\s]+$/;
const PHONE_RE = /^[6-9]\d{9}$/;

function validateFullName(v: string): string | undefined {
  if (!v.trim()) return 'Full name is required.';
  if (v.trim().length < 2) return 'Minimum 2 characters.';
  if (!NAME_RE.test(v.trim())) return 'Only letters and spaces allowed.';
  return undefined;
}

function validatePhone(v: string): string | undefined {
  const digits = v.replace(/\D/g, '');
  if (!digits) return 'Phone number is required.';
  if (!PHONE_RE.test(digits)) return 'Enter a valid 10-digit Indian mobile number.';
  return undefined;
}

function validateEmail(v: string): string | undefined {
  if (!v.trim()) return 'Email is required.';
  if (!EMAIL_RE.test(v.trim())) return 'Enter a valid email address.';
  return undefined;
}

function validatePrimaryRole(v: string): string | undefined {
  if (!v) return 'Please select a role.';
  return undefined;
}

function validatePassword(v: string): string | undefined {
  if (!v) return 'Password is required.';
  if (v.length < 8) return 'Minimum 8 characters.';
  if (!/[A-Z]/.test(v)) return 'Must contain at least 1 uppercase letter.';
  if (!/[a-z]/.test(v)) return 'Must contain at least 1 lowercase letter.';
  if (!/[0-9]/.test(v)) return 'Must contain at least 1 number.';
  return undefined;
}

function getPasswordStrength(v: string): { label: string; color: string; width: string } {
  if (!v) return { label: '', color: '', width: '0%' };
  let score = 0;
  if (v.length >= 8) score++;
  if (/[A-Z]/.test(v)) score++;
  if (/[a-z]/.test(v)) score++;
  if (/[0-9]/.test(v)) score++;
  if (/[^A-Za-z0-9]/.test(v)) score++;
  if (score <= 2) return { label: 'Weak', color: '#ef4444', width: '33%' };
  if (score <= 3) return { label: 'Medium', color: '#f59e0b', width: '66%' };
  return { label: 'Strong', color: '#22c55e', width: '100%' };
}

export default function IndividualRegistrationScreen() {
  const navigation = useNavigation<NavProp>();
  const toast = useToast();

  // Form state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [primaryRole, setPrimaryRole] = useState('');
  const [showRolePicker, setShowRolePicker] = useState(false);
  const [selectedGenres, setSelectedGenres] = useState<string[]>([]);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const pwStrength = useMemo(() => getPasswordStrength(password), [password]);

  // Field-level blur handler
  const handleBlur = useCallback(
    (field: string) => {
      setTouched((prev) => ({ ...prev, [field]: true }));
      let err: string | undefined;
      switch (field) {
        case 'fullName': err = validateFullName(fullName); break;
        case 'phone': err = validatePhone(phone); break;
        case 'email': err = validateEmail(email); break;
        case 'primaryRole': err = validatePrimaryRole(primaryRole); break;
        case 'password': err = validatePassword(password); break;
        case 'confirmPassword':
          if (password !== confirmPassword) err = 'Passwords do not match.';
          break;
      }
      setErrors((prev) => ({ ...prev, [field]: err || '' }));
    },
    [fullName, phone, email, primaryRole, password, confirmPassword],
  );

  function validate(): boolean {
    const e: Record<string, string> = {};
    
    const fullNameErr = validateFullName(fullName);
    if (fullNameErr) e.fullName = fullNameErr;
    
    const phoneErr = validatePhone(phone);
    if (phoneErr) e.phone = phoneErr;
    
    const emailErr = validateEmail(email);
    if (emailErr) e.email = emailErr;
    
    const roleErr = validatePrimaryRole(primaryRole);
    if (roleErr) e.primaryRole = roleErr;
    
    const passwordErr = validatePassword(password);
    if (passwordErr) e.password = passwordErr;
    
    if (!confirmPassword) e.confirmPassword = 'Please confirm your password';
    else if (password !== confirmPassword) e.confirmPassword = 'Passwords do not match';
    
    if (!termsAccepted) e.terms = 'You must accept the terms.';
    
    setErrors(e);
    setTouched({
      fullName: true,
      phone: true,
      email: true,
      primaryRole: true,
      password: true,
      confirmPassword: true,
      terms: true,
    });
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
          displayName: fullName.trim() || undefined,
          skills: primaryRole ? [primaryRole] : undefined,
          genres: selectedGenres.length ? selectedGenres : undefined,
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
        title="Freelancer Registration"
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
              <Ionicons name="person" size={28} color={Colors.textInverse} />
            </LinearGradient>
            <Text style={styles.heading}>Join as a freelancer</Text>
            <Text style={styles.subheading}>
              Create your profile and start receiving booking requests.
            </Text>
          </View>

          {/* Full Name */}
          <Input
            label="Full name"
            value={fullName}
            onChangeText={setFullName}
            onBlur={() => handleBlur('fullName')}
            placeholder="e.g., John Director"
            autoCapitalize="words"
            leftIcon="person-outline"
            error={touched.fullName ? errors.fullName : undefined}
          />

          {/* Phone Number */}
          <Text style={styles.phoneLabel}>
            Phone <Text style={styles.requiredStar}>*</Text>
          </Text>
          <View style={styles.phoneRow}>
            <View style={styles.prefixContainer}>
              <Text style={styles.prefixText}>+91</Text>
            </View>
            <View style={styles.phoneInputWrapper}>
              <Input
                value={phone}
                onChangeText={(t) => setPhone(t.replace(/\D/g, '').slice(0, 10))}
                onBlur={() => handleBlur('phone')}
                placeholder="98765 43210"
                keyboardType="phone-pad"
                maxLength={10}
                error={touched.phone ? errors.phone : undefined}
              />
            </View>
          </View>

          {/* Email Address */}
          <Input
            label="Email address"
            value={email}
            onChangeText={setEmail}
            onBlur={() => handleBlur('email')}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            leftIcon="mail-outline"
            error={touched.email ? errors.email : undefined}
          />

          {/* Role Picker */}
          <View style={styles.pickerContainer}>
            <Text style={styles.pickerLabel}>
              Role <Text style={styles.requiredStar}>*</Text>
            </Text>
            <TouchableOpacity
              style={[
                styles.pickerButton,
                touched.primaryRole && errors.primaryRole && styles.pickerButtonError,
              ]}
              onPress={() => setShowRolePicker(!showRolePicker)}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.pickerText,
                  !primaryRole && styles.pickerPlaceholder,
                ]}
              >
                {primaryRole || 'Select your role'}
              </Text>
              <Ionicons
                name={showRolePicker ? 'chevron-up' : 'chevron-down'}
                size={20}
                color={Colors.textTertiary}
              />
            </TouchableOpacity>

            {showRolePicker && (
              <View style={styles.pickerDropdown}>
                <ScrollView
                  nestedScrollEnabled
                  showsVerticalScrollIndicator={false}
                >
                  {INDIVIDUAL_SKILL_ROLES.map((opt) => {
                    const n = normalizeSkill(opt);
                    return (
                      <TouchableOpacity
                        key={opt}
                        style={[
                          styles.pickerOptionBtn,
                          n === primaryRole && styles.pickerOptionSelected,
                        ]}
                        onPress={() => {
                          setPrimaryRole(n);
                          setShowRolePicker(false);
                        }}
                        activeOpacity={0.7}
                      >
                        <Text
                          style={[
                            styles.pickerOption,
                            n === primaryRole && styles.pickerOptionTextActive,
                          ]}
                        >
                          {getSkillDisplay(n)}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            )}

            {touched.primaryRole && errors.primaryRole ? (
              <Text style={styles.errorText}>{errors.primaryRole}</Text>
            ) : null}
          </View>

          {/* Genres (multi-select as visible chips like web UI) */}
          <View style={styles.pickerContainer}>
            <Text style={styles.pickerLabel}>
              Genres <Text style={styles.optionalText}>(optional, select any)</Text>
            </Text>
            <ScrollView
              horizontal={false}
              style={styles.genresContainer}
              showsVerticalScrollIndicator={false}
              nestedScrollEnabled
            >
              <View style={styles.genresWrap}>
                {INDIVIDUAL_GENRES.map((g) => {
                  const active = selectedGenres.includes(g);
                  return (
                    <TouchableOpacity
                      key={g}
                      style={[
                        styles.genreChip,
                        active && styles.genreChipActive,
                      ]}
                      onPress={() => {
                        setSelectedGenres((prev) =>
                          prev.includes(g)
                            ? prev.filter((x) => x !== g)
                            : [...prev, g],
                        );
                      }}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[
                          styles.genreChipText,
                          active && styles.genreChipTextActive,
                        ]}
                      >
                        {g}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
          </View>

          {/* Password */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>
              Password <Text style={styles.requiredStar}>*</Text>
            </Text>
            <View style={styles.passwordContainer}>
              <View style={styles.passwordInput}>
                <Ionicons name="lock-closed-outline" size={20} color={Colors.textTertiary} style={styles.passwordIcon} />
                <Input
                  value={password}
                  onChangeText={setPassword}
                  onBlur={() => handleBlur('password')}
                  placeholder="Min 8 characters"
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  error={touched.password ? errors.password : undefined}
                  containerStyle={styles.passwordInputInner}
                />
              </View>
              <TouchableOpacity
                style={styles.passwordToggle}
                onPress={() => setShowPassword(!showPassword)}
                activeOpacity={0.7}
              >
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color={Colors.textTertiary}
                />
              </TouchableOpacity>
            </View>

            {/* Password Strength Indicator */}
            {password.length > 0 && (
              <View style={styles.passwordStrengthContainer}>
                <View style={styles.passwordStrengthBar}>
                  <View
                    style={[
                      styles.passwordStrengthFill,
                      {
                        width: pwStrength.width as any,
                        backgroundColor: pwStrength.color,
                      },
                    ]}
                  />
                </View>
                <Text style={[styles.passwordStrengthText, { color: pwStrength.color }]}>
                  {pwStrength.label}
                </Text>
              </View>
            )}

            {/* Password Requirements */}
            {password.length > 0 && (
              <View style={styles.passwordRequirements}>
                <View style={styles.requirementRow}>
                  <Ionicons
                    name={password.length >= 8 ? 'checkmark-circle' : 'ellipse-outline'}
                    size={14}
                    color={password.length >= 8 ? Colors.success : Colors.textTertiary}
                  />
                  <Text style={styles.requirementText}>At least 8 characters</Text>
                </View>
                <View style={styles.requirementRow}>
                  <Ionicons
                    name={/[A-Z]/.test(password) ? 'checkmark-circle' : 'ellipse-outline'}
                    size={14}
                    color={/[A-Z]/.test(password) ? Colors.success : Colors.textTertiary}
                  />
                  <Text style={styles.requirementText}>1 uppercase letter</Text>
                </View>
                <View style={styles.requirementRow}>
                  <Ionicons
                    name={/[a-z]/.test(password) ? 'checkmark-circle' : 'ellipse-outline'}
                    size={14}
                    color={/[a-z]/.test(password) ? Colors.success : Colors.textTertiary}
                  />
                  <Text style={styles.requirementText}>1 lowercase letter</Text>
                </View>
                <View style={styles.requirementRow}>
                  <Ionicons
                    name={/[0-9]/.test(password) ? 'checkmark-circle' : 'ellipse-outline'}
                    size={14}
                    color={/[0-9]/.test(password) ? Colors.success : Colors.textTertiary}
                  />
                  <Text style={styles.requirementText}>1 number</Text>
                </View>
              </View>
            )}
          </View>

          {/* Confirm Password */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>
              Confirm Password <Text style={styles.requiredStar}>*</Text>
            </Text>
            <View style={styles.passwordContainer}>
              <View style={styles.passwordInput}>
                <Ionicons name="lock-closed-outline" size={20} color={Colors.textTertiary} style={styles.passwordIcon} />
                <Input
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  onBlur={() => handleBlur('confirmPassword')}
                  placeholder="Re-enter password"
                  secureTextEntry={!showConfirmPassword}
                  autoCapitalize="none"
                  error={touched.confirmPassword ? errors.confirmPassword : undefined}
                  containerStyle={styles.passwordInputInner}
                />
              </View>
              <TouchableOpacity
                style={styles.passwordToggle}
                onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                activeOpacity={0.7}
              >
                <Ionicons
                  name={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color={Colors.textTertiary}
                />
              </TouchableOpacity>
            </View>
          </View>

          {/* Terms & Conditions */}
          <TouchableOpacity
            style={styles.termsContainer}
            onPress={() => setTermsAccepted(!termsAccepted)}
            activeOpacity={0.7}
          >
            <View style={[styles.checkbox, termsAccepted && styles.checkboxChecked]}>
              {termsAccepted && (
                <Ionicons name="checkmark" size={16} color={Colors.surface} />
              )}
            </View>
            <Text style={styles.termsText}>
              I agree to the{' '}
              <Text style={styles.termsLink}>Terms of Service</Text>
              {' '}and{' '}
              <Text style={styles.termsLink}>Privacy Policy</Text>
            </Text>
          </TouchableOpacity>
          {errors.terms ? <Text style={styles.errorText}>{errors.terms}</Text> : null}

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
  requiredStar: {
    color: Colors.error,
  },
  inputGroup: {
    marginTop: Spacing.lg,
  },
  inputLabel: {
    ...Typography.captionBold,
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  passwordInput: {
    flex: 1,
  },
  passwordIcon: {
    position: 'absolute',
    left: Spacing.md,
    top: Spacing.lg + 4,
    zIndex: 1,
  },
  passwordInputInner: {
    paddingLeft: Spacing.xxxl,
  },
  passwordToggle: {
    padding: Spacing.md,
    marginLeft: Spacing.xs,
  },
  passwordStrengthContainer: {
    marginTop: Spacing.sm,
  },
  passwordStrengthBar: {
    height: 4,
    backgroundColor: Colors.borderLight,
    borderRadius: 2,
    overflow: 'hidden',
    marginBottom: Spacing.xs,
  },
  passwordStrengthFill: {
    height: '100%',
    borderRadius: 2,
  },
  passwordStrengthText: {
    ...Typography.captionBold,
    fontSize: 11,
  },
  passwordRequirements: {
    marginTop: Spacing.sm,
    gap: Spacing.xs,
  },
  requirementRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  requirementText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontSize: 11,
  },
  termsContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: Spacing.lg,
    gap: Spacing.sm,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  checkboxChecked: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  termsText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    flex: 1,
    lineHeight: 20,
  },
  termsLink: {
    color: Colors.primary,
    fontWeight: '600',
  },
  pickerOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flex: 1,
  },
  pickerButtonError: {
    borderColor: Colors.error,
  },
  submitButton: {
    marginTop: Spacing.xxl,
    ...Shadows.md,
    shadowColor: Colors.primary,
  },
  genresContainer: {
    maxHeight: 160,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadius,
    backgroundColor: Colors.surface,
    padding: Spacing.md,
  },
  genresWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  genreChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Spacing.borderRadius,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  genreChipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  genreChipText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  genreChipTextActive: {
    color: Colors.surface,
    fontWeight: '600',
  },
  optionalText: {
    color: Colors.textTertiary,
    fontWeight: '400',
  },
});
