import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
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
import { sendOtp } from '../../api/endpoints/auth';
import { api } from '../../api/client';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Header from '../../components/ui/Header';
import type { AuthStackParamList } from '../../types/navigation';

type NavProp = NativeStackNavigationProp<AuthStackParamList, 'ForgotPassword'>;

const OTP_LENGTH = 6;
const RESEND_COOLDOWN = 30;

export default function ForgotPasswordScreen() {
  const navigation = useNavigation<NavProp>();
  const toast = useToast();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState<string[]>(Array(OTP_LENGTH).fill(''));
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const otpRefs = useRef<(TextInput | null)[]>([]);

  // Resend countdown
  useEffect(() => {
    if (resendTimer <= 0) return;
    const interval = setInterval(() => {
      setResendTimer((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [resendTimer]);

  // Step 1: Send OTP
  async function handleSendOtp() {
    if (!phone.trim() || !/^\d{10}$/.test(phone.trim())) {
      setErrors({ phone: 'Enter a valid 10-digit phone number' });
      return;
    }
    setErrors({});
    setLoading(true);
    try {
      await sendOtp(`+91${phone.trim()}`);
      setResendTimer(RESEND_COOLDOWN);
      setStep(2);
      toast.show({
        type: 'success',
        text1: 'OTP Sent',
        text2: 'Enter the code sent to your phone',
      });
    } catch (err: any) {
      const message =
        err?.payload?.message || err?.message || 'Failed to send OTP';
      toast.show({ type: 'error', text1: 'Error', text2: message });
    } finally {
      setLoading(false);
    }
  }

  // Step 2: Verify OTP
  const handleOtpChange = useCallback(
    (text: string, index: number) => {
      const digit = text.replace(/\D/g, '').slice(-1);
      const newOtp = [...otp];
      newOtp[index] = digit;
      setOtp(newOtp);

      if (digit && index < OTP_LENGTH - 1) {
        otpRefs.current[index + 1]?.focus();
      }

      if (digit && index === OTP_LENGTH - 1) {
        const code = newOtp.join('');
        if (code.length === OTP_LENGTH) {
          handleVerifyOtp(code);
        }
      }
    },
    [otp],
  );

  const handleOtpKeyPress = useCallback(
    (key: string, index: number) => {
      if (key === 'Backspace' && !otp[index] && index > 0) {
        otpRefs.current[index - 1]?.focus();
        const newOtp = [...otp];
        newOtp[index - 1] = '';
        setOtp(newOtp);
      }
    },
    [otp],
  );

  async function handleVerifyOtp(otpCode?: string) {
    const code = otpCode || otp.join('');
    if (code.length !== OTP_LENGTH) {
      toast.show({
        type: 'error',
        text1: 'Invalid OTP',
        text2: 'Please enter all 6 digits',
      });
      return;
    }
    // For forgot password, we just move to step 3
    // The OTP will be sent along with the reset request
    setStep(3);
  }

  // Step 3: Reset password
  async function handleResetPassword() {
    const e: Record<string, string> = {};
    if (!newPassword) e.newPassword = 'Password is required';
    else if (newPassword.length < 8) e.newPassword = 'Password must be at least 8 characters';
    if (!confirmPassword) e.confirmPassword = 'Please confirm your password';
    else if (newPassword !== confirmPassword) e.confirmPassword = 'Passwords do not match';
    setErrors(e);
    if (Object.keys(e).length > 0) return;

    setLoading(true);
    try {
      await api.post('/auth/reset-password', {
        phone: `+91${phone.trim()}`,
        otp: otp.join(''),
        newPassword,
      });
      toast.show({
        type: 'success',
        text1: 'Password Reset',
        text2: 'You can now login with your new password',
      });
      navigation.navigate('Login');
    } catch (err: any) {
      const message =
        err?.payload?.message || err?.message || 'Failed to reset password';
      toast.show({ type: 'error', text1: 'Error', text2: message });
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    if (resendTimer > 0) return;
    try {
      await sendOtp(`+91${phone.trim()}`);
      setResendTimer(RESEND_COOLDOWN);
      toast.show({
        type: 'success',
        text1: 'OTP Sent',
        text2: 'A new OTP has been sent to your phone',
      });
    } catch (err: any) {
      const message =
        err?.payload?.message || err?.message || 'Failed to resend OTP';
      toast.show({ type: 'error', text1: 'Error', text2: message });
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <Header
        title="Forgot Password"
        showBack
        onBack={() => {
          if (step > 1) {
            setStep((step - 1) as 1 | 2);
          } else {
            navigation.goBack();
          }
        }}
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
          {/* Progress indicator */}
          <View style={styles.progressRow}>
            {[1, 2, 3].map((s) => (
              <View
                key={s}
                style={[
                  styles.progressDot,
                  s <= step ? styles.progressDotActive : undefined,
                ]}
              />
            ))}
          </View>

          {/* Step 1: Phone */}
          {step === 1 && (
            <View>
              <Text style={styles.heading}>Reset Password</Text>
              <Text style={styles.subheading}>
                Enter your registered phone number to receive an OTP
              </Text>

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

              <Button
                title="Send OTP"
                onPress={handleSendOtp}
                loading={loading}
                fullWidth
                size="lg"
              />
            </View>
          )}

          {/* Step 2: OTP */}
          {step === 2 && (
            <View>
              <Text style={styles.heading}>Enter OTP</Text>
              <Text style={styles.subheading}>
                Enter the 6-digit code sent to +91****{phone.slice(-4)}
              </Text>

              <View style={styles.otpRow}>
                {otp.map((digit, index) => (
                  <TextInput
                    key={index}
                    ref={(ref) => {
                      otpRefs.current[index] = ref;
                    }}
                    style={[
                      styles.otpInput,
                      digit ? styles.otpInputFilled : undefined,
                    ]}
                    value={digit}
                    onChangeText={(text) => handleOtpChange(text, index)}
                    onKeyPress={({ nativeEvent }) =>
                      handleOtpKeyPress(nativeEvent.key, index)
                    }
                    keyboardType="number-pad"
                    maxLength={1}
                    selectTextOnFocus
                    autoFocus={index === 0}
                  />
                ))}
              </View>

              <View style={styles.resendContainer}>
                {resendTimer > 0 ? (
                  <Text style={styles.resendTimer}>
                    Resend OTP in {resendTimer}s
                  </Text>
                ) : (
                  <TouchableOpacity onPress={handleResend}>
                    <Text style={styles.resendLink}>Resend OTP</Text>
                  </TouchableOpacity>
                )}
              </View>

              <Button
                title="Verify OTP"
                onPress={() => handleVerifyOtp()}
                loading={loading}
                disabled={otp.join('').length !== OTP_LENGTH}
                fullWidth
                size="lg"
              />
            </View>
          )}

          {/* Step 3: New Password */}
          {step === 3 && (
            <View>
              <Text style={styles.heading}>New Password</Text>
              <Text style={styles.subheading}>
                Create a strong new password for your account
              </Text>

              <Input
                label="New Password"
                value={newPassword}
                onChangeText={setNewPassword}
                placeholder="Min 8 characters"
                secureTextEntry
                leftIcon="lock-closed-outline"
                error={errors.newPassword}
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

              <Button
                title="Reset Password"
                onPress={handleResetPassword}
                loading={loading}
                fullWidth
                size="lg"
              />
            </View>
          )}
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
  progressRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.xxxl,
  },
  progressDot: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border,
  },
  progressDotActive: {
    backgroundColor: Colors.primary,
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
    marginBottom: Spacing.xxl,
    lineHeight: 24,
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
  otpRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.lg,
    marginBottom: Spacing.xxl,
  },
  otpInput: {
    width: 48,
    height: 56,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadius,
    backgroundColor: Colors.surface,
    textAlign: 'center',
    fontSize: 22,
    fontWeight: '700',
    color: Colors.text,
    ...Shadows.sm,
  },
  otpInputFilled: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight,
  },
  resendContainer: {
    alignItems: 'center',
    marginBottom: Spacing.xxl,
  },
  resendTimer: {
    ...Typography.caption,
    color: Colors.textTertiary,
  },
  resendLink: {
    ...Typography.bodyBold,
    color: Colors.primary,
  },
});
