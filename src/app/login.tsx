import { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  Modal,
  Pressable,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  MaterialIcons,
  MaterialCommunityIcons,
  Ionicons,
  Feather,
} from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import * as LocalAuthentication from 'expo-local-authentication';
import { useAuth } from '@/hooks/use-auth';
import { useAppTheme, type AppThemeColors } from '@/context/theme-context';
import { useAppTranslation } from '@/constants/translations';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { securityStorage } from '@/utils/security-storage';

export default function LoginScreen() {
  const router = useRouter();
  const { colors, isDark } = useAppTheme();
  const s = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const {
    login,
    register,
    loginWithGoogle,
    loginWithQuickAccess,
    isSupabaseEnabled,
  } = useAuth();
  const { t } = useAppTranslation();

  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [hasBiometricHardware, setHasBiometricHardware] = useState(false);
  const [storedPin, setStoredPin] = useState('123456');

  const [showPinModal, setShowPinModal] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [isVerifyingPin, setIsVerifyingPin] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let isMounted = true;

      const loadSecurityConfig = async () => {
        const secState = await securityStorage.load();
        if (!isMounted) return;
        setBiometricEnabled(secState.settings.biometricOrPinEnabled);
        setStoredPin(secState.securityPin || '123456');
        setRememberMe(secState.rememberEmail);
        if (secState.rememberEmail && secState.quickLoginEmail) {
          setEmail((prev) => prev || secState.quickLoginEmail);
        }

        if (Platform.OS !== 'web') {
          try {
            const [hasHw, enrolled] = await Promise.all([
              LocalAuthentication.hasHardwareAsync(),
              LocalAuthentication.isEnrolledAsync(),
            ]);
            if (isMounted) {
              setHasBiometricHardware(hasHw && enrolled);
            }
          } catch {
            if (isMounted) setHasBiometricHardware(false);
          }
        }
      };

      void loadSecurityConfig();

      return () => {
        isMounted = false;
      };
    }, [])
  );

  const switchMode = (nextMode: 'login' | 'signup') => {
    setMode(nextMode);
    setErrorMessage(null);
    setInfoMessage(null);
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  const handleToggleRememberMe = async () => {
    const next = !rememberMe;
    setRememberMe(next);
    const secState = await securityStorage.load();
    await securityStorage.save({
      ...secState,
      rememberEmail: next,
      quickLoginEmail: next ? email.trim().toLowerCase() : '',
    });
  };

  const handleForgotPassword = async () => {
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail) {
      setErrorMessage('Masukkan alamat email terlebih dahulu untuk reset kata sandi.');
      return;
    }

    setErrorMessage(null);
    setInfoMessage(null);

    if (isSupabaseConfigured && supabase) {
      setIsLoading(true);
      try {
        const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail);
        if (error) {
          setErrorMessage(error.message);
        } else {
          setInfoMessage(`Tautan reset kata sandi telah dikirim ke ${trimmedEmail}.`);
        }
      } catch (err: unknown) {
        setErrorMessage(
          err instanceof Error ? err.message : 'Gagal mengirim email reset kata sandi.'
        );
      } finally {
        setIsLoading(false);
      }
      return;
    }

    const msg = 'Reset kata sandi otomatis tersedia setelah Supabase dikonfigurasi di .env.local.';
    if (Platform.OS === 'web') {
      setInfoMessage(msg);
    } else {
      Alert.alert('Lupa Kata Sandi', msg);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMessage(null);
    setInfoMessage(null);
    setIsLoading(true);
    try {
      const res = await loginWithGoogle();
      if (res.cancelled) {
        return;
      }

      if (res.success) {
        if (Platform.OS !== 'web') {
          router.replace('/');
        }
      } else {
        setErrorMessage(res.error ?? 'Gagal masuk dengan Google.');
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal masuk dengan Google.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSocialPress = (provider: 'Google' | 'Apple') => {
    if (provider === 'Google') {
      void handleGoogleLogin();
      return;
    }
    const msg = isSupabaseEnabled
      ? `Login dengan ${provider} belum diaktifkan. Aktifkan provider ${provider} di Supabase Dashboard > Authentication > Providers.`
      : `Login dengan ${provider} membutuhkan konfigurasi Supabase Auth di .env.`;
    if (Platform.OS === 'web') {
      setInfoMessage(msg);
    } else {
      Alert.alert(`Masuk dengan ${provider}`, msg);
    }
  };

  const handleShowTerms = () => {
    const msg =
      'Dengan mendaftar di FreshG, data stok bahan, daftar belanja, dan preferensi Anda disimpan aman untuk kebutuhan aplikasi dapur Anda.';
    if (Platform.OS === 'web') {
      setInfoMessage(msg);
    } else {
      Alert.alert('Ketentuan & Kebijakan Privasi', msg);
    }
  };

  const handleSubmit = async () => {
    const trimmedEmail = email.trim();

    if (mode === 'signup') {
      if (!fullName.trim()) {
        setErrorMessage('Silakan masukkan nama lengkap Anda.');
        return;
      }
      if (!trimmedEmail || !password) {
        setErrorMessage('Silakan masukkan email dan kata sandi.');
        return;
      }
      if (password.length < 6) {
        setErrorMessage('Kata sandi minimal 6 karakter.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMessage('Konfirmasi kata sandi tidak cocok.');
        return;
      }
      if (!acceptedTerms) {
        setErrorMessage('Setujui Ketentuan Layanan & Kebijakan Privasi terlebih dahulu.');
        return;
      }

      setIsLoading(true);
      setErrorMessage(null);
      setInfoMessage(null);

      const res = await register({ name: fullName.trim(), email: trimmedEmail, password });
      setIsLoading(false);

      if (res.success) {
        if (res.needsEmailConfirmation) {
          setInfoMessage(
            res.message ?? 'Akun dibuat. Cek email Anda untuk verifikasi sebelum masuk.'
          );
          setMode('login');
          setConfirmPassword('');
        } else {
          router.replace('/');
        }
      } else {
        setErrorMessage(res.error ?? 'Pendaftaran gagal. Silakan coba lagi.');
      }
      return;
    }

    if (!trimmedEmail || !password) {
      setErrorMessage('Silakan masukkan email dan kata sandi.');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    setInfoMessage(null);

    const result = await login({ email: trimmedEmail, password });
    setIsLoading(false);

    if (result.success) {
      const secState = await securityStorage.load();
      await securityStorage.save({
        ...secState,
        rememberEmail: rememberMe,
        quickLoginEmail: rememberMe ? trimmedEmail.toLowerCase() : '',
      });
      router.replace('/');
    } else {
      setErrorMessage(result.error ?? 'Login gagal. Periksa kembali email dan kata sandi Anda.');
    }
  };

  const handlePressQuickLogin = async () => {
    setErrorMessage(null);
    setInfoMessage(null);

    if (Platform.OS !== 'web' && hasBiometricHardware) {
      try {
        const authResult = await LocalAuthentication.authenticateAsync({
          promptMessage: t.security.biometricPromptMsg,
          fallbackLabel: t.security.biometricFallbackLabel,
          disableDeviceFallback: false,
        });

        if (authResult.success) {
          setIsLoading(true);
          const loginRes = await loginWithQuickAccess();
          setIsLoading(false);
          if (loginRes.success) {
            router.replace('/');
          } else {
            setErrorMessage(loginRes.error ?? t.common.loadFailedFallback);
          }
          return;
        }
      } catch {
        // Fall through to PIN modal
      }
    }

    setPinInput('');
    setPinError(null);
    setShowPinModal(true);
  };

  const handleVerifyPinLogin = async () => {
    if (pinInput.trim() !== storedPin) {
      setPinError(t.security.quickLoginPinInvalid);
      return;
    }

    setIsVerifyingPin(true);
    setPinError(null);
    const loginRes = await loginWithQuickAccess();
    setIsVerifyingPin(false);

    if (loginRes.success) {
      setShowPinModal(false);
      router.replace('/');
    } else {
      setPinError(loginRes.error ?? t.common.loadFailedFallback);
    }
  };

  const isSignup = mode === 'signup';

  return (
    <SafeAreaView style={s.safeArea} edges={['top', 'bottom']}>
      <StatusBar barStyle={colors.statusBarStyle} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={s.keyboardView}
      >
        <ScrollView
          contentContainerStyle={s.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={s.topContent}>

            <View style={s.headerSection}>
              <Text style={s.title}>
                {isSignup ? 'Buat Akun Baru' : 'Selamat Datang Kembali!'}
              </Text>
              <Text style={s.subtitle}>
                {isSignup
                  ? 'Kelola stok bahan segar tanpa mubazir.'
                  : 'Masuk untuk pantau kesegaran bahan dapurmu.'}
              </Text>
            </View>

            {errorMessage && (
              <View style={s.errorBanner}>
                <MaterialIcons name="error-outline" size={18} color={colors.error} />
                <Text style={s.errorBannerText}>{errorMessage}</Text>
              </View>
            )}

            {infoMessage && (
              <View style={s.infoBanner}>
                <MaterialIcons name="check-circle-outline" size={18} color={colors.primary} />
                <Text style={s.infoBannerText}>{infoMessage}</Text>
              </View>
            )}

            <View style={s.inputsStack}>
              {isSignup && (
                <View style={s.pillInputWrap}>
                  <Ionicons
                    name="person"
                    size={19}
                    color={colors.primary}
                    style={s.leadingIcon}
                  />
                  <TextInput
                    style={s.pillInput}
                    placeholder="Nama Lengkap"
                    placeholderTextColor={colors.textMuted}
                    value={fullName}
                    onChangeText={setFullName}
                    autoCapitalize="words"
                    autoComplete="name"
                    editable={!isLoading}
                  />
                </View>
              )}

              <View style={s.pillInputWrap}>
                <Ionicons
                  name="mail"
                  size={19}
                  color={colors.primary}
                  style={s.leadingIcon}
                />
                <TextInput
                  style={s.pillInput}
                  placeholder="Alamat Email"
                  placeholderTextColor={colors.textMuted}
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  autoComplete="email"
                  editable={!isLoading}
                />
              </View>

              <View style={s.pillInputWrap}>
                <Ionicons
                  name="lock-closed"
                  size={19}
                  color={colors.primary}
                  style={s.leadingIcon}
                />
                <TextInput
                  style={s.pillInput}
                  placeholder="Kata Sandi"
                  placeholderTextColor={colors.textMuted}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  editable={!isLoading}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword((prev) => !prev)}
                  style={s.eyeBtn}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityLabel={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                >
                  <Ionicons
                    name={showPassword ? 'eye-outline' : 'eye-off-outline'}
                    size={20}
                    color={colors.textMuted}
                  />
                </TouchableOpacity>
              </View>

              {isSignup && (
                <View style={s.pillInputWrap}>
                  <Ionicons
                    name="lock-closed"
                    size={19}
                    color={colors.primary}
                    style={s.leadingIcon}
                  />
                  <TextInput
                    style={s.pillInput}
                    placeholder="Konfirmasi Kata Sandi"
                    placeholderTextColor={colors.textMuted}
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    secureTextEntry={!showConfirmPassword}
                    autoCapitalize="none"
                    editable={!isLoading}
                  />
                  <TouchableOpacity
                    onPress={() => setShowConfirmPassword((prev) => !prev)}
                    style={s.eyeBtn}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    accessibilityLabel={
                      showConfirmPassword
                        ? 'Sembunyikan konfirmasi kata sandi'
                        : 'Tampilkan konfirmasi kata sandi'
                    }
                  >
                    <Ionicons
                      name={showConfirmPassword ? 'eye-outline' : 'eye-off-outline'}
                      size={20}
                      color={colors.textMuted}
                    />
                  </TouchableOpacity>
                </View>
              )}
            </View>

            {isSignup ? (
              <View style={s.termsRow}>
                <TouchableOpacity
                  style={[s.checkbox, acceptedTerms && s.checkboxChecked]}
                  onPress={() => setAcceptedTerms((prev) => !prev)}
                  activeOpacity={0.7}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: acceptedTerms }}
                >
                  {acceptedTerms && <Ionicons name="checkmark" size={14} color="#ffffff" />}
                </TouchableOpacity>
                <Text style={s.termsText}>
                  Saya menyetujui{' '}
                  <Text style={s.termsLink} onPress={handleShowTerms}>
                    Ketentuan Layanan
                  </Text>{' '}
                  &amp;{' '}
                  <Text style={s.termsLink} onPress={handleShowTerms}>
                    Kebijakan Privasi
                  </Text>
                </Text>
              </View>
            ) : (
              <View style={s.optionsRow}>
                <TouchableOpacity
                  style={s.rememberBtn}
                  onPress={() => void handleToggleRememberMe()}
                  activeOpacity={0.7}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: rememberMe }}
                >
                  <View style={[s.checkbox, rememberMe && s.checkboxChecked]}>
                    {rememberMe && <Ionicons name="checkmark" size={14} color="#ffffff" />}
                  </View>
                  <Text style={s.rememberText}>Ingat Saya</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => void handleForgotPassword()}
                  activeOpacity={0.7}
                  disabled={isLoading}
                >
                  <Text style={s.forgotText}>Lupa Kata Sandi?</Text>
                </TouchableOpacity>
              </View>
            )}

            <TouchableOpacity
              style={[s.primaryBtn, isLoading && s.primaryBtnDisabled]}
              onPress={() => void handleSubmit()}
              activeOpacity={0.85}
              disabled={isLoading}
            >
              {isLoading ? (
                <ActivityIndicator color="#ffffff" size="small" />
              ) : (
                <Text style={s.primaryBtnText}>{isSignup ? 'Daftar' : 'Masuk'}</Text>
              )}
            </TouchableOpacity>

            <View style={s.dividerRow}>
              <View style={s.dividerLine} />
              <Text style={s.dividerText}>atau</Text>
              <View style={s.dividerLine} />
            </View>

            <View style={s.socialRow}>
              <TouchableOpacity
                style={s.socialCircle}
                onPress={() => handleSocialPress('Google')}
                activeOpacity={0.75}
                disabled={isLoading}
                accessibilityRole="button"
                accessibilityLabel="Masuk dengan Google"
              >
                <Ionicons name="logo-google" size={22} color={colors.textPrimary} />
              </TouchableOpacity>

              <TouchableOpacity
                style={s.socialCircle}
                onPress={() => handleSocialPress('Apple')}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel="Masuk dengan Apple"
              >
                <Ionicons name="logo-apple" size={23} color={colors.textPrimary} />
              </TouchableOpacity>

              {!isSignup && biometricEnabled && (
                <TouchableOpacity
                  style={[s.socialCircle, s.biometricCircle]}
                  onPress={() => void handlePressQuickLogin()}
                  activeOpacity={0.75}
                  disabled={isLoading}
                  accessibilityRole="button"
                  accessibilityLabel={t.security.quickLoginBtn}
                >
                  <MaterialCommunityIcons name="fingerprint" size={24} color={colors.primary} />
                </TouchableOpacity>
              )}
            </View>
          </View>

          <View style={s.footerRow}>
            <Text style={s.footerPrompt}>
              {isSignup ? 'Sudah punya akun?' : 'Belum punya akun?'}{' '}
            </Text>
            <TouchableOpacity
              onPress={() => switchMode(isSignup ? 'login' : 'signup')}
              activeOpacity={0.7}
              disabled={isLoading}
            >
              <Text style={s.footerLink}>{isSignup ? 'Masuk' : 'Daftar'}</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        visible={showPinModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!isVerifyingPin) setShowPinModal(false);
        }}
      >
        <Pressable
          style={s.modalBackdrop}
          onPress={() => {
            if (!isVerifyingPin) setShowPinModal(false);
          }}
        >
          <Pressable style={s.modalCard} onPress={(e) => e.stopPropagation()}>
            <View style={s.modalHeader}>
              <View style={s.modalTitleRow}>
                <MaterialCommunityIcons name="fingerprint" size={22} color={colors.primary} />
                <Text style={s.modalTitle}>{t.security.quickLoginPinTitle}</Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  if (!isVerifyingPin) setShowPinModal(false);
                }}
                disabled={isVerifyingPin}
              >
                <Feather name="x" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={s.modalDesc}>{t.security.quickLoginPinDesc}</Text>

            <View style={s.pillInputWrap}>
              <Feather name="hash" size={18} color={colors.primary} style={s.leadingIcon} />
              <TextInput
                style={s.pillInput}
                value={pinInput}
                onChangeText={(val) => {
                  setPinInput(val.replace(/[^0-9]/g, '').slice(0, 6));
                  setPinError(null);
                }}
                placeholder={t.security.pinInputPlaceholder}
                placeholderTextColor={colors.textMuted}
                keyboardType="number-pad"
                maxLength={6}
                secureTextEntry
                autoFocus
              />
            </View>

            {pinError && (
              <View style={s.errorBanner}>
                <MaterialIcons name="error-outline" size={18} color={colors.error} />
                <Text style={s.errorBannerText}>{pinError}</Text>
              </View>
            )}

            <View style={s.modalActions}>
              <TouchableOpacity
                style={s.modalCancelBtn}
                onPress={() => setShowPinModal(false)}
                disabled={isVerifyingPin}
              >
                <Text style={s.modalCancelText}>{t.common.cancel}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.modalConfirmBtn, isVerifyingPin && { opacity: 0.7 }]}
                onPress={() => void handleVerifyPinLogin()}
                disabled={isVerifyingPin}
              >
                {isVerifyingPin ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={s.modalConfirmText}>{t.security.otpVerifyBtn}</Text>
                )}
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

