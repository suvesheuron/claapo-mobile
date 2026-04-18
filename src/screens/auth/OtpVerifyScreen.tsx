import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useToast } from '../../contexts/ToastContext';
import { Colors, Typography, Spacing, Shadows } from '../../theme';
import { verifyOtp, sendOtp } from '../../api/endpoints/auth';
import { updateCompanyProfile, updateIndividualProfile, updateVendorProfile } from '../../api/endpoints/profile';
import { useAuthStore } from '../../stores/authStore';
import Button from '../../components/ui/Button';
import Header from '../../components/ui/Header';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import type { AuthStackParamList } from '../../types/navigation';

type NavProp = NativeStackNavigationProp<AuthStackParamList, 'OtpVerify'>;
type RoutePropType = RouteProp<AuthStackParamList, 'OtpVerify'>;

const OTP_LENGTH = 6;
const RESEND_COOLDOWN = 30;

export default function OtpVerifyScreen() {
  const navigation = useNavigation<NavProp>();
  const route = useRoute<RoutePropType>();
  const toast = useToast();
  const phone = route.params?.phone ?? '';
  const setSession = useAuthStore((s) => s.setSession);
  const registrationRole = route.params?.registrationRole;
  const profileSetup = route.params?.profileSetup;

  const [otp, setOtp] = useState<string[]>(Array(OTP_LENGTH).fill(''));
  const [loading, setLoading] = useState(false);
  const [resendTimer, setResendTimer] = useState(RESEND_COOLDOWN);
  const inputRefs = useRef<(TextInput | null)[]>([]);

  if (!phone) {
    navigation.navigate('ForgotPassword');
    return null;
  }

  // Mask phone: +91****3210
  const maskedPhone =
    phone.length > 4
      ? `${phone.slice(0, 3)}${'*'.repeat(phone.length - 7)}${phone.slice(-4)}`
      : phone;

  // Countdown timer for resend
  useEffect(() => {
    if (resendTimer <= 0) return;
    const interval = setInterval(() => {
      setResendTimer((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [resendTimer]);

  const handleChange = useCallback(
    (text: string, index: number) => {
      // Only allow digits
      const digit = text.replace(/\D/g, '').slice(-1);
      const newOtp = [...otp];
      newOtp[index] = digit;
      setOtp(newOtp);

      // Auto focus next
      if (digit && index < OTP_LENGTH - 1) {
        inputRefs.current[index + 1]?.focus();
      }

      // Auto submit when all digits filled
      if (digit && index === OTP_LENGTH - 1) {
        const fullOtp = newOtp.join('');
        if (fullOtp.length === OTP_LENGTH) {
          handleVerify(fullOtp);
        }
      }
    },
    [otp],
  );

  const handleKeyPress = useCallback(
    (key: string, index: number) => {
      if (key === 'Backspace' && !otp[index] && index > 0) {
        inputRefs.current[index - 1]?.focus();
        const newOtp = [...otp];
        newOtp[index - 1] = '';
        setOtp(newOtp);
      }
    },
    [otp],
  );

  async function handleVerify(otpCode?: string) {
    const code = otpCode || otp.join('');
    if (code.length !== OTP_LENGTH) {
      toast.show({
        type: 'error',
        text1: 'Invalid OTP',
        text2: 'Please enter all 6 digits',
      });
      return;
    }

    setLoading(true);
    try {
      const res = await verifyOtp(phone, code);
      setSession(res.accessToken, res.refreshToken);

      // Persist onboarding fields collected during registration (skills/companyType/vendorType).
      if (route.params?.type === 'registration' && registrationRole && profileSetup) {
        try {
          if (registrationRole === 'individual') {
            await updateIndividualProfile({
              skills: profileSetup.skills,
              genre: profileSetup.genre,
            });
          } else if (registrationRole === 'company') {
            await updateCompanyProfile({
              companyType: profileSetup.companyType,
            });
          } else if (registrationRole === 'vendor') {
            await updateVendorProfile({
              vendorType: profileSetup.vendorType,
            });
          }
        } catch (err: any) {
          toast.show({
            type: 'error',
            text1: 'Profile Setup',
            text2: err?.payload?.message || err?.message || 'Failed to save registration details.',
          });
        }
      }

      toast.show({
        type: 'success',
        text1: 'Verified',
        text2: 'Phone number verified successfully',
      });
      // Navigation handled automatically by RootNavigator
    } catch (err: any) {
      const message =
        err?.payload?.message || err?.message || 'OTP verification failed';
      toast.show({ type: 'error', text1: 'Error', text2: message });
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    if (resendTimer > 0) return;
    try {
      await sendOtp(phone);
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
        title="Verify OTP"
        showBack
        onBack={() => navigation.goBack()}
      />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.content}>
          {/* Decorative Background */}
          <View style={styles.backgroundDecoration}>
            <View style={[styles.circle, styles.circle1]} />
            <View style={[styles.circle, styles.circle2]} />
          </View>

          {/* Icon */}
          <View style={styles.iconContainer}>
            <LinearGradient
              colors={Colors.gradients.primary}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.iconGradient}
            >
              <Ionicons name="shield-checkmark" size={32} color={Colors.textInverse} />
            </LinearGradient>
          </View>

          <Text style={styles.heading}>Verify Your Phone</Text>
          <Text style={styles.subheading}>
            Enter the 6-digit code sent to{'\n'}
            <Text style={styles.phoneHighlight}>{maskedPhone}</Text>
          </Text>

          {/* OTP Inputs */}
          <View style={styles.otpRow}>
            {otp.map((digit, index) => (
              <TextInput
                key={index}
                ref={(ref) => {
                  inputRefs.current[index] = ref;
                }}
                style={[
                  styles.otpInput,
                  digit ? styles.otpInputFilled : undefined,
                ]}
                value={digit}
                onChangeText={(text) => handleChange(text, index)}
                onKeyPress={({ nativeEvent }) =>
                  handleKeyPress(nativeEvent.key, index)
                }
                keyboardType="number-pad"
                maxLength={1}
                selectTextOnFocus
                autoFocus={index === 0}
              />
            ))}
          </View>

          {/* Resend */}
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

          {/* Verify Button */}
          <Button
            title="Verify"
            onPress={() => handleVerify()}
            loading={loading}
            disabled={otp.join('').length !== OTP_LENGTH}
            fullWidth
            size="lg"
            style={styles.verifyButton}
          />
        </View>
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
  content: {
    flex: 1,
    paddingHorizontal: Spacing.screenPadding,
    paddingTop: 40,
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
  iconContainer: {
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  iconGradient: {
    width: 72,
    height: 72,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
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
    lineHeight: 24,
  },
  phoneHighlight: {
    ...Typography.bodyBold,
    color: Colors.text,
  },
  otpRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.xxxl,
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
    marginBottom: Spacing.xxxl,
  },
  resendTimer: {
    ...Typography.caption,
    color: Colors.textTertiary,
  },
  resendLink: {
    ...Typography.bodyBold,
    color: Colors.primary,
  },
  verifyButton: {
    marginTop: Spacing.xl,
    ...Shadows.md,
    shadowColor: Colors.primary,
  },
});
