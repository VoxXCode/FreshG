import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  Switch,
  Platform,
  Alert,
  Clipboard,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { BottomTabInset } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { usePreferences } from '@/context/preferences-context';
import { useAppTheme, type AppThemeColors } from '@/context/theme-context';
import { usePushNotifications } from '@/hooks/use-push-notifications';
import { useAppTranslation } from '@/constants/translations';
import { DEFAULT_AVATAR_URL } from '@/types/user';

export default function SettingNotifikasiScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { colors, isDark } = useAppTheme();
  const s = useMemo(() => createStyles(colors), [colors]);
  const { expoPushToken, sendTestNotification } = usePushNotifications();
  const { t } = useAppTranslation();
  const {
    preferences: { notifications },
    setNotificationSetting,
  } = usePreferences();

  const [copiedToken, setCopiedToken] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, []);

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/profile');
    }
  }, [router]);

  const handleCopyToken = () => {
    if (expoPushToken) {
      Clipboard.setString(expoPushToken);
      setCopiedToken(true);
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => {
        setCopiedToken(false);
        copyTimerRef.current = null;
      }, 2000);
    } else {
      Alert.alert('Info', 'Push Token simulator aktif.');
    }
  };

  const handleTriggerTest = async (type: 'expiry' | 'recipe' | 'todo') => {
    try {
      await sendTestNotification(type, undefined, 1);
      Alert.alert('Sukses', 'Notifikasi uji berhasil dikirim ke perangkat!');
    } catch {
      Alert.alert('Info', 'Notifikasi dijadwalkan.');
    }
  };

  const avatarUrl = user?.avatarUrl || DEFAULT_AVATAR_URL;
  const displayName = user?.name || 'Pengguna';
  const displayEmail = user?.email || 'pengguna@freshg.app';

  const {
    generalNotif,
    sound,
    vibrate,
    stockAlerts,
    recipeTips,
    shoppingReminder,
  } = notifications;

  const SETTING_ITEMS = [
    {
      id: 'general',
      icon: 'bell-outline',
      title: t.settings.items.general.title,
      subtitle: t.settings.items.general.subtitle,
      value: generalNotif,
      setter: (val: boolean) => setNotificationSetting('generalNotif', val),
    },
    {
      id: 'sound',
      icon: 'volume-high',
      title: t.settings.items.sound.title,
      subtitle: t.settings.items.sound.subtitle,
      value: sound,
      setter: (val: boolean) => setNotificationSetting('sound', val),
    },
    {
      id: 'vibrate',
      icon: 'vibrate',
      title: t.settings.items.vibrate.title,
      subtitle: t.settings.items.vibrate.subtitle,
      value: vibrate,
      setter: (val: boolean) => setNotificationSetting('vibrate', val),
    },
    {
      id: 'stock',
      icon: 'clock-alert-outline',
      title: t.settings.items.stock.title,
      subtitle: t.settings.items.stock.subtitle,
      value: stockAlerts,
      setter: (val: boolean) => setNotificationSetting('stockAlerts', val),
    },
    {
      id: 'recipes',
      icon: 'pot-steam-outline',
      title: t.settings.items.recipes.title,
      subtitle: t.settings.items.recipes.subtitle,
      value: recipeTips,
      setter: (val: boolean) => setNotificationSetting('recipeTips', val),
    },
    {
      id: 'shopping',
      icon: 'cart-outline',
      title: t.settings.items.shopping.title,
      subtitle: t.settings.items.shopping.subtitle,
      value: shoppingReminder,
      setter: (val: boolean) => setNotificationSetting('shoppingReminder', val),
    },
  ];

  const switchTrackOff = isDark ? colors.surfaceAlt : colors.border;

  return (
    <View style={s.root}>
      <StatusBar barStyle={colors.statusBarStyle} />
      <SafeAreaView edges={['top']} style={s.topSafeArea} />

      <View style={s.headerContainer}>
        <TouchableOpacity
          style={s.backBtn}
          onPress={handleBack}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityLabel={t.settings.backA11y}
        >
          <Feather name="arrow-left" size={22} color={colors.textBrand} />
        </TouchableOpacity>

        <Text style={s.headerTitle}>{t.settings.title}</Text>

        <View style={s.headerRightPlaceholder} />
      </View>

      <ScrollView
        contentContainerStyle={[s.scrollContent, { paddingBottom: BottomTabInset + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.accountBanner}>
          <Image
            source={{ uri: avatarUrl }}
            style={s.accountAvatar}
            contentFit="cover"
          />
          <View style={s.accountInfo}>
            <Text style={s.accountName} numberOfLines={1}>
              {displayName}
            </Text>
            <Text style={s.accountEmail} numberOfLines={1}>
              {displayEmail}
            </Text>
          </View>
          <TouchableOpacity
            style={s.accountLinkBtn}
            activeOpacity={0.75}
            onPress={() => router.push('/profile')}
          >
            <Text style={s.accountLinkText}>{t.settings.profileBtn}</Text>
          </TouchableOpacity>
        </View>

        <Text style={s.sectionHeader}>{t.settings.sectionHeader}</Text>

        <View style={s.groupCard}>
          {SETTING_ITEMS.map((item, idx) => (
            <View key={item.id} style={[s.settingRow, idx > 0 && s.divider]}>
              <View style={s.itemLeft}>
                <View style={s.iconWrap}>
                  <MaterialCommunityIcons
                    name={item.icon as any}
                    size={20}
                    color={item.value ? colors.textBrand : colors.textMuted}
                  />
                </View>
                <View style={s.textCol}>
                  <Text style={s.settingTitle}>{item.title}</Text>
                  <Text style={s.settingSubtitle}>{item.subtitle}</Text>
                </View>
              </View>

              <Switch
                value={item.value}
                onValueChange={item.setter}
                trackColor={{ false: switchTrackOff, true: colors.primary }}
                thumbColor="#ffffff"
                ios_backgroundColor={switchTrackOff}
              />
            </View>
          ))}
        </View>

        <Text style={s.sectionHeader}>TOKEN PERANGKAT</Text>

        <View style={s.groupCard}>
          <TouchableOpacity
            style={s.settingRow}
            activeOpacity={0.75}
            onPress={handleCopyToken}
          >
            <View style={s.itemLeft}>
              <View style={s.iconWrap}>
                <Feather
                  name={copiedToken ? 'check' : 'copy'}
                  size={18}
                  color={colors.primary}
                />
              </View>
              <View style={s.textCol}>
                <Text style={s.settingTitle}>
                  {copiedToken ? 'Token Berhasil Disalin!' : 'Expo Push Token'}
                </Text>
                <Text style={s.settingSubtitle} numberOfLines={1}>
                  {expoPushToken ? expoPushToken : 'Token simulator terdeteksi'}
                </Text>
              </View>
            </View>
            <Feather name="chevron-right" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        </View>

        <Text style={s.sectionHeader}>UJI NOTIFIKASI</Text>

        <View style={s.testCard}>
          <View style={s.testBtnGrid}>
            <TouchableOpacity
              style={s.testChip}
              activeOpacity={0.75}
              onPress={() => handleTriggerTest('expiry')}
            >
              <Text style={s.testChipTxt}>+ Bahan Kedaluwarsa</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={s.testChip}
              activeOpacity={0.75}
              onPress={() => handleTriggerTest('recipe')}
            >
              <Text style={s.testChipTxt}>+ Rekomendasi Resep</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={s.testChip}
              activeOpacity={0.75}
              onPress={() => handleTriggerTest('todo')}
            >
              <Text style={s.testChipTxt}>+ Pengingat Belanja</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={s.infoBox}>
          <Feather name="info" size={16} color={colors.textBrand} />
          <Text style={s.infoText}>
            {t.settings.infoText}
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

function createStyles(colors: AppThemeColors) {
  return StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.background,
    },
    topSafeArea: {
      backgroundColor: colors.background,
    },
    headerContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingTop: Platform.OS === 'web' ? 24 : Platform.OS === 'android' ? 14 : 10,
      paddingBottom: 14,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderLight,
      backgroundColor: colors.background,
    },
    backBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: colors.borderLight,
    },
    headerTitle: {
      fontSize: 17,
      fontWeight: '800',
      color: colors.textBrand,
      letterSpacing: -0.3,
    },
    headerRightPlaceholder: {
      width: 40,
    },
    scrollContent: {
      paddingHorizontal: 16,
      paddingTop: 16,
      gap: 12,
    },
    accountBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderRadius: 18,
      padding: 12,
      gap: 12,
      borderWidth: 1,
      borderColor: colors.borderLight,
    },
    accountAvatar: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: colors.surfaceAlt,
    },
    accountInfo: {
      flex: 1,
      gap: 2,
    },
    accountName: {
      fontSize: 14,
      fontWeight: '800',
      color: colors.textPrimary,
    },
    accountEmail: {
      fontSize: 12,
      color: colors.textSecondary,
    },
    accountLinkBtn: {
      backgroundColor: colors.primarySoftBg,
      borderWidth: 1,
      borderColor: colors.primarySoftBorder,
      borderRadius: 10,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    accountLinkText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.textBrand,
    },
    sectionHeader: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.textMuted,
      letterSpacing: 0.5,
      paddingLeft: 4,
    },
    groupCard: {
      backgroundColor: colors.surface,
      borderRadius: 22,
      paddingHorizontal: 16,
      paddingVertical: 4,
      borderWidth: 1,
      borderColor: colors.borderLight,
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
      borderTopColor: colors.borderLight,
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
      backgroundColor: colors.primarySoftBg,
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
      color: colors.textHeading,
      letterSpacing: -0.2,
    },
    settingSubtitle: {
      fontSize: 11,
      color: colors.textSecondary,
      lineHeight: 16,
    },
    infoBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: colors.primarySoftBg,
      borderWidth: 1,
      borderColor: colors.primarySoftBorder,
      borderRadius: 16,
      padding: 14,
      marginTop: 6,
    },
    infoText: {
      flex: 1,
      fontSize: 12,
      color: colors.textBrand,
      lineHeight: 18,
      fontWeight: '500',
    },
    testCard: {
      backgroundColor: colors.surface,
      borderRadius: 22,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.borderLight,
    },
    testBtnGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    testChip: {
      backgroundColor: colors.primarySoftBg,
      borderWidth: 1,
      borderColor: colors.primarySoftBorder,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 10,
    },
    testChipTxt: {
      fontSize: 12,
      color: colors.textBrand,
      fontWeight: '600',
    },
  });
}