function createStyles(colors: AppThemeColors, isDark: boolean) {
  return StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.background,
    },
    keyboardView: {
      flex: 1,
    },
    scrollContent: {
      flexGrow: 1,
      justifyContent: 'space-between',
      paddingHorizontal: 24,
      paddingTop: 12,
      paddingBottom: 24,
    },
    topContent: {
      flexShrink: 0,
    },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      minHeight: 40,
      marginBottom: 28,
    },
    backBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    brandPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 999,
      backgroundColor: colors.primarySoftBg,
      borderWidth: 1,
      borderColor: colors.primarySoftBorder,
    },
    brandPillText: {
      fontSize: 14,
      fontWeight: '800',
      color: colors.textBrand,
      letterSpacing: -0.2,
    },
    statusBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    statusDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
    },
    statusBadgeText: {
      fontSize: 11,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    headerSection: {
      marginBottom: 28,
    },
    title: {
      fontSize: 28,
      fontWeight: '800',
      color: colors.textPrimary,
      letterSpacing: -0.5,
      marginBottom: 8,
    },
    subtitle: {
      fontSize: 14,
      color: colors.textSecondary,
      lineHeight: 20,
    },
    errorBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: colors.errorBg,
      paddingHorizontal: 14,
      paddingVertical: 11,
      borderRadius: 14,
      marginBottom: 16,
    },
    errorBannerText: {
      flex: 1,
      fontSize: 13,
      color: colors.error,
      fontWeight: '500',
      lineHeight: 18,
    },
    infoBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: colors.primarySoftBg,
      borderWidth: 1,
      borderColor: colors.primarySoftBorder,
      paddingHorizontal: 14,
      paddingVertical: 11,
      borderRadius: 14,
      marginBottom: 16,
    },
    infoBannerText: {
      flex: 1,
      fontSize: 13,
      color: colors.textBrand,
      fontWeight: '500',
      lineHeight: 18,
    },
    inputsStack: {
      gap: 14,
    },
    pillInputWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: isDark ? colors.surfaceAlt : colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 999,
      paddingHorizontal: 18,
      height: 56,
    },
    leadingIcon: {
      marginRight: 12,
    },
    pillInput: {
      flex: 1,
      fontSize: 15,
      color: colors.textPrimary,
      paddingVertical: 0,
    },
    eyeBtn: {
      paddingLeft: 8,
    },
    optionsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 16,
      marginBottom: 24,
      paddingHorizontal: 4,
    },
    rememberBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
    },
    checkbox: {
      width: 20,
      height: 20,
      borderRadius: 6,
      borderWidth: 1.5,
      borderColor: colors.borderInput,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkboxChecked: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    rememberText: {
      fontSize: 13,
      color: colors.textSecondary,
      fontWeight: '500',
    },
    forgotText: {
      fontSize: 13,
      color: colors.textBrand,
      fontWeight: '600',
    },
    termsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      marginTop: 16,
      marginBottom: 24,
      paddingHorizontal: 4,
    },
    termsText: {
      flex: 1,
      fontSize: 13,
      color: colors.textSecondary,
      lineHeight: 19,
    },
    termsLink: {
      color: colors.primary,
      fontWeight: '600',
    },
    primaryBtn: {
      height: 56,
      borderRadius: 999,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    primaryBtnDisabled: {
      opacity: 0.7,
    },
    primaryBtnText: {
      fontSize: 16,
      fontWeight: '700',
      color: '#ffffff',
      letterSpacing: 0.2,
    },
    demoLinkBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
      marginTop: 12,
      paddingVertical: 6,
    },
    demoLinkText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.primary,
    },
    dividerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      marginTop: 28,
      marginBottom: 22,
    },
    dividerLine: {
      flex: 1,
      height: 1,
      backgroundColor: colors.border,
    },
    dividerText: {
      fontSize: 13,
      color: colors.textMuted,
      fontWeight: '500',
    },
    socialRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 18,
    },
    socialCircle: {
      width: 54,
      height: 54,
      borderRadius: 27,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.primarySoftBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    biometricCircle: {
      backgroundColor: colors.primarySoftBg,
      borderColor: colors.primary,
    },
    footerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingTop: 28,
    },
    footerPrompt: {
      fontSize: 14,
      color: colors.textSecondary,
    },
    footerLink: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.primary,
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: colors.modalBackdrop,
      justifyContent: 'center',
      alignItems: 'center',
      padding: 24,
    },
    modalCard: {
      width: '100%',
      backgroundColor: colors.surface,
      borderRadius: 22,
      padding: 20,
      gap: 14,
      borderWidth: 1,
      borderColor: colors.border,
    },
    modalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    modalTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    modalTitle: {
      fontSize: 17,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    modalDesc: {
      fontSize: 13,
      color: colors.textSecondary,
      lineHeight: 19,
    },
    modalActions: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 4,
    },
    modalCancelBtn: {
      flex: 1,
      paddingVertical: 12,
      borderRadius: 999,
      backgroundColor: colors.surfaceAlt,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalCancelText: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.textSubtle,
    },
    modalConfirmBtn: {
      flex: 1,
      paddingVertical: 12,
      borderRadius: 999,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalConfirmText: {
      fontSize: 14,
      fontWeight: '700',
      color: '#ffffff',
    },
  });
}
