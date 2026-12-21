import React, { useState, useEffect, useRef } from 'react';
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
import { usePushNotifications } from '@/hooks/use-push-notifications';
import { DEFAULT_AVATAR_URL } from '@/types/user';

export default function SettingNotifikasiScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { expoPushToken, sendTestNotification } = usePushNotifications();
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
      title: 'Notifikasi Umum',
      subtitle: 'Terima informasi penting dan pembaruan sistem aplikasi',
      value: generalNotif,
      setter: (val: boolean) => setNotificationSetting('generalNotif', val),
    },
    {
      id: 'sound',
      icon: 'volume-high',
      title: 'Suara Notifikasi',
      subtitle: 'Bunyikan nada saat ada peringatan atau pesan baru',
      value: sound,
      setter: (val: boolean) => setNotificationSetting('sound', val),
    },
    {
      id: 'vibrate',
      icon: 'vibrate',
      title: 'Getaran',
      subtitle: 'Getar perangkat saat notifikasi push masuk',
      value: vibrate,
      setter: (val: boolean) => setNotificationSetting('vibrate', val),
    },
    {
      id: 'stock',
      icon: 'clock-alert-outline',
      title: 'Peringatan Stok & Kedaluwarsa',
      subtitle: 'Peringatan bahan makanan yang mendekati masa kedaluwarsa ≤2 hari',
      value: stockAlerts,
      setter: (val: boolean) => setNotificationSetting('stockAlerts', val),
    },
    {
      id: 'recipes',
      icon: 'pot-steam-outline',
      title: 'Rekomendasi Resep Harian',
      subtitle: 'Ide kreasi masakan otomatis dari bahan sisa kulkas Anda',
      value: recipeTips,
      setter: (val: boolean) => setNotificationSetting('recipeTips', val),
    },
    {
      id: 'shopping',
      icon: 'cart-outline',
      title: 'Pengingat Belanja Mingguan',
      subtitle: 'Pengingat rutin untuk mengecek checklist bahan belanjaan',
      value: shoppingReminder,
      setter: (val: boolean) => setNotificationSetting('shoppingReminder', val),
    },
  ];

  return (
    <View style={s.root}>
      <StatusBar barStyle="dark-content" backgroundColor="#f8fafc" />
      <SafeAreaView edges={['top']} style={s.topSafeArea} />

      <View style={s.headerContainer}>
        <TouchableOpacity
          style={s.backBtn}
          onPress={() => router.back()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityLabel="Kembali"
        >
          <Feather name="arrow-left" size={22} color="#064e3b" />
        </TouchableOpacity>

        <Text style={s.headerTitle}>Pengaturan Notifikasi</Text>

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
            <Text style={s.accountLinkText}>Profil</Text>
          </TouchableOpacity>
        </View>

        <Text style={s.sectionHeader}>PREFERENSI PEMBERITAHUAN</Text>

        <View style={s.groupCard}>
          {SETTING_ITEMS.map((item, idx) => (
            <View key={item.id} style={[s.settingRow, idx > 0 && s.divider]}>
              <View style={s.itemLeft}>
                <View style={s.iconWrap}>
                  <MaterialCommunityIcons
                    name={item.icon as any}
                    size={20}
                    color={item.value ? '#064e3b' : '#94a3b8'}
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
                trackColor={{ false: '#e2e8f0', true: '#16a34a' }}
                thumbColor="#ffffff"
                ios_backgroundColor="#e2e8f0"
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
                  color="#16a34a"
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
            <Feather name="chevron-right" size={18} color="#cbd5e1" />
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
          <Feather name="info" size={16} color="#064e3b" />
          <Text style={s.infoText}>
            Notifikasi pintar FreshG membantu mencegah makanan terbuang sia-sia dengan jadwal pengingat pukul 08:00 pagi setiap hari.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  topSafeArea: {
    backgroundColor: '#f8fafc',
  },
  headerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'web' ? 24 : Platform.OS === 'android' ? 14 : 10,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    backgroundColor: '#f8fafc',
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#f1f5f9',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#064e3b',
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
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 12,
    gap: 12,
    borderWidth: 1,
    borderColor: '#f1f5f9',
  },
  accountAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#e2e8f0',
  },
  accountInfo: {
    flex: 1,
    gap: 2,
  },
  accountName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
  },
  accountEmail: {
    fontSize: 12,
    color: '#64748b',
  },
  accountLinkBtn: {
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  accountLinkText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#064e3b',
  },
  sectionHeader: {
    fontSize: 12,
    fontWeight: '700',
    color: '#94a3b8',
    letterSpacing: 0.5,
    paddingLeft: 4,
  },
  groupCard: {
    backgroundColor: '#ffffff',
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1.5,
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
    borderTopColor: '#f8fafc',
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
    backgroundColor: '#f0fdf4',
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
    color: '#1e293b',
    letterSpacing: -0.2,
  },
  settingSubtitle: {
    fontSize: 11,
    color: '#64748b',
    lineHeight: 16,
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 16,
    padding: 14,
    marginTop: 6,
  },
  infoText: {
    flex: 1,
    fontSize: 12,
    color: '#064e3b',
    lineHeight: 18,
    fontWeight: '500',
  },
  testCard: {
    backgroundColor: '#ffffff',
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1.5,
  },
  testBtnGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  testChip: {
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  testChipTxt: {
    fontSize: 12,
    color: '#064e3b',
    fontWeight: '600',
  },
});
