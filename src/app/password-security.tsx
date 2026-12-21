import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, MaterialCommunityIcons, MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as LocalAuthentication from 'expo-local-authentication';

import { useAppTheme, type AppThemeColors } from '@/context/theme-context';
import { useAppTranslation } from '@/constants/translations';
import { useAuth } from '@/hooks/use-auth';
import { api } from '@/data/services/api';
import { authStorage } from '@/utils/auth-storage';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { supabaseService } from '@/data/services/supabase-service';
import {
  securityStorage,
  type ActiveDeviceSession,
  type PersistedSecurityState,
  type SecuritySettings,
} from '@/utils/security-storage';

type PasswordStrengthLevel = 'weak' | 'medium' | 'strong';

function evaluatePasswordStrength(password: string): PasswordStrengthLevel {
  if (password.length < 8) {
    return 'weak';
  }

  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 11) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (score >= 4) return 'strong';
  if (score >= 2) return 'medium';
  return 'weak';
}

export default function PasswordSecurityScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { t } = useAppTranslation();
  const { user, logout } = useAuth();
  const s = useMemo(() => createStyles(colors), [colors]);

  const [initialSecurity] = useState<PersistedSecurityState>(() => securityStorage.loadInitialSync());
  const [settings, setSettings] = useState<SecuritySettings>(initialSecurity.settings);
  const [devices, setDevices] = useState<ActiveDeviceSession[]>(initialSecurity.devices);
  const securityStateRef = useRef<PersistedSecurityState>(initialSecurity);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [isSavingPassword, setIsSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  const [deviceFeedback, setDeviceFeedback] = useState<string | null>(null);

  const [confirmActionModal, setConfirmActionModal] = useState<
    null | 'signout_current' | 'signout_all' | 'delete_account'
  >(null);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [dangerError, setDangerError] = useState<string | null>(null);

  const [hasBiometricHardware, setHasBiometricHardware] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    const hydrateSecurity = async () => {
      const loaded = await securityStorage.load();
      if (!isMounted) return;
      securityStateRef.current = loaded;
      setSettings(loaded.settings);
      setDevices(loaded.devices);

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
    void hydrateSecurity();
    return () => {
      isMounted = false;
    };
  }, []);

  const persistSecurityUpdate = (partial: Partial<PersistedSecurityState>) => {
    const nextState: PersistedSecurityState = {
      ...securityStateRef.current,
      ...partial,
    };
    securityStateRef.current = nextState;
    void securityStorage.save(nextState);
  };

  const openPinSetupModal = () => {
    setPinInput('');
    setPinError(null);
    setShowPinModal(true);
  };

  const handleSavePin = () => {
    const cleaned = pinInput.trim();
    if (!/^\d{6}$/.test(cleaned)) {
      setPinError(t.security.pinErrSixDigits);
      return;
    }

    const nextSettings: SecuritySettings = {
      ...settings,
      biometricOrPinEnabled: true,
    };
    setSettings(nextSettings);
    persistSecurityUpdate({
      settings: nextSettings,
      securityPin: cleaned,
    });
    if (isSupabaseConfigured && supabase) {
      void supabase.auth.getSession().then(({ data: { session } }) => {
        if (session?.refresh_token) {
          void authStorage.setBiometricRefreshToken(session.refresh_token);
        }
      });
    }
    setShowPinModal(false);
  };

  const handleToggleSetting = (key: keyof SecuritySettings, value: boolean) => {
    if (key === 'biometricOrPinEnabled' && value) {
      openPinSetupModal();
      return;
    }

    if (key === 'biometricOrPinEnabled' && !value) {
      void authStorage.clearBiometricRefreshToken();
    }

    const nextSettings: SecuritySettings = {
      ...settings,
      [key]: value,
    };
    setSettings(nextSettings);
    persistSecurityUpdate({ settings: nextSettings });
  };

  const passwordStrength = useMemo(
    () => (newPassword.length > 0 ? evaluatePasswordStrength(newPassword) : null),
    [newPassword]
  );

  const handleChangePassword = async () => {
    setPasswordError(null);
    setPasswordSuccess(null);

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError(t.security.errAllRequired);
      return;
    }

    if (newPassword.length < 8) {
      setPasswordError(t.security.errMinLength);
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError(t.security.errMismatch);
      return;
    }

    if (newPassword === currentPassword) {
      setPasswordError(t.security.errSameAsOld);
      return;
    }

    setIsSavingPassword(true);
    try {
      if (isSupabaseConfigured && supabase && user?.email) {
        const { error: verifyErr } = await supabase.auth.signInWithPassword({
          email: user.email,
          password: currentPassword,
        });
        if (verifyErr) {
          throw new Error('Password lama yang Anda masukkan salah.');
        }

        const { error: updateErr } = await supabase.auth.updateUser({
          password: newPassword,
        });
        if (updateErr) {
          throw new Error(updateErr.message);
        }
      } else {
        await api.changePassword({
          currentPassword,
          newPassword,
        });
      }

      const refreshed = await securityStorage.load();
      securityStateRef.current = refreshed;

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSuccess(t.security.changeSuccessMsg);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t.common.loadFailedFallback;
      setPasswordError(msg);
    } finally {
      setIsSavingPassword(false);
    }
  };

  const handleSignOutDevice = (device: ActiveDeviceSession) => {
    setDeviceFeedback(null);
    if (device.isCurrent) {
      setConfirmActionModal('signout_current');
      return;
    }

    const remaining = devices.filter((d) => d.id !== device.id);
    setDevices(remaining);
    persistSecurityUpdate({ devices: remaining });
  };

  const handlePressSignOutAll = () => {
    setDeviceFeedback(null);
    const hasOthers = devices.some((d) => !d.isCurrent);
    if (!hasOthers) {
      setDeviceFeedback(t.security.noOtherDevicesMsg);
      return;
    }
    setConfirmActionModal('signout_all');
  };

  const handleConfirmModalAction = async () => {
    if (confirmActionModal === 'signout_all') {
      if (isSupabaseConfigured && supabase) {
        void supabase.auth.signOut({ scope: 'others' }).catch(() => {});
      }
      const onlyCurrent = devices.filter((d) => d.isCurrent);
      setDevices(onlyCurrent);
      persistSecurityUpdate({ devices: onlyCurrent });
      setConfirmActionModal(null);
      setDeviceFeedback(t.security.signOutAllSuccess);
      return;
    }

    if (confirmActionModal === 'signout_current') {
      setConfirmActionModal(null);
      await logout();
      router.replace('/login');
      return;
    }

    if (confirmActionModal === 'delete_account') {
      setIsDeletingAccount(true);
      setDangerError(null);
      try {
        await authStorage.clearBiometricRefreshToken();
        if (isSupabaseConfigured && user?.id) {
          await supabaseService.deleteUserData(user.id);
          await securityStorage.clear();
        } else {
          await api.deleteAccount();
        }
        await logout();
        setConfirmActionModal(null);
        router.replace('/login');
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : t.common.loadFailedFallback;
        setDangerError(msg);
        setConfirmActionModal(null);
      } finally {
        setIsDeletingAccount(false);
      }
    }
  };

  const strengthConfig = useMemo(() => {
    if (!passwordStrength) return null;
    if (passwordStrength === 'strong') {
      return {
        label: t.security.strengthStrong,
        color: colors.primary,
        bars: 3,
      };
    }
    if (passwordStrength === 'medium') {
      return {
        label: t.security.strengthMedium,
        color: colors.accentYellow,
        bars: 2,
      };
    }
    return {
      label: t.security.strengthWeak,
      color: colors.accentRed,
      bars: 1,
    };
  }, [passwordStrength, t, colors]);

  const securityToggles = [
    {
      key: 'biometricOrPinEnabled' as const,
      icon: 'fingerprint' as const,
      title: t.security.biometricTitle,
      subtitle: t.security.biometricSub,
      value: settings.biometricOrPinEnabled,
    },
    {
      key: 'newDeviceLoginAlert' as const,
      icon: 'cellphone-lock' as const,
      title: t.security.newDeviceAlertTitle,
      subtitle: t.security.newDeviceAlertSub,
      value: settings.newDeviceLoginAlert,
    },
  ];

  const getDeviceIconName = (type: ActiveDeviceSession['deviceType']) => {
    if (type === 'desktop') return 'monitor';
    if (type === 'tablet') return 'tablet';
    return 'smartphone';
  };

  return (
    <View style={s.root}>
      <StatusBar barStyle={colors.statusBarStyle} />
      <SafeAreaView edges={['top']} style={s.topSafeArea} />

      <View style={s.headerContainer}>
        <TouchableOpacity
          style={s.backBtn}
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace('/profile');
            }
          }}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityLabel={t.settings.backA11y}
        >
          <Feather name="arrow-left" size={22} color={colors.textBrand} />
        </TouchableOpacity>

        <Text style={s.headerTitle}>{t.security.title}</Text>

        <View style={s.headerRightPlaceholder} />
      </View>

      <ScrollView
        contentContainerStyle={s.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={s.sectionHeader}>{t.security.changePasswordSection}</Text>
        <View style={s.card}>
          <View style={s.formGroup}>
            <Text style={s.inputLabel}>{t.security.currentPasswordLabel}</Text>
            <View style={s.passwordField}>
              <Feather name="lock" size={16} color={colors.textSecondary} />
              <TextInput
                style={s.passwordInput}
                value={currentPassword}
                onChangeText={(val) => {
                  setCurrentPassword(val);
                  setPasswordError(null);
                  setPasswordSuccess(null);
                }}
                placeholder={t.security.currentPasswordPlaceholder}
                placeholderTextColor={colors.textMuted}
                secureTextEntry={!showCurrentPassword}
                autoCapitalize="none"
              />
              <TouchableOpacity
                onPress={() => setShowCurrentPassword((v) => !v)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Feather
                  name={showCurrentPassword ? 'eye-off' : 'eye'}
                  size={18}
                  color={colors.textSecondary}
                />
              </TouchableOpacity>
            </View>
          </View>

          <View style={s.formGroup}>
            <Text style={s.inputLabel}>{t.security.newPasswordLabel}</Text>
            <View style={s.passwordField}>
              <Feather name="key" size={16} color={colors.textSecondary} />
              <TextInput
                style={s.passwordInput}
                value={newPassword}
                onChangeText={(val) => {
                  setNewPassword(val);
                  setPasswordError(null);
                  setPasswordSuccess(null);
                }}
                placeholder={t.security.newPasswordPlaceholder}
                placeholderTextColor={colors.textMuted}
                secureTextEntry={!showNewPassword}
                autoCapitalize="none"
              />
              <TouchableOpacity
                onPress={() => setShowNewPassword((v) => !v)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Feather
                  name={showNewPassword ? 'eye-off' : 'eye'}
                  size={18}
                  color={colors.textSecondary}
                />
              </TouchableOpacity>
            </View>

            {strengthConfig && (
              <View style={s.strengthWrap}>
                <View style={s.strengthBarsRow}>
                  {[1, 2, 3].map((step) => (
                    <View
                      key={step}
                      style={[
                        s.strengthBar,
                        {
                          backgroundColor:
                            step <= strengthConfig.bars ? strengthConfig.color : colors.border,
                        },
                      ]}
                    />
                  ))}
                </View>
                <Text style={s.strengthText}>
                  {t.security.strengthLabel}{' '}
                  <Text style={{ color: strengthConfig.color, fontWeight: '800' }}>
                    {strengthConfig.label}
                  </Text>
                </Text>
              </View>
            )}
          </View>

          <View style={s.formGroup}>
            <Text style={s.inputLabel}>{t.security.confirmPasswordLabel}</Text>
            <View style={s.passwordField}>
              <Feather name="check-circle" size={16} color={colors.textSecondary} />
              <TextInput
                style={s.passwordInput}
                value={confirmPassword}
                onChangeText={(val) => {
                  setConfirmPassword(val);
                  setPasswordError(null);
                  setPasswordSuccess(null);
                }}
                placeholder={t.security.confirmPasswordPlaceholder}
                placeholderTextColor={colors.textMuted}
                secureTextEntry={!showConfirmPassword}
                autoCapitalize="none"
              />
              <TouchableOpacity
                onPress={() => setShowConfirmPassword((v) => !v)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Feather
                  name={showConfirmPassword ? 'eye-off' : 'eye'}
                  size={18}
                  color={colors.textSecondary}
                />
              </TouchableOpacity>
            </View>
          </View>

          {passwordError && (
            <View style={s.errorBanner}>
              <MaterialIcons name="error-outline" size={17} color={colors.accentRed} />
              <Text style={s.errorBannerText}>{passwordError}</Text>
            </View>
          )}

          {passwordSuccess && (
            <View style={s.successBanner}>
              <MaterialIcons name="check-circle-outline" size={17} color={colors.primary} />
              <Text style={s.successBannerText}>{passwordSuccess}</Text>
            </View>
          )}

          <TouchableOpacity
            style={[s.primaryBtn, isSavingPassword && { opacity: 0.7 }]}
            activeOpacity={0.85}
            onPress={() => void handleChangePassword()}
            disabled={isSavingPassword}
          >
            {isSavingPassword ? (
              <View style={s.btnLoadingRow}>
                <ActivityIndicator size="small" color="#ffffff" />
                <Text style={s.primaryBtnText}>{t.security.savingBtn}</Text>
              </View>
            ) : (
              <Text style={s.primaryBtnText}>{t.security.saveBtn}</Text>
            )}
          </TouchableOpacity>
        </View>

        <Text style={s.sectionHeader}>{t.security.securitySettingsSection}</Text>
        <View style={s.groupCard}>
          {securityToggles.map((item, idx) => (
            <View key={item.key} style={idx > 0 ? s.divider : undefined}>
              <View style={s.settingRow}>
                <View style={s.itemLeft}>
                  <View style={s.iconWrap}>
                    <MaterialCommunityIcons
                      name={item.icon}
                      size={20}
                      color={item.value ? colors.primary : colors.textMuted}
                    />
                  </View>
                  <View style={s.textCol}>
                    <Text style={s.settingTitle}>{item.title}</Text>
                    <Text style={s.settingSubtitle}>{item.subtitle}</Text>
                  </View>
                </View>

                <Switch
                  value={item.value}
                  onValueChange={(val) => handleToggleSetting(item.key, val)}
                  trackColor={{ false: colors.border, true: colors.primary }}
                  thumbColor="#ffffff"
                  ios_backgroundColor={colors.border}
                />
              </View>

              {item.key === 'biometricOrPinEnabled' && item.value && (
                <View style={s.biometricMetaRow}>
                  <Text style={s.activeSettingNote}>
                    {hasBiometricHardware
                      ? t.security.biometricReadyNote
                      : t.security.biometricPinOnlyNote}
                  </Text>
                  <TouchableOpacity
                    style={s.changePinChip}
                    activeOpacity={0.75}
                    onPress={openPinSetupModal}
                  >
                    <Text style={s.changePinChipText}>{t.security.changePinBtn}</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          ))}
        </View>

        <Text style={s.sectionHeader}>{t.security.activeDevicesSection}</Text>
        <View style={s.groupCard}>
          {devices.map((device, idx) => (
            <View key={device.id} style={[s.deviceRow, idx > 0 && s.divider]}>
              <View style={s.deviceTopRow}>
                <View style={s.iconWrap}>
                  <Feather
                    name={getDeviceIconName(device.deviceType)}
                    size={18}
                    color={device.isCurrent ? colors.primary : colors.textSecondary}
                  />
                </View>
                <View style={s.textCol}>
                  <View style={s.deviceTitleRow}>
                    <Text style={s.settingTitle} numberOfLines={1}>
                      {device.deviceName}
                    </Text>
                    {device.isCurrent && (
                      <View style={s.currentBadge}>
                        <Text style={s.currentBadgeText}>{t.security.thisDeviceBadge}</Text>
                      </View>
                    )}
                  </View>
                  <Text style={s.settingSubtitle}>
                    {device.location} • {device.lastActive}
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                style={s.deviceLogoutBtn}
                activeOpacity={0.75}
                onPress={() => handleSignOutDevice(device)}
              >
                <Feather name="log-out" size={14} color={colors.accentRed} />
                <Text style={s.deviceLogoutText}>{t.security.signOutDeviceBtn}</Text>
              </TouchableOpacity>
            </View>
          ))}

          <View style={s.divider} />

          <TouchableOpacity
            style={s.signOutAllBtn}
            activeOpacity={0.75}
            onPress={handlePressSignOutAll}
          >
            <MaterialIcons name="devices" size={18} color={colors.textBrand} />
            <Text style={s.signOutAllText}>{t.security.signOutAllBtn}</Text>
          </TouchableOpacity>
        </View>

        {deviceFeedback && (
          <View style={s.successBanner}>
            <MaterialIcons name="info-outline" size={17} color={colors.primary} />
            <Text style={s.successBannerText}>{deviceFeedback}</Text>
          </View>
        )}

        <Text style={[s.sectionHeader, { color: colors.accentRed }]}>
          {t.security.dangerZoneSection}
        </Text>
        <View style={s.dangerCard}>
          <View style={s.dangerHeader}>
            <Feather name="alert-triangle" size={20} color={colors.accentRed} />
            <Text style={s.dangerTitle}>{t.security.dangerZoneTitle}</Text>
          </View>
          <Text style={s.dangerDesc}>{t.security.dangerZoneDesc}</Text>

          {dangerError && (
            <View style={[s.errorBanner, { marginBottom: 12 }]}>
              <MaterialIcons name="error-outline" size={17} color={colors.accentRed} />
              <Text style={s.errorBannerText}>{dangerError}</Text>
            </View>
          )}

          <TouchableOpacity
            style={s.dangerBtn}
            activeOpacity={0.85}
            onPress={() => {
              setDangerError(null);
              setConfirmActionModal('delete_account');
            }}
          >
            <Feather name="trash-2" size={16} color="#ffffff" />
            <Text style={s.dangerBtnText}>{t.security.deleteAccountBtn}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <Modal
        visible={showPinModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPinModal(false)}
      >
        <Pressable style={s.modalBackdrop} onPress={() => setShowPinModal(false)}>
          <Pressable style={s.modalCard} onPress={(e) => e.stopPropagation()}>
            <View style={s.modalHeader}>
              <View style={s.modalTitleRow}>
                <MaterialCommunityIcons name="fingerprint" size={20} color={colors.textBrand} />
                <Text style={s.modalTitle}>{t.security.setupPinTitle}</Text>
              </View>
              <TouchableOpacity onPress={() => setShowPinModal(false)}>
                <Feather name="x" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={s.modalDesc}>{t.security.setupPinDesc}</Text>

            <View style={s.formGroup}>
              <Text style={s.inputLabel}>{t.security.pinInputLabel}</Text>
              <View style={s.passwordField}>
                <Feather name="hash" size={16} color={colors.textSecondary} />
                <TextInput
                  style={s.passwordInput}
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
                />
              </View>
            </View>

            {pinError && (
              <View style={s.errorBanner}>
                <MaterialIcons name="error-outline" size={17} color={colors.accentRed} />
                <Text style={s.errorBannerText}>{pinError}</Text>
              </View>
            )}

            <View style={s.modalActions}>
              <TouchableOpacity
                style={s.modalCancelBtn}
                onPress={() => setShowPinModal(false)}
              >
                <Text style={s.modalCancelText}>{t.common.cancel}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.modalConfirmBtn} onPress={handleSavePin}>
                <Text style={s.modalConfirmText}>{t.common.save}</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={confirmActionModal !== null}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!isDeletingAccount) setConfirmActionModal(null);
        }}
      >
        <Pressable
          style={s.modalBackdrop}
          onPress={() => {
            if (!isDeletingAccount) setConfirmActionModal(null);
          }}
        >
          <Pressable style={s.modalCard} onPress={(e) => e.stopPropagation()}>
            <View style={s.modalHeader}>
              <View style={s.modalTitleRow}>
                <Feather
                  name={confirmActionModal === 'signout_all' ? 'log-out' : 'alert-triangle'}
                  size={20}
                  color={
                    confirmActionModal === 'signout_all' ? colors.textBrand : colors.accentRed
                  }
                />
                <Text style={s.modalTitle}>
                  {confirmActionModal === 'delete_account'
                    ? t.security.deleteConfirmTitle
                    : confirmActionModal === 'signout_current'
                      ? t.security.signOutCurrentTitle
                      : t.security.signOutAllTitle}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => !isDeletingAccount && setConfirmActionModal(null)}
                disabled={isDeletingAccount}
              >
                <Feather name="x" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={s.modalDesc}>
              {confirmActionModal === 'delete_account'
                ? t.security.deleteConfirmDesc
                : confirmActionModal === 'signout_current'
                  ? t.security.signOutCurrentMsg
                  : t.security.signOutAllMsg}
            </Text>

            <View style={s.modalActions}>
              <TouchableOpacity
                style={s.modalCancelBtn}
                onPress={() => setConfirmActionModal(null)}
                disabled={isDeletingAccount}
              >
                <Text style={s.modalCancelText}>{t.common.cancel}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  s.modalConfirmBtn,
                  confirmActionModal !== 'signout_all' && { backgroundColor: colors.accentRed },
                  isDeletingAccount && { opacity: 0.7 },
                ]}
                onPress={() => void handleConfirmModalAction()}
                disabled={isDeletingAccount}
              >
                {isDeletingAccount ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={s.modalConfirmText}>
                    {confirmActionModal === 'delete_account'
                      ? t.security.deleteConfirmAction
                      : confirmActionModal === 'signout_current'
                        ? t.security.signOutDeviceBtn
                        : t.security.signOutAllBtn}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function createStyles(C: AppThemeColors) {
  return StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: C.background,
    },
    topSafeArea: {
      backgroundColor: C.background,
    },
    headerContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingTop: Platform.OS === 'web' ? 24 : Platform.OS === 'android' ? 14 : 10,
      paddingBottom: 14,
      borderBottomWidth: 1,
      borderBottomColor: C.borderLight,
      backgroundColor: C.background,
    },
    backBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: C.surface,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: C.borderLight,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.04,
      shadowRadius: 3,
      elevation: 1,
    },
    headerTitle: {
      fontSize: 17,
      fontWeight: '800',
      color: C.textPrimary,
      letterSpacing: -0.3,
    },
    headerRightPlaceholder: {
      width: 40,
    },
    scrollContent: {
      paddingHorizontal: 16,
      paddingTop: 16,
      paddingBottom: 40,
      gap: 12,
    },
    sectionHeader: {
      fontSize: 12,
      fontWeight: '700',
      color: C.textMuted,
      letterSpacing: 0.5,
      paddingLeft: 4,
      marginTop: 4,
    },
    card: {
      backgroundColor: C.surface,
      borderRadius: 22,
      padding: 16,
      borderWidth: 1,
      borderColor: C.borderLight,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.04,
      shadowRadius: 6,
      elevation: 1.5,
      gap: 12,
    },
    groupCard: {
      backgroundColor: C.surface,
      borderRadius: 22,
      paddingHorizontal: 16,
      paddingVertical: 4,
      borderWidth: 1,
      borderColor: C.borderLight,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.04,
      shadowRadius: 6,
      elevation: 1.5,
    },
    formGroup: {
      gap: 6,
    },
    inputLabel: {
      fontSize: 12,
      fontWeight: '700',
      color: C.textSubtle,
    },
    passwordField: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      borderWidth: 1,
      borderColor: C.border,
      backgroundColor: C.surfaceMuted,
      borderRadius: 12,
      paddingHorizontal: 12,
      height: 44,
    },
    passwordInput: {
      flex: 1,
      fontSize: 13,
      color: C.textPrimary,
      paddingVertical: 0,
    },
    strengthWrap: {
      gap: 5,
      marginTop: 2,
    },
    strengthBarsRow: {
      flexDirection: 'row',
      gap: 6,
    },
    strengthBar: {
      flex: 1,
      height: 4,
      borderRadius: 2,
    },
    strengthText: {
      fontSize: 11,
      color: C.textSecondary,
    },
    errorBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: C.tagRedBg,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
    },
    errorBannerText: {
      flex: 1,
      fontSize: 12,
      fontWeight: '600',
      color: C.tagRedText,
    },
    successBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: C.primarySoftBg,
      borderWidth: 1,
      borderColor: C.primarySoftBorder,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
    },
    successBannerText: {
      flex: 1,
      fontSize: 12,
      fontWeight: '600',
      color: C.textBrand,
    },
    primaryBtn: {
      backgroundColor: C.primary,
      borderRadius: 14,
      paddingVertical: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    btnLoadingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    primaryBtnText: {
      color: '#ffffff',
      fontSize: 14,
      fontWeight: '700',
    },
    settingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 14,
      gap: 12,
    },
    divider: {
      borderTopWidth: 1,
      borderTopColor: C.borderLight,
    },
    itemLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      flex: 1,
    },
    iconWrap: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: C.primarySoftBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    textCol: {
      flex: 1,
      gap: 2,
    },
    settingTitle: {
      fontSize: 14,
      fontWeight: '700',
      color: C.textHeading,
      letterSpacing: -0.2,
    },
    settingSubtitle: {
      fontSize: 11,
      color: C.textSecondary,
      lineHeight: 16,
    },
    deviceRow: {
      paddingVertical: 14,
      gap: 10,
    },
    deviceTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    deviceTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      flexWrap: 'wrap',
    },
    currentBadge: {
      backgroundColor: C.primarySoftBg,
      borderWidth: 1,
      borderColor: C.primarySoftBorder,
      borderRadius: 99,
      paddingHorizontal: 8,
      paddingVertical: 2,
    },
    currentBadgeText: {
      fontSize: 10,
      fontWeight: '700',
      color: C.textBrand,
    },
    deviceLogoutBtn: {
      alignSelf: 'flex-start',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginLeft: 48,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 10,
      backgroundColor: C.tagRedBg,
    },
    deviceLogoutText: {
      fontSize: 12,
      fontWeight: '700',
      color: C.accentRed,
    },
    signOutAllBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingVertical: 14,
    },
    signOutAllText: {
      fontSize: 13,
      fontWeight: '700',
      color: C.textBrand,
    },
    dangerCard: {
      backgroundColor: C.surface,
      borderRadius: 22,
      padding: 16,
      borderWidth: 1,
      borderColor: C.accentRed,
      gap: 10,
    },
    dangerHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    dangerTitle: {
      fontSize: 15,
      fontWeight: '800',
      color: C.accentRed,
    },
    dangerDesc: {
      fontSize: 12,
      color: C.textSecondary,
      lineHeight: 18,
    },
    dangerBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: C.accentRed,
      borderRadius: 14,
      paddingVertical: 12,
      marginTop: 4,
    },
    dangerBtnText: {
      color: '#ffffff',
      fontSize: 14,
      fontWeight: '700',
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: C.modalBackdrop,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 20,
    },
    modalCard: {
      width: '100%',
      maxWidth: 400,
      backgroundColor: C.surface,
      borderRadius: 24,
      padding: 20,
      gap: 14,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.15,
      shadowRadius: 12,
      elevation: 8,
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
      flex: 1,
    },
    modalTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: C.textPrimary,
    },
    modalDesc: {
      fontSize: 13,
      color: C.textSecondary,
      lineHeight: 19,
    },
    modalActions: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 4,
    },
    modalCancelBtn: {
      flex: 1,
      paddingVertical: 11,
      borderRadius: 12,
      backgroundColor: C.surfaceAlt,
      alignItems: 'center',
    },
    modalCancelText: {
      fontSize: 13,
      fontWeight: '700',
      color: C.textSubtle,
    },
    modalConfirmBtn: {
      flex: 1.3,
      paddingVertical: 11,
      borderRadius: 12,
      backgroundColor: C.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalConfirmText: {
      fontSize: 13,
      fontWeight: '700',
      color: '#ffffff',
    },
    activeSettingNote: {
      fontSize: 11,
      fontWeight: '600',
      color: C.textBrand,
      marginLeft: 48,
      marginBottom: 10,
      lineHeight: 16,
    },
    biometricMetaRow: {
      marginBottom: 12,
      gap: 6,
    },
    changePinChip: {
      alignSelf: 'flex-start',
      marginLeft: 48,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 8,
      backgroundColor: C.primarySoftBg,
      borderWidth: 1,
      borderColor: C.primarySoftBorder,
    },
    changePinChipText: {
      fontSize: 11,
      fontWeight: '700',
      color: C.textBrand,
    },
  });
}
