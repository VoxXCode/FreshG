import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  Alert,
  Platform,
  Modal,
  Pressable,
  TextInput,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Feather, MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';
import { BottomTabInset } from '@/constants/theme';
import { useUserProfile } from '@/hooks/use-user-profile';
import { useAuth } from '@/hooks/use-auth';
import { useIngredients } from '@/hooks/use-ingredients';
import { formatRupiah } from '@/utils/format';
import { useAppTheme, type AppThemeColors } from '@/context/theme-context';
import { useAppTranslation } from '@/constants/translations';
import { DEFAULT_AVATAR_URL } from '@/types/user';
import { LoadingStateView, ErrorStateView } from '@/components/ui/api-state-view';
import { OfflineBanner } from '@/components/ui/offline-banner';
import { useNetworkStatus, setSimulatedOffline } from '@/hooks/use-network-status';
import { setSimulatedError, getSimulatedError } from '@/data/services/api';

type SimOption = 'normal' | 'offline' | '500' | '404' | 'timeout' | 'empty';

const AVATAR_PRESETS = [
  'https://lh3.googleusercontent.com/aida-public/AB6AXuADK4UOhZTZhdZSX974xercr3HyIPVmjdioeRC0jmokUu-jAVWyw6d_5n3MF4xa59BQi-w7DsWSZPIJNO41n0NhbFz9PTwKPIHD0ZAkr6hVT9woFxAukPtFJXnt6pECRrClQ0BUUfqbo9K6JJCYkjgC4SlgRpP4s6PpmGvmVymoNEK3WQTIRlucAXktoQVXCut1eyrDk-z-82tX0cqADvgkIJZFNBZQn2hUxn-juneH7_Y0T4hxy52o',
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&q=80',
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=400&q=80',
];

export default function ProfileScreen() {
  const router = useRouter();
  const { user: authUser, updateProfile, logout } = useAuth();
  const { data: ingredients } = useIngredients();
  const totalActiveStockValue = useMemo(() => {
    return (ingredients ?? [])
      .filter((item) => item.status === 'active')
      .reduce(
        (sum, item) =>
          sum + (typeof item.price === 'number' && Number.isFinite(item.price) ? item.price : 0),
        0
      );
  }, [ingredients]);
  const { data: apiUser, loading, isRetrying, error, refetch } = useUserProfile();
  const { isDark, colors, toggleTheme } = useAppTheme();
  const { language: selectedLanguage, toggleLanguage, t } = useAppTranslation();
  const s = useMemo(() => createStyles(colors), [colors]);
  const user = authUser ?? apiUser;

  const [showSimModal, setShowSimModal] = useState(false);
  const [showAboutModal, setShowAboutModal] = useState(false);
  const [showEditProfileModal, setShowEditProfileModal] = useState(false);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editAvatarUrl, setEditAvatarUrl] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const { simulatedOffline } = useNetworkStatus();
  const [activeSim, setActiveSim] = useState<SimOption>(() => {
    if (simulatedOffline) return 'offline';
    const err = getSimulatedError();
    if (err !== 'none') return err;
    return 'normal';
  });

  const handleSelectSim = (sim: SimOption) => {
    setActiveSim(sim);
    if (sim === 'offline') {
      setSimulatedOffline(true);
      setSimulatedError('none');
    } else {
      setSimulatedOffline(false);
      setSimulatedError(sim === 'normal' ? 'none' : sim);
    }
  };

  const handleLogout = () => {
    const performLogout = async () => {
      await logout();
      router.replace('/login');
    };

    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm(t.profile.logoutWebConfirm)) {
        void performLogout();
      }
    } else {
      Alert.alert(
        t.profile.logoutTitle,
        t.profile.logoutConfirm,
        [
          { text: t.common.cancel, style: 'cancel' },
          { text: t.profile.logOut, style: 'destructive', onPress: () => void performLogout() },
        ]
      );
    }
  };

  if (loading && !isRetrying && !user) {
    return (
      <View style={[s.root, s.centerContent]}>
        <LoadingStateView />
      </View>
    );
  }

  if (error && !user) {
    return (
      <View style={[s.root, s.centerContent, { paddingHorizontal: 16 }]}>
        <ErrorStateView error={error} onRetry={refetch} />
      </View>
    );
  }

  const avatarUrl = user?.avatarUrl || DEFAULT_AVATAR_URL;
  const displayName = user?.name || 'Ronald Richards';
  const displayEmail = user?.email || 'ronaldrichards@gmail.com';

  const openEditProfile = () => {
    setEditName(displayName);
    setEditEmail(displayEmail);
    setEditAvatarUrl(avatarUrl);
    setShowEditProfileModal(true);
  };

  const handleSaveProfile = async () => {
    if (!editName.trim()) {
      Alert.alert(t.profile.emptyNameTitle, t.profile.emptyNameMsg);
      return;
    }

    setIsSavingProfile(true);
    try {
      await updateProfile({
        name: editName.trim(),
        email: editEmail.trim() || displayEmail,
        avatarUrl: editAvatarUrl.trim() || avatarUrl,
      });
      setShowEditProfileModal(false);
    } finally {
      setIsSavingProfile(false);
    }
  };

  return (
    <View style={s.root}>
      <StatusBar barStyle={colors.statusBarStyle} />
      <SafeAreaView edges={['top']} style={s.topSafeArea} />

      <View style={s.headerContainer}>
        <Text style={s.headerTitle}>{t.profile.title}</Text>
      </View>

      <OfflineBanner onRetryAll={refetch} />

      <ScrollView
        contentContainerStyle={[s.scrollContent, { paddingBottom: BottomTabInset + 44 }]}
        showsVerticalScrollIndicator={false}
      >
        <TouchableOpacity
          style={s.profileCard}
          activeOpacity={0.82}
          onPress={openEditProfile}
          accessibilityLabel={t.profile.manageProfile}
        >
          <Image
            source={{ uri: avatarUrl }}
            style={s.avatar}
            contentFit="cover"
          />
          <View style={s.profileTextCol}>
            <Text style={s.userName} numberOfLines={1}>
              {displayName}
            </Text>
            <Text style={s.userEmail} numberOfLines={1}>
              {displayEmail}
            </Text>
          </View>
          <View style={s.editBadge}>
            <Feather name="edit-2" size={14} color={colors.textBrand} />
          </View>
        </TouchableOpacity>

        <View style={s.section}>
          <Text style={s.sectionTitle}>{t.profile.accountSection}</Text>
          <View style={s.groupCard}>
            <TouchableOpacity
              style={s.itemRow}
              activeOpacity={0.7}
              onPress={openEditProfile}
            >
              <View style={s.itemLeft}>
                <Feather name="user" size={19} color={colors.textSubtle} style={s.itemIcon} />
                <Text style={s.itemLabel}>{t.profile.manageProfile}</Text>
              </View>
              <Feather name="chevron-right" size={18} color={colors.textMuted} />
            </TouchableOpacity>

            <View style={s.divider} />

            <Pressable
              style={({ pressed }) => [
                s.itemRow,
                pressed && { opacity: 0.72, backgroundColor: colors.surfaceAlt },
              ]}
              android_ripple={{ color: colors.borderLight }}
              onPress={() => router.push('/password-security')}
              accessibilityRole="button"
              accessibilityLabel={t.profile.passwordSecurity}
            >
              <View style={s.itemLeft}>
                <Feather name="lock" size={19} color={colors.textSubtle} style={s.itemIcon} />
                <Text style={s.itemLabel}>{t.profile.passwordSecurity}</Text>
              </View>
              <Feather name="chevron-right" size={18} color={colors.textMuted} />
            </Pressable>

            <View style={s.divider} />

            <TouchableOpacity
              style={s.itemRow}
              activeOpacity={0.7}
              onPress={() => router.push('/setting-notifikasi')}
            >
              <View style={s.itemLeft}>
                <Feather name="bell" size={19} color={colors.textSubtle} style={s.itemIcon} />
                <Text style={s.itemLabel}>{t.profile.notifications}</Text>
              </View>
              <Feather name="chevron-right" size={18} color={colors.textMuted} />
            </TouchableOpacity>

            <View style={s.divider} />

            <TouchableOpacity
              style={s.itemRow}
              activeOpacity={0.7}
              onPress={toggleLanguage}
            >
              <View style={s.itemLeft}>
                <Feather name="globe" size={19} color={colors.textSubtle} style={s.itemIcon} />
                <Text style={s.itemLabel}>{t.profile.language}</Text>
              </View>
              <View style={s.itemRight}>
                <Text style={s.itemValueText}>{selectedLanguage}</Text>
                <Feather name="chevron-right" size={18} color={colors.textMuted} />
              </View>
            </TouchableOpacity>
          </View>
        </View>

        <View style={s.section}>
          <Text style={s.sectionTitle}>{t.profile.preferencesSection}</Text>
          <View style={s.groupCard}>
            <TouchableOpacity
              style={s.itemRow}
              activeOpacity={0.7}
              onPress={() => router.push('/rekap-keuangan' as any)}
            >
              <View style={s.itemLeft}>
                <Feather name="pie-chart" size={19} color={colors.textSubtle} style={s.itemIcon} />
                <Text style={s.itemLabel}>Rekap Keuangan</Text>
              </View>
              <View style={s.itemRight}>
                {totalActiveStockValue > 0 && (
                  <Text style={s.itemValueText}>{formatRupiah(totalActiveStockValue)}</Text>
                )}
                <Feather name="chevron-right" size={18} color={colors.textMuted} />
              </View>
            </TouchableOpacity>

            <View style={s.divider} />

            <TouchableOpacity
              style={s.itemRow}
              activeOpacity={0.7}
              onPress={() => setShowAboutModal(true)}
            >
              <View style={s.itemLeft}>
                <Feather name="info" size={19} color={colors.textSubtle} style={s.itemIcon} />
                <Text style={s.itemLabel}>{t.profile.aboutUs}</Text>
              </View>
              <Feather name="chevron-right" size={18} color={colors.textMuted} />
            </TouchableOpacity>

            <View style={s.divider} />

            <TouchableOpacity
              style={s.itemRow}
              activeOpacity={0.7}
              onPress={toggleTheme}
              accessibilityLabel={t.profile.theme}
            >
              <View style={s.itemLeft}>
                <Feather name={isDark ? 'moon' : 'sun'} size={19} color={colors.textSubtle} style={s.itemIcon} />
                <Text style={s.itemLabel}>{t.profile.theme}</Text>
              </View>
              <View style={s.itemRight}>
                <Text style={s.itemValueText}>{isDark ? t.profile.themeDark : t.profile.themeLight}</Text>
                <Feather name="chevron-right" size={18} color={colors.textMuted} />
              </View>
            </TouchableOpacity>

            <View style={s.divider} />

            <TouchableOpacity
              style={s.itemRow}
              activeOpacity={0.7}
              onPress={() => router.push('/lokasi')}
            >
              <View style={s.itemLeft}>
                <Feather name="map-pin" size={19} color={colors.textSubtle} style={s.itemIcon} />
                <Text style={s.itemLabel}>{t.profile.location}</Text>
              </View>
              <View style={s.itemRight}>
                <Feather name="chevron-right" size={18} color={colors.textMuted} />
              </View>
            </TouchableOpacity>
          </View>
        </View>

        <View style={s.section}>
          <Text style={s.sectionTitle}>{t.profile.supportSection}</Text>
          <View style={s.groupCard}>
            <TouchableOpacity
              style={s.itemRow}
              activeOpacity={0.7}
              onPress={() => Alert.alert(t.profile.helpCenter, t.profile.helpCenterMsg)}
            >
              <View style={s.itemLeft}>
                <Feather name="help-circle" size={19} color={colors.textSubtle} style={s.itemIcon} />
                <Text style={s.itemLabel}>{t.profile.helpCenter}</Text>
              </View>
              <Feather name="chevron-right" size={18} color={colors.textMuted} />
            </TouchableOpacity>

            <View style={s.divider} />

            <TouchableOpacity
              style={s.itemRow}
              activeOpacity={0.7}
              onPress={() => router.push('/sensor')}
            >
              <View style={s.itemLeft}>
                <Feather name="cpu" size={19} color={colors.textSubtle} style={s.itemIcon} />
                <Text style={s.itemLabel}>{t.profile.deviceSensors}</Text>
              </View>
              <View style={s.itemRight}>
                <Feather name="chevron-right" size={18} color={colors.textMuted} />
              </View>
            </TouchableOpacity>

            <View style={s.divider} />

            <TouchableOpacity
              style={s.itemRow}
              activeOpacity={0.7}
              onPress={() => setShowSimModal(true)}
            >
              <View style={s.itemLeft}>
                <Feather name="sliders" size={19} color={colors.textSubtle} style={s.itemIcon} />
                <Text style={s.itemLabel}>{t.profile.simulation}</Text>
              </View>
              <View style={s.itemRight}>
                <Feather name="chevron-right" size={18} color={colors.textMuted} />
              </View>
            </TouchableOpacity>

            <View style={s.divider} />

            <TouchableOpacity
              style={s.itemRow}
              activeOpacity={0.7}
              onPress={handleLogout}
            >
              <View style={s.itemLeft}>
                <Feather name="log-out" size={19} color={colors.accentRed} style={s.itemIcon} />
                <Text style={[s.itemLabel, { color: colors.accentRed, fontWeight: '700' }]}>{t.profile.logOut}</Text>
              </View>
              <Feather name="chevron-right" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          </View>
        </View>

        <Text style={s.buildFooterText}>{t.profile.footerVersion}</Text>
      </ScrollView>

      <Modal
        visible={showSimModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowSimModal(false)}
      >
        <Pressable style={s.modalBackdrop} onPress={() => setShowSimModal(false)}>
          <Pressable style={s.modalCard} onPress={e => e.stopPropagation()}>
            <View style={s.modalHeader}>
              <View style={s.modalHeaderTitleRow}>
                <MaterialIcons name="science" size={22} color={colors.textBrand} />
                <Text style={s.modalTitle}>{t.profile.simModalTitle}</Text>
              </View>
              <TouchableOpacity onPress={() => setShowSimModal(false)}>
                <Feather name="x" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={s.modalSubtext}>
              {t.profile.simModalSub}
            </Text>

            <View style={s.simList}>
              {[
                { id: 'normal', ...t.profile.simOptions.normal },
                { id: 'offline', ...t.profile.simOptions.offline },
                { id: '500', ...t.profile.simOptions.err500 },
                { id: 'timeout', ...t.profile.simOptions.timeout },
                { id: 'empty', ...t.profile.simOptions.empty },
              ].map(opt => (
                <TouchableOpacity
                  key={opt.id}
                  style={[s.simOptionItem, activeSim === opt.id && s.simOptionItemActive]}
                  onPress={() => {
                    handleSelectSim(opt.id as SimOption);
                    setShowSimModal(false);
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[s.simOptionTitle, activeSim === opt.id && s.simOptionTitleActive]}>
                      {opt.label}
                    </Text>
                    <Text style={s.simOptionDesc}>{opt.desc}</Text>
                  </View>
                  <MaterialIcons
                    name={activeSim === opt.id ? 'radio-button-checked' : 'radio-button-unchecked'}
                    size={22}
                    color={activeSim === opt.id ? colors.textBrand : colors.textMuted}
                  />
                </TouchableOpacity>
              ))}
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={showAboutModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAboutModal(false)}
      >
        <Pressable style={s.modalBackdrop} onPress={() => setShowAboutModal(false)}>
          <Pressable style={s.modalCard} onPress={e => e.stopPropagation()}>
            <View style={s.modalHeader}>
              <View style={s.modalHeaderTitleRow}>
                <MaterialCommunityIcons name="leaf" size={22} color={colors.textBrand} />
                <Text style={s.modalTitle}>{t.profile.aboutModalTitle}</Text>
              </View>
              <TouchableOpacity onPress={() => setShowAboutModal(false)}>
                <Feather name="x" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={s.aboutText}>
              {t.profile.aboutParagraph1}
            </Text>
            <Text style={[s.aboutText, { marginTop: 10 }]}>
              {t.profile.aboutParagraph2}
            </Text>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={showEditProfileModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowEditProfileModal(false)}
      >
        <Pressable style={s.modalBackdrop} onPress={() => setShowEditProfileModal(false)}>
          <Pressable style={s.modalCard} onPress={e => e.stopPropagation()}>
            <View style={s.modalHeader}>
              <View style={s.modalHeaderTitleRow}>
                <Feather name="user" size={20} color={colors.textBrand} />
                <Text style={s.modalTitle}>{t.profile.editProfileTitle}</Text>
              </View>
              <TouchableOpacity onPress={() => setShowEditProfileModal(false)}>
                <Feather name="x" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={s.modalSubtext}>
              {t.profile.editProfileSub}
            </Text>

            <View style={s.formGroup}>
              <Text style={s.inputLabel}>{t.profile.fullNameLabel}</Text>
              <TextInput
                style={s.textInput}
                value={editName}
                onChangeText={setEditName}
                placeholder={t.profile.fullNamePlaceholder}
                placeholderTextColor={colors.textMuted}
              />
            </View>

            <View style={s.formGroup}>
              <Text style={s.inputLabel}>{t.profile.emailLabel}</Text>
              <TextInput
                style={s.textInput}
                value={editEmail}
                onChangeText={setEditEmail}
                placeholder={t.profile.emailPlaceholder}
                placeholderTextColor={colors.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>

            <View style={s.formGroup}>
              <Text style={s.inputLabel}>{t.profile.chooseAvatarLabel}</Text>
              <View style={s.avatarPresetRow}>
                {AVATAR_PRESETS.map((presetUrl, idx) => {
                  const isSelected = editAvatarUrl === presetUrl;
                  return (
                    <TouchableOpacity
                      key={idx}
                      style={[s.avatarPresetBtn, isSelected && s.avatarPresetBtnActive]}
                      activeOpacity={0.8}
                      onPress={() => setEditAvatarUrl(presetUrl)}
                    >
                      <Image
                        source={{ uri: presetUrl }}
                        style={s.avatarPresetImg}
                        contentFit="cover"
                      />
                    </TouchableOpacity>
                  );
                })}
              </View>
              <TextInput
                style={[s.textInput, { marginTop: 8 }]}
                value={editAvatarUrl}
                onChangeText={setEditAvatarUrl}
                placeholder={t.profile.avatarUrlPlaceholder}
                placeholderTextColor={colors.textMuted}
                autoCapitalize="none"
              />
            </View>

            <View style={s.modalActionsRow}>
              <TouchableOpacity
                style={s.cancelBtn}
                onPress={() => setShowEditProfileModal(false)}
                disabled={isSavingProfile}
              >
                <Text style={s.cancelBtnText}>{t.common.cancel}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={s.saveBtn}
                onPress={() => void handleSaveProfile()}
                disabled={isSavingProfile}
              >
                <Text style={s.saveBtnText}>
                  {isSavingProfile ? t.common.saving : t.common.save}
                </Text>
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
    centerContent: {
      justifyContent: 'center',
      alignItems: 'center',
    },
    topSafeArea: {
      backgroundColor: C.background,
    },

    headerContainer: {
      paddingHorizontal: 16,
      paddingTop: Platform.OS === 'web' ? 32 : Platform.OS === 'android' ? 24 : 18,
      paddingBottom: 18,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: C.background,
    },
    headerTitle: {
      fontSize: 20,
      fontWeight: '800',
      color: C.textPrimary,
      letterSpacing: -0.3,
    },

    scrollContent: {
      paddingHorizontal: 16,
      paddingTop: 4,
      gap: 18,
    },

    profileCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: C.surface,
      borderRadius: 22,
      paddingVertical: 18,
      paddingHorizontal: 18,
      borderWidth: 1,
      borderColor: C.borderLight,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.04,
      shadowRadius: 6,
      elevation: 1.5,
    },
    avatar: {
      width: 60,
      height: 60,
      borderRadius: 30,
      backgroundColor: C.border,
    },
    profileTextCol: {
      marginLeft: 16,
      flex: 1,
      justifyContent: 'center',
      gap: 4,
    },
    editBadge: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: C.primarySoftBg,
      borderWidth: 1,
      borderColor: C.primarySoftBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    userName: {
      fontSize: 17,
      fontWeight: '800',
      color: C.textPrimary,
      letterSpacing: -0.3,
    },
    userEmail: {
      fontSize: 13,
      fontWeight: '500',
      color: C.textMuted,
    },

    section: {
      gap: 8,
    },
    sectionTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: C.textMuted,
      letterSpacing: 0.2,
      paddingLeft: 4,
    },
    groupCard: {
      backgroundColor: C.surface,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: C.borderLight,
      paddingVertical: 4,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.04,
      shadowRadius: 6,
      elevation: 1.5,
    },

    itemRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 14,
      paddingHorizontal: 16,
    },
    itemLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      flex: 1,
    },
    itemIcon: {
      width: 22,
      textAlign: 'center',
    },
    itemLabel: {
      fontSize: 14,
      fontWeight: '600',
      color: C.textHeading,
    },
    itemRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    itemValueText: {
      fontSize: 13,
      fontWeight: '500',
      color: C.textMuted,
    },
    divider: {
      height: 1,
      backgroundColor: C.borderLight,
      marginHorizontal: 16,
    },

    buildFooterText: {
      textAlign: 'center',
      fontSize: 11,
      color: C.textMuted,
      fontWeight: '500',
      marginTop: 8,
      marginBottom: 4,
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
      maxWidth: 420,
      backgroundColor: C.surface,
      borderRadius: 24,
      padding: 20,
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
      marginBottom: 14,
    },
    modalHeaderTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    modalTitle: {
      fontSize: 17,
      fontWeight: '800',
      color: C.textPrimary,
    },
    modalSubtext: {
      fontSize: 12,
      color: C.textSecondary,
      lineHeight: 18,
      marginBottom: 14,
    },
    simList: {
      gap: 8,
    },
    simOptionItem: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 12,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: C.border,
      backgroundColor: C.surfaceMuted,
      gap: 10,
    },
    simOptionItemActive: {
      borderColor: C.primary,
      backgroundColor: C.primarySoftBg,
    },
    simOptionTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: C.textHeading,
    },
    simOptionTitleActive: {
      color: C.textBrand,
    },
    simOptionDesc: {
      fontSize: 11,
      color: C.textSecondary,
      marginTop: 2,
    },
    aboutText: {
      fontSize: 13,
      color: C.textSubtle,
      lineHeight: 20,
    },
    formGroup: {
      marginBottom: 12,
    },
    inputLabel: {
      fontSize: 12,
      fontWeight: '700',
      color: C.textSubtle,
      marginBottom: 6,
    },
    textInput: {
      borderWidth: 1,
      borderColor: C.border,
      backgroundColor: C.surfaceMuted,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontSize: 13,
      color: C.textPrimary,
    },
    avatarPresetRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    avatarPresetBtn: {
      width: 48,
      height: 48,
      borderRadius: 24,
      padding: 2,
      borderWidth: 2,
      borderColor: 'transparent',
      overflow: 'hidden',
    },
    avatarPresetBtnActive: {
      borderColor: C.primary,
    },
    avatarPresetImg: {
      width: '100%',
      height: '100%',
      borderRadius: 22,
    },
    modalActionsRow: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 8,
    },
    cancelBtn: {
      flex: 1,
      paddingVertical: 11,
      borderRadius: 12,
      backgroundColor: C.surfaceAlt,
      alignItems: 'center',
    },
    cancelBtnText: {
      fontSize: 13,
      fontWeight: '700',
      color: C.textSubtle,
    },
    saveBtn: {
      flex: 1,
      paddingVertical: 11,
      borderRadius: 12,
      backgroundColor: C.primary,
      alignItems: 'center',
    },
    saveBtnText: {
      fontSize: 13,
      fontWeight: '700',
      color: '#ffffff',
    },
  });
}
