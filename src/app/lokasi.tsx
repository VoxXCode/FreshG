import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StatusBar,
  RefreshControl,
  Modal,
  Pressable,
  Linking,
  Alert,
  Platform,
  ActivityIndicator,
  AppState,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { MaterialIcons, MaterialCommunityIcons, Feather } from '@expo/vector-icons';
import * as Location from 'expo-location';
import * as Clipboard from 'expo-clipboard';

import LocationMap from '@/components/location-map';
import { BottomTabInset } from '@/constants/theme';
import { useAppTheme, type AppThemeColors } from '@/context/theme-context';
import { useUserLocation } from '@/context/user-location-context';
import { locationPermissionStorage } from '@/utils/location-permission-storage';
import {
  MALANG_STORES,
  MALANG_KECAMATAN_OPTIONS,
  isWithinMalangBounds,
  calculateHaversineMeters,
  formatDistanceLabel,
  isStoreOpenAt,
  type StoreLocation,
  type MalangKecamatanOption,
} from '@/data/stores';
import type { LocationCoordinates } from '@/types/location';

type StoreFilterKey = 'all' | 'open' | 'nearby';
type PermissionGateMode = 'checking' | 'pre_permission' | 'denied' | 'manual_prompt' | 'ready';

async function checkExistingPermissionStatus(): Promise<'granted' | 'denied' | 'undetermined'> {
  if (Platform.OS === 'web') {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      return 'denied';
    }
    try {
      if (navigator.permissions && typeof navigator.permissions.query === 'function') {
        const result = await navigator.permissions.query({
          name: 'geolocation' as PermissionName,
        });
        if (result.state === 'granted') return 'granted';
        if (result.state === 'denied') return 'denied';
      }
    } catch {
      // Fallback to stored user preference when Permissions API is unavailable
    }
    return 'undetermined';
  }

  try {
    const perm = await Location.getForegroundPermissionsAsync();
    if (perm.status === Location.PermissionStatus.GRANTED) {
      return 'granted';
    }
    if (perm.status === Location.PermissionStatus.DENIED && !perm.canAskAgain) {
      return 'denied';
    }
    return 'undetermined';
  } catch {
    return 'undetermined';
  }
}

interface EnrichedStore extends StoreLocation {
  distanceMeters: number;
  distanceLabel: string;
  isOpen: boolean;
}

type LocationFetchResult =
  | { ok: true; coords: LocationCoordinates }
  | { ok: false; permissionDenied: boolean; message: string };

function getWebGeolocation(): Promise<LocationCoordinates> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject({ code: 0, message: 'Browser tidak mendukung layanan geolokasi.' });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy:
            typeof pos.coords.accuracy === 'number'
              ? Math.round(pos.coords.accuracy * 10) / 10
              : null,
          altitude: pos.coords.altitude,
          speed: pos.coords.speed,
          timestamp: pos.timestamp,
        });
      },
      (err) => {
        reject(err);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 30000,
      }
    );
  });
}

async function resolveDeviceLocation(): Promise<LocationFetchResult> {
  try {
    if (Platform.OS === 'web') {
      try {
        const coords = await getWebGeolocation();
        return { ok: true, coords };
      } catch (webErr: unknown) {
        const errObj = webErr as { code?: number; message?: string };
        if (errObj?.code === 1) {
          return {
            ok: false,
            permissionDenied: true,
            message:
              'Izin lokasi ditolak oleh browser. Aktifkan izin lokasi untuk melihat toko terdekat atau pilih kecamatan di Malang secara manual.',
          };
        }
        if (errObj?.code === 3) {
          return {
            ok: false,
            permissionDenied: false,
            message:
              'Waktu tunggu sinyal lokasi habis. Tekan "Coba Lagi" atau pilih kecamatan Malang secara manual.',
          };
        }
        return {
          ok: false,
          permissionDenied: false,
          message:
            errObj?.message ||
            'Gagal mengambil lokasi dari browser. Gunakan "Coba Lagi" atau "Pilih Lokasi Manual".',
        };
      }
    }

    const existingPerm = await Location.getForegroundPermissionsAsync();
    let status = existingPerm.status;
    if (status !== Location.PermissionStatus.GRANTED) {
      const requested = await Location.requestForegroundPermissionsAsync();
      status = requested.status;
    }

    if (status !== Location.PermissionStatus.GRANTED) {
      return {
        ok: false,
        permissionDenied: true,
        message:
          'Izin lokasi diperlukan untuk menemukan toko terdekat. Anda dapat mencoba lagi atau memilih kecamatan Malang secara manual.',
      };
    }

    try {
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      return {
        ok: true,
        coords: {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy ? Math.round(pos.coords.accuracy * 10) / 10 : null,
          altitude: pos.coords.altitude,
          speed: pos.coords.speed,
          timestamp: pos.timestamp,
        },
      };
    } catch {
      const lastKnown = await Location.getLastKnownPositionAsync();
      if (lastKnown) {
        return {
          ok: true,
          coords: {
            latitude: lastKnown.coords.latitude,
            longitude: lastKnown.coords.longitude,
            accuracy: lastKnown.coords.accuracy
              ? Math.round(lastKnown.coords.accuracy * 10) / 10
              : null,
            altitude: lastKnown.coords.altitude,
            speed: lastKnown.coords.speed,
            timestamp: lastKnown.timestamp,
          },
        };
      }
      return {
        ok: false,
        permissionDenied: false,
        message:
          'GPS tidak dapat membaca posisi Anda saat ini. Pastikan layanan lokasi aktif lalu tekan "Coba Lagi" atau "Pilih Lokasi Manual".',
      };
    }
  } catch {
    return {
      ok: false,
      permissionDenied: false,
      message: 'Terjadi kendala saat mengambil posisi GPS. Silakan coba lagi atau pilih lokasi manual.',
    };
  }
}

export default function LokasiScreen() {
  const router = useRouter();
  const { colors, isDark } = useAppTheme();
  const { setSelectedLocation } = useUserLocation();
  const s = useMemo(() => createStyles(colors), [colors]);

  const scrollRef = useRef<ScrollView>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(true);

  const [gateMode, setGateMode] = useState<PermissionGateMode>('checking');
  const [isRequestingPermission, setIsRequestingPermission] = useState<boolean>(false);
  const [userLocation, setUserLocation] = useState<LocationCoordinates | null>(null);
  const [manualLabel, setManualLabel] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [permissionDenied, setPermissionDenied] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<StoreFilterKey>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showManualModal, setShowManualModal] = useState<boolean>(false);
  const [copiedStoreId, setCopiedStoreId] = useState<string | null>(null);
  const [nowDate, setNowDate] = useState<Date>(() => new Date());

  const applyLocationResult = useCallback((result: LocationFetchResult) => {
    if (!isMountedRef.current) return;
    if (result.ok) {
      setUserLocation(result.coords);
      setManualLabel(null);
      setPermissionDenied(false);
      setErrorMsg(null);
      setGateMode('ready');
      setNowDate(new Date());
      void locationPermissionStorage.save('granted');

      const { latitude, longitude } = result.coords;
      const updateAddressLabel = async () => {
        try {
          if (Platform.OS !== 'web') {
            const results = await Location.reverseGeocodeAsync({ latitude, longitude });
            if (results && results.length > 0) {
              const item = results[0];
              const area = item.district || item.street || item.name;
              const city = item.city;
              const simpleParts = Array.from(new Set([area, city].filter(Boolean)));
              if (simpleParts.length > 0) {
                setSelectedLocation(simpleParts.join(', '), result.coords);
                return;
              }
            }
          }
        } catch {
          // Fallback ke label singkat jika reverse geocode gagal
        }
        setSelectedLocation('Lokasi GPS Aktif', result.coords);
      };
      void updateAddressLabel();
    } else if (result.permissionDenied) {
      setPermissionDenied(true);
      setErrorMsg(result.message);
      setGateMode('denied');
      void locationPermissionStorage.save('denied');
    } else {
      setPermissionDenied(false);
      setErrorMsg(result.message);
      setGateMode('ready');
    }
    setIsLoading(false);
    setRefreshing(false);
  }, [setSelectedLocation]);

  const runLocationFetch = useCallback(
    async (mode: 'manual' | 'refresh') => {
      setGateMode('ready');
      if (mode === 'manual') {
        setIsLoading(true);
      } else {
        setRefreshing(true);
      }
      const result = await resolveDeviceLocation();
      applyLocationResult(result);
    },
    [applyLocationResult]
  );

  useEffect(() => {
    isMountedRef.current = true;

    const initPermissionGate = async () => {
      const [osPerm, storedChoice] = await Promise.all([
        checkExistingPermissionStatus(),
        locationPermissionStorage.load(),
      ]);

      if (!isMountedRef.current) return;

      if (osPerm === 'granted') {
        setGateMode('ready');
        setIsLoading(true);
        const result = await resolveDeviceLocation();
        applyLocationResult(result);
        return;
      }

      if (osPerm === 'denied' || storedChoice === 'denied') {
        setPermissionDenied(true);
        setGateMode('denied');
        setIsLoading(false);
        return;
      }

      if (storedChoice === 'later') {
        setGateMode('manual_prompt');
        setIsLoading(false);
        return;
      }

      setGateMode('pre_permission');
      setIsLoading(false);
    };

    void initPermissionGate();

    const clockInterval = setInterval(() => {
      setNowDate(new Date());
    }, 60000);

    return () => {
      isMountedRef.current = false;
      clearInterval(clockInterval);
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, [applyLocationResult]);

  useEffect(() => {
    if (Platform.OS === 'web' || gateMode !== 'denied') return;

    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void checkExistingPermissionStatus().then(async (status) => {
          if (!isMountedRef.current) return;
          if (status === 'granted') {
            setGateMode('ready');
            setIsLoading(true);
            const result = await resolveDeviceLocation();
            applyLocationResult(result);
          }
        });
      }
    });

    return () => sub.remove();
  }, [gateMode, applyLocationResult]);

  const handleAllowLocation = useCallback(async () => {
    setIsRequestingPermission(true);
    try {
      if (Platform.OS === 'web') {
        try {
          const coords = await getWebGeolocation();
          if (!isMountedRef.current) return;
          await locationPermissionStorage.save('granted');
          setGateMode('ready');
          applyLocationResult({ ok: true, coords });
        } catch (webErr: unknown) {
          if (!isMountedRef.current) return;
          const errObj = webErr as { code?: number; message?: string };
          if (errObj?.code === 1) {
            await locationPermissionStorage.save('denied');
            setPermissionDenied(true);
            setErrorMsg(
              'Izin akses lokasi ditolak oleh browser. Aktifkan izin lokasi di pengaturan situs browser atau pilih kecamatan secara manual.'
            );
            setGateMode('denied');
          } else {
            setGateMode('ready');
            applyLocationResult({
              ok: false,
              permissionDenied: false,
              message:
                errObj?.code === 3
                  ? 'Waktu tunggu sinyal lokasi habis. Tekan "Coba Lagi" atau pilih kecamatan Malang secara manual.'
                  : errObj?.message ||
                    'Gagal mengambil lokasi dari browser. Gunakan "Coba Lagi" atau "Pilih Lokasi Manual".',
            });
          }
        }
        return;
      }

      const { status } = await Location.requestForegroundPermissionsAsync();
      if (!isMountedRef.current) return;

      if (status === Location.PermissionStatus.GRANTED) {
        await locationPermissionStorage.save('granted');
        setGateMode('ready');
        setIsLoading(true);
        const result = await resolveDeviceLocation();
        applyLocationResult(result);
      } else {
        await locationPermissionStorage.save('denied');
        setPermissionDenied(true);
        setErrorMsg(
          'Izin akses lokasi belum diizinkan. Anda bisa mengaktifkannya melalui Pengaturan perangkat atau memilih kecamatan di Malang secara manual.'
        );
        setGateMode('denied');
      }
    } finally {
      if (isMountedRef.current) {
        setIsRequestingPermission(false);
      }
    }
  }, [applyLocationResult]);

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  }, [router]);

  const handleLater = useCallback(async () => {
    await locationPermissionStorage.save('later');
    handleBack();
  }, [handleBack]);

  const handleOpenSettings = useCallback(async () => {
    try {
      await Linking.openSettings();
    } catch {
      Alert.alert(
        'Buka Pengaturan',
        'Silakan buka Pengaturan perangkat lalu aktifkan izin Lokasi untuk FreshG.'
      );
    }
  }, []);

  const handleSelectManualDistrict = useCallback((district: MalangKecamatanOption) => {
    const districtCoords: LocationCoordinates = {
      latitude: district.lat,
      longitude: district.lng,
      accuracy: null,
      timestamp: Date.now(),
    };
    const label = `Kec. ${district.nama}, Malang`;
    setUserLocation(districtCoords);
    setManualLabel(label);
    setSelectedLocation(label, districtCoords);
    setPermissionDenied(false);
    setErrorMsg(null);
    setIsLoading(false);
    setGateMode('ready');
    setSelectedStoreId(null);
    setShowManualModal(false);
    setNowDate(new Date());
    void locationPermissionStorage.load().then((choice) => {
      if (choice === 'undecided') {
        void locationPermissionStorage.save('later');
      }
    });
  }, [setSelectedLocation]);

  const isInsideMalang = useMemo(() => {
    if (!userLocation) return false;
    return isWithinMalangBounds(userLocation.latitude, userLocation.longitude);
  }, [userLocation]);

  const sortedStores = useMemo<EnrichedStore[]>(() => {
    if (!userLocation || !isInsideMalang) return [];

    return MALANG_STORES.map((store) => {
      const distanceMeters = calculateHaversineMeters(
        userLocation.latitude,
        userLocation.longitude,
        store.lat,
        store.lng
      );
      return {
        ...store,
        distanceMeters,
        distanceLabel: formatDistanceLabel(distanceMeters),
        isOpen: isStoreOpenAt(store.jamBuka, nowDate),
      };
    }).sort((a, b) => a.distanceMeters - b.distanceMeters);
  }, [userLocation, isInsideMalang, nowDate]);

  const filteredStores = useMemo<EnrichedStore[]>(() => {
    const q = searchQuery.trim().toLowerCase();

    return sortedStores.filter((store) => {
      if (activeFilter === 'open' && !store.isOpen) return false;
      if (activeFilter === 'nearby' && store.distanceMeters >= 3000) return false;
      if (q.length > 0) {
        const matchesName = store.nama.toLowerCase().includes(q);
        const matchesAddr = store.alamat.toLowerCase().includes(q);
        if (!matchesName && !matchesAddr) return false;
      }
      return true;
    });
  }, [sortedStores, activeFilter, searchQuery]);

  const selectedStore = useMemo<EnrichedStore | null>(() => {
    if (!selectedStoreId) return null;
    return sortedStores.find((item) => item.id === selectedStoreId) ?? null;
  }, [sortedStores, selectedStoreId]);

  const mapStores = useMemo(() => {
    const source = filteredStores.length > 0 ? filteredStores : sortedStores;
    return source.map((store) => ({
      id: store.id,
      nama: store.nama,
      alamat: store.alamat,
      lat: store.lat,
      lng: store.lng,
      jamBuka: store.jamBuka,
      distanceLabel: store.distanceLabel,
      isOpen: store.isOpen,
      hasBarcode: store.hasBarcode,
    }));
  }, [filteredStores, sortedStores]);

  const handleSelectStore = useCallback((storeId: string, scrollToTop = false) => {
    setSelectedStoreId(storeId);
    if (scrollToTop) {
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    }
  }, []);

  const handleOpenRoute = useCallback(async (store: EnrichedStore) => {
    const url = `https://www.google.com/maps/dir/?api=1&destination=${store.lat},${store.lng}`;
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('Gagal Membuka Peta', 'Tidak dapat membuka Google Maps di perangkat ini.');
    }
  }, []);

  const handleCallStore = useCallback(async (store: EnrichedStore) => {
    const sanitized = store.telepon.replace(/[^+\d]/g, '');
    if (!sanitized) return;
    const telUrl = `tel:${sanitized}`;
    try {
      const supported = await Linking.canOpenURL(telUrl);
      if (supported) {
        await Linking.openURL(telUrl);
      } else {
        Alert.alert('Nomor Telepon Toko', `${store.nama}\n${store.telepon}`);
      }
    } catch {
      Alert.alert('Nomor Telepon Toko', `${store.nama}\n${store.telepon}`);
    }
  }, []);

  const handleCopyAddress = useCallback(async (store: EnrichedStore) => {
    try {
      await Clipboard.setStringAsync(store.alamat);
      setCopiedStoreId(store.id);
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => {
        if (isMountedRef.current) {
          setCopiedStoreId(null);
        }
      }, 2000);
    } catch {
      Alert.alert('Gagal Menyalin', 'Tidak dapat menyalin alamat ke clipboard.');
    }
  }, []);

  const resetFilters = useCallback(() => {
    setActiveFilter('all');
    setSearchQuery('');
  }, []);

  return (
    <SafeAreaView edges={['top']} style={s.safeArea}>
      <StatusBar barStyle={colors.statusBarStyle} />

      <View style={s.appBar}>
        <TouchableOpacity
          style={s.backBtn}
          onPress={handleBack}
          activeOpacity={0.75}
          accessibilityLabel="Kembali"
        >
          <MaterialIcons name="arrow-back" size={22} color={colors.textPrimary} />
        </TouchableOpacity>

        <View style={s.appBarTitleWrap}>
          <Text style={s.appBarTitle} numberOfLines={1}>
            Toko Terdekat
          </Text>
          <Text style={s.appBarSub} numberOfLines={1}>
            Scan Barcode • Khusus Wilayah Malang
          </Text>
        </View>

        {(gateMode === 'ready' || gateMode === 'manual_prompt') && (
          <TouchableOpacity
            style={s.refreshLocBtn}
            onPress={() => void runLocationFetch('manual')}
            disabled={isLoading || refreshing}
            activeOpacity={0.8}
          >
            {isLoading ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <>
                <MaterialIcons name="my-location" size={16} color={colors.primary} />
                <Text style={s.refreshLocBtnText}>Ambil Lokasi</Text>
              </>
            )}
          </TouchableOpacity>
        )}
      </View>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[s.scrollContent, { paddingBottom: BottomTabInset + 36 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          gateMode === 'ready' ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void runLocationFetch('refresh')}
              colors={[colors.primary]}
              tintColor={colors.primary}
            />
          ) : undefined
        }
      >
        {gateMode === 'checking' ? (
          <View style={s.permissionGateCard}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={s.permissionGateSub}>Memeriksa status izin lokasi...</Text>
          </View>
        ) : gateMode === 'pre_permission' ? (
          <View style={s.permissionGateCard}>
            <View style={s.permissionIconCircle}>
              <MaterialIcons name="location-on" size={38} color={colors.primary} />
            </View>
            <Text style={s.permissionGateTitle}>Izinkan Akses Lokasi?</Text>
            <Text style={s.permissionGateSub}>
              Kami memakai lokasimu untuk menemukan toko buah & sayur dengan scan barcode terdekat di
              Malang. Lokasimu tidak dibagikan ke pihak lain.
            </Text>

            <View style={s.permissionBtnsCol}>
              <TouchableOpacity
                style={[s.permissionPrimaryBtn, isRequestingPermission && { opacity: 0.7 }]}
                onPress={() => void handleAllowLocation()}
                disabled={isRequestingPermission}
                activeOpacity={0.85}
              >
                {isRequestingPermission ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <>
                    <MaterialIcons name="my-location" size={18} color="#ffffff" />
                    <Text style={s.permissionPrimaryBtnText}>Izinkan</Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={s.permissionSecondaryBtn}
                onPress={() => setShowManualModal(true)}
                disabled={isRequestingPermission}
                activeOpacity={0.85}
              >
                <MaterialIcons name="location-city" size={18} color={colors.textPrimary} />
                <Text style={s.permissionSecondaryBtnText}>Pilih Lokasi Manual</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={s.permissionLaterBtn}
                onPress={() => void handleLater()}
                disabled={isRequestingPermission}
                activeOpacity={0.75}
              >
                <Text style={s.permissionLaterBtnText}>Nanti Saja</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : gateMode === 'denied' ? (
          <View style={s.permissionGateCard}>
            <View style={[s.permissionIconCircle, { backgroundColor: colors.errorBg }]}>
              <MaterialIcons name="location-disabled" size={36} color={colors.error} />
            </View>
            <Text style={s.permissionGateTitle}>Izin Lokasi Ditolak</Text>
            <Text style={s.permissionGateSub}>
              {errorMsg ||
                'FreshG belum mendapatkan izin lokasi untuk mencari toko terdekat di wilayah Malang.'}
            </Text>

            {Platform.OS === 'web' && (
              <View style={s.browserGuideBox}>
                <MaterialIcons name="info-outline" size={18} color={colors.textBrand} />
                <Text style={s.browserGuideText}>
                  Untuk mengaktifkan izin di browser: klik ikon gembok / pengaturan situs di bilah
                  alamat browser, ubah izin Lokasi ke &quot;Izinkan&quot; (Allow), lalu tekan Coba
                  Lagi.
                </Text>
              </View>
            )}

            <View style={s.permissionBtnsCol}>
              {Platform.OS !== 'web' && (
                <TouchableOpacity
                  style={s.permissionPrimaryBtn}
                  onPress={() => void handleOpenSettings()}
                  activeOpacity={0.85}
                >
                  <MaterialIcons name="settings" size={18} color="#ffffff" />
                  <Text style={s.permissionPrimaryBtnText}>Buka Pengaturan</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={
                  Platform.OS === 'web' ? s.permissionPrimaryBtn : s.permissionSecondaryBtn
                }
                onPress={() => setShowManualModal(true)}
                activeOpacity={0.85}
              >
                <MaterialIcons
                  name="location-city"
                  size={18}
                  color={Platform.OS === 'web' ? '#ffffff' : colors.textPrimary}
                />
                <Text
                  style={
                    Platform.OS === 'web'
                      ? s.permissionPrimaryBtnText
                      : s.permissionSecondaryBtnText
                  }
                >
                  Pilih Lokasi Manual
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={s.permissionSecondaryBtn}
                onPress={() => void handleAllowLocation()}
                disabled={isRequestingPermission}
                activeOpacity={0.85}
              >
                {isRequestingPermission ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <>
                    <MaterialIcons name="refresh" size={18} color={colors.textPrimary} />
                    <Text style={s.permissionSecondaryBtnText}>Coba Lagi</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <>
            <View style={s.locationSummaryBar}>
              <View style={s.locationSummaryLeft}>
                <View
                  style={[
                    s.locationIconBox,
                    {
                      backgroundColor: userLocation
                        ? isInsideMalang
                          ? colors.primaryLight
                          : colors.tagYellowBg
                        : colors.surfaceAlt,
                    },
                  ]}
                >
                  <MaterialIcons
                    name={
                      manualLabel
                        ? 'edit-location-alt'
                        : userLocation
                          ? 'gps-fixed'
                          : 'gps-not-fixed'
                    }
                    size={18}
                    color={
                      userLocation
                        ? isInsideMalang
                          ? colors.primary
                          : colors.tagYellowText
                        : colors.textMuted
                    }
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.locationSummaryTitle} numberOfLines={1}>
                    {manualLabel
                      ? `Lokasi Manual: ${manualLabel}`
                      : userLocation
                        ? isInsideMalang
                          ? 'Terdeteksi di Area Malang'
                          : 'Di Luar Area Malang'
                        : isLoading
                          ? 'Mendeteksi posisi GPS...'
                          : 'Mode Tanpa GPS'}
                  </Text>
                  <Text style={s.locationSummarySub} numberOfLines={1}>
                    {userLocation
                      ? `${userLocation.latitude.toFixed(5)}, ${userLocation.longitude.toFixed(5)}${
                          userLocation.accuracy != null ? ` (±${userLocation.accuracy} m)` : ''
                        }`
                      : 'Pilih kecamatan Malang atau tekan Ambil Lokasi'}
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                style={s.manualTriggerChip}
                onPress={() => setShowManualModal(true)}
                activeOpacity={0.8}
              >
                <Feather name="map-pin" size={13} color={colors.textBrand} />
                <Text style={s.manualTriggerText}>Manual</Text>
              </TouchableOpacity>
            </View>

            {gateMode === 'manual_prompt' && !userLocation && (
              <View style={s.permissionGateCard}>
                <View style={s.permissionIconCircle}>
                  <MaterialIcons name="edit-location-alt" size={34} color={colors.primary} />
                </View>
                <Text style={s.permissionGateTitle}>Pilih Lokasi di Malang</Text>
                <Text style={s.permissionGateSub}>
                  Anda sebelumnya memilih untuk menunda izin GPS. Silakan pilih kecamatan secara
                  manual atau aktifkan GPS lewat tombol Ambil Lokasi.
                </Text>

                <View style={s.permissionBtnsCol}>
                  <TouchableOpacity
                    style={s.permissionPrimaryBtn}
                    onPress={() => setShowManualModal(true)}
                    activeOpacity={0.85}
                  >
                    <MaterialIcons name="location-city" size={18} color="#ffffff" />
                    <Text style={s.permissionPrimaryBtnText}>Pilih Lokasi Manual</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={s.permissionSecondaryBtn}
                    onPress={() => void runLocationFetch('manual')}
                    activeOpacity={0.85}
                  >
                    <MaterialIcons name="my-location" size={18} color={colors.textPrimary} />
                    <Text style={s.permissionSecondaryBtnText}>Ambil Lokasi (GPS)</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

        {errorMsg && (
          <View style={s.errorCard}>
            <View style={s.errorHeaderRow}>
              <View style={s.errorIconCircle}>
                <MaterialIcons
                  name={permissionDenied ? 'location-disabled' : 'error-outline'}
                  size={22}
                  color={colors.error}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.errorTitle}>
                  {permissionDenied ? 'Izin Lokasi Ditolak' : 'Gagal Mengambil Lokasi'}
                </Text>
                <Text style={s.errorDesc}>{errorMsg}</Text>
              </View>
            </View>

            <View style={s.errorActionsRow}>
              <TouchableOpacity
                style={s.retryBtn}
                onPress={() => void runLocationFetch('manual')}
                activeOpacity={0.85}
              >
                <MaterialIcons name="refresh" size={17} color="#ffffff" />
                <Text style={s.retryBtnText}>Coba Lagi</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={s.manualBtn}
                onPress={() => setShowManualModal(true)}
                activeOpacity={0.85}
              >
                <MaterialIcons name="location-city" size={17} color={colors.textPrimary} />
                <Text style={s.manualBtnText}>Pilih Lokasi Manual</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {isLoading && !userLocation ? (
          <View style={s.skeletonContainer}>
            <View style={s.skeletonMap} />
            <View style={s.skeletonSearch} />
            {[1, 2, 3].map((item) => (
              <View key={item} style={s.skeletonCard}>
                <View style={s.skeletonTitle} />
                <View style={s.skeletonLine} />
                <View style={s.skeletonBadgesRow}>
                  <View style={s.skeletonBadge} />
                  <View style={s.skeletonBadgeWide} />
                </View>
              </View>
            ))}
          </View>
        ) : userLocation && !isInsideMalang ? (
          <View style={s.outsideMalangCard}>
            <View style={s.outsideIconWrap}>
              <MaterialCommunityIcons
                name="map-marker-off-outline"
                size={38}
                color={colors.tagYellowText}
              />
            </View>
            <Text style={s.outsideTitle}>Layanan ini hanya tersedia di area Malang</Text>
            <Text style={s.outsideSub}>
              Posisi Anda saat ini ({userLocation.latitude.toFixed(4)},{' '}
              {userLocation.longitude.toFixed(4)}) berada di luar wilayah Malang. Fitur pencarian toko
              mitra Scan Barcode saat ini hanya aktif untuk area Malang.
            </Text>

            <View style={s.outsideActionsRow}>
              <TouchableOpacity
                style={s.retryBtn}
                onPress={() => void runLocationFetch('manual')}
                activeOpacity={0.85}
              >
                <MaterialIcons name="my-location" size={17} color="#ffffff" />
                <Text style={s.retryBtnText}>Ambil Lokasi</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={s.manualBtn}
                onPress={() => setShowManualModal(true)}
                activeOpacity={0.85}
              >
                <MaterialIcons name="location-city" size={17} color={colors.textPrimary} />
                <Text style={s.manualBtnText}>Pilih Lokasi Manual</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : userLocation && isInsideMalang ? (
          <>
            <View style={s.mapCard}>
              <LocationMap
                userLocation={userLocation}
                stores={mapStores}
                selectedStoreId={selectedStoreId}
                onSelectStore={(id) => handleSelectStore(id, false)}
                isDarkMode={isDark}
                height={270}
              />
              <View style={s.mapLegendRow}>
                <View style={s.legendItem}>
                  <View style={[s.legendDot, { backgroundColor: '#0284c7' }]} />
                  <Text style={s.legendText}>Lokasi Saya</Text>
                </View>
                <View style={s.legendItem}>
                  <View style={[s.legendDot, { backgroundColor: '#16a34a' }]} />
                  <Text style={s.legendText}>Toko Buka</Text>
                </View>
                <View style={s.legendItem}>
                  <View style={[s.legendDot, { backgroundColor: '#64748b' }]} />
                  <Text style={s.legendText}>Tutup</Text>
                </View>
              </View>
            </View>

            {selectedStore && (
              <View style={s.detailCard}>
                <View style={s.detailTopRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.detailEyebrow}>Detail Toko Terpilih</Text>
                    <Text style={s.detailTitle}>{selectedStore.nama}</Text>
                  </View>
                  <TouchableOpacity
                    style={s.detailCloseBtn}
                    onPress={() => setSelectedStoreId(null)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <MaterialIcons name="close" size={18} color={colors.textSecondary} />
                  </TouchableOpacity>
                </View>

                <View style={s.badgeWrapRow}>
                  <View
                    style={[
                      s.statusBadge,
                      {
                        backgroundColor: selectedStore.isOpen
                          ? colors.tagGreenBg
                          : colors.tagRedBg,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        s.statusBadgeText,
                        {
                          color: selectedStore.isOpen
                            ? colors.tagGreenText
                            : colors.tagRedText,
                        },
                      ]}
                    >
                      {selectedStore.isOpen ? 'Buka' : 'Tutup'}
                    </Text>
                  </View>

                  <View style={s.distancePill}>
                    <MaterialIcons name="near-me" size={12} color={colors.textBrand} />
                    <Text style={s.distancePillText}>{selectedStore.distanceLabel}</Text>
                  </View>

                  {selectedStore.hasBarcode && (
                    <View style={s.barcodeBadge}>
                      <MaterialCommunityIcons
                        name="barcode-scan"
                        size={12}
                        color={colors.primary}
                      />
                      <Text style={s.barcodeBadgeText}>Ada Scan Barcode</Text>
                    </View>
                  )}
                </View>

                <View style={s.detailInfoRows}>
                  <View style={s.detailInfoRow}>
                    <MaterialIcons
                      name="place"
                      size={16}
                      color={colors.textSecondary}
                      style={{ marginTop: 1 }}
                    />
                    <Text style={s.detailInfoText}>{selectedStore.alamat}</Text>
                  </View>
                  <View style={s.detailInfoRow}>
                    <MaterialIcons name="schedule" size={16} color={colors.textSecondary} />
                    <Text style={s.detailInfoText}>Jam Buka: {selectedStore.jamBuka} WIB</Text>
                  </View>
                  <View style={s.detailInfoRow}>
                    <MaterialIcons name="phone" size={16} color={colors.textSecondary} />
                    <Text style={s.detailInfoText}>Telepon: {selectedStore.telepon}</Text>
                  </View>
                </View>

                <View style={s.detailActionsRow}>
                  <TouchableOpacity
                    style={s.detailPrimaryBtn}
                    onPress={() => void handleOpenRoute(selectedStore)}
                    activeOpacity={0.85}
                  >
                    <MaterialIcons name="directions" size={17} color="#ffffff" />
                    <Text style={s.detailPrimaryBtnText}>Rute</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={s.detailSecondaryBtn}
                    onPress={() => void handleCallStore(selectedStore)}
                    activeOpacity={0.85}
                  >
                    <MaterialIcons name="call" size={16} color={colors.textPrimary} />
                    <Text style={s.detailSecondaryBtnText}>Telepon</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={s.detailSecondaryBtn}
                    onPress={() => void handleCopyAddress(selectedStore)}
                    activeOpacity={0.85}
                  >
                    <MaterialIcons
                      name={copiedStoreId === selectedStore.id ? 'check' : 'content-copy'}
                      size={16}
                      color={
                        copiedStoreId === selectedStore.id ? colors.primary : colors.textPrimary
                      }
                    />
                    <Text
                      style={[
                        s.detailSecondaryBtnText,
                        copiedStoreId === selectedStore.id && { color: colors.primary },
                      ]}
                    >
                      {copiedStoreId === selectedStore.id ? 'Tersalin!' : 'Salin Alamat'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            <View style={s.searchBox}>
              <Feather name="search" size={17} color={colors.primary} style={{ marginRight: 8 }} />
              <TextInput
                style={s.searchInput}
                placeholder="Cari nama toko atau jalan..."
                placeholderTextColor={colors.textMuted}
                value={searchQuery}
                onChangeText={setSearchQuery}
                autoCapitalize="none"
                returnKeyType="search"
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity
                  onPress={() => setSearchQuery('')}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <MaterialIcons name="close" size={18} color={colors.textMuted} />
                </TouchableOpacity>
              )}
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={s.chipsRow}
            >
              {(
                [
                  { key: 'all', label: 'Semua' },
                  { key: 'open', label: 'Buka Sekarang' },
                  { key: 'nearby', label: 'Terdekat (<3 km)' },
                ] as const
              ).map((chip) => {
                const isActive = activeFilter === chip.key;
                return (
                  <TouchableOpacity
                    key={chip.key}
                    style={[s.filterChip, isActive && s.filterChipActive]}
                    onPress={() => setActiveFilter(chip.key)}
                    activeOpacity={0.8}
                  >
                    <Text style={[s.filterChipText, isActive && s.filterChipTextActive]}>
                      {chip.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <View style={s.sectionHeaderRow}>
              <Text style={s.sectionTitle}>Toko Terdekat</Text>
              <Text style={s.sectionCount}>{filteredStores.length} toko</Text>
            </View>

            {filteredStores.length === 0 ? (
              <View style={s.emptyCard}>
                <MaterialCommunityIcons
                  name="store-search-outline"
                  size={44}
                  color={colors.textMuted}
                />
                <Text style={s.emptyTitle}>Tidak ada toko yang cocok</Text>
                <Text style={s.emptySub}>
                  Coba ubah kata kunci pencarian atau filter jarak/jam buka yang sedang aktif.
                </Text>
                <TouchableOpacity style={s.emptyResetBtn} onPress={resetFilters} activeOpacity={0.85}>
                  <Text style={s.emptyResetBtnText}>Reset Filter</Text>
                </TouchableOpacity>
              </View>
            ) : (
              filteredStores.map((store) => {
                const isSelected = store.id === selectedStoreId;
                return (
                  <TouchableOpacity
                    key={store.id}
                    style={[s.storeCard, isSelected && s.storeCardSelected]}
                    onPress={() => handleSelectStore(store.id, true)}
                    activeOpacity={0.82}
                  >
                    <View style={s.storeHeaderRow}>
                      <View style={{ flex: 1, paddingRight: 8 }}>
                        <Text style={s.storeName}>{store.nama}</Text>
                        <Text style={s.storeAddress} numberOfLines={2}>
                          {store.alamat}
                        </Text>
                      </View>
                      <View style={s.distancePill}>
                        <Text style={s.distancePillText}>{store.distanceLabel}</Text>
                      </View>
                    </View>

                    <View style={s.storeFooterRow}>
                      <View
                        style={[
                          s.statusBadge,
                          {
                            backgroundColor: store.isOpen ? colors.tagGreenBg : colors.tagRedBg,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            s.statusBadgeText,
                            { color: store.isOpen ? colors.tagGreenText : colors.tagRedText },
                          ]}
                        >
                          {store.isOpen ? 'Buka' : 'Tutup'}
                        </Text>
                      </View>

                      <View style={s.hoursBadge}>
                        <MaterialIcons name="schedule" size={12} color={colors.textSecondary} />
                        <Text style={s.hoursBadgeText}>{store.jamBuka}</Text>
                      </View>

                      {store.hasBarcode && (
                        <View style={s.barcodeBadge}>
                          <MaterialCommunityIcons
                            name="barcode-scan"
                            size={12}
                            color={colors.primary}
                          />
                          <Text style={s.barcodeBadgeText}>Ada Scan Barcode</Text>
                        </View>
                      )}
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
          </>
        ) : null}
          </>
        )}
      </ScrollView>

      <Modal
        visible={showManualModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowManualModal(false)}
      >
        <View style={s.modalBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowManualModal(false)} />
          <View style={s.modalContent}>
            <View style={s.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={s.modalTitle}>Pilih Kecamatan di Malang</Text>
                <Text style={s.modalSub}>
                  Pilih area kecamatan untuk menampilkan toko terdekat dengan Scan Barcode.
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setShowManualModal(false)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <MaterialIcons name="close" size={22} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={s.districtList}>
              {MALANG_KECAMATAN_OPTIONS.map((district) => (
                <TouchableOpacity
                  key={district.id}
                  style={s.districtOption}
                  onPress={() => handleSelectManualDistrict(district)}
                  activeOpacity={0.8}
                >
                  <View style={s.districtIcon}>
                    <MaterialIcons name="location-on" size={20} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.districtName}>Kecamatan {district.nama}</Text>
                    <Text style={s.districtMeta}>{district.keterangan}</Text>
                  </View>
                  <MaterialIcons name="chevron-right" size={20} color={colors.textMuted} />
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const createStyles = (C: AppThemeColors) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: C.background,
    },
    appBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 12,
      backgroundColor: C.surface,
      borderBottomWidth: 1,
      borderBottomColor: C.border,
      gap: 10,
    },
    backBtn: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: C.surfaceAlt,
      alignItems: 'center',
      justifyContent: 'center',
    },
    appBarTitleWrap: {
      flex: 1,
    },
    appBarTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: C.textPrimary,
    },
    appBarSub: {
      fontSize: 11,
      color: C.textSecondary,
      marginTop: 1,
    },
    refreshLocBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: C.primarySoftBg,
      borderWidth: 1,
      borderColor: C.primarySoftBorder,
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: 12,
    },
    refreshLocBtnText: {
      fontSize: 12,
      fontWeight: '700',
      color: C.primary,
    },
    scrollContent: {
      padding: 16,
      gap: 14,
    },
    locationSummaryBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: C.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: C.border,
      padding: 12,
      gap: 10,
    },
    locationSummaryLeft: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    locationIconBox: {
      width: 36,
      height: 36,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    locationSummaryTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: C.textPrimary,
    },
    locationSummarySub: {
      fontSize: 11,
      color: C.textSecondary,
      marginTop: 2,
    },
    manualTriggerChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: C.surfaceAlt,
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: C.border,
    },
    manualTriggerText: {
      fontSize: 11,
      fontWeight: '700',
      color: C.textBrand,
    },
    errorCard: {
      backgroundColor: C.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: C.error,
      padding: 14,
      gap: 12,
    },
    errorHeaderRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
    },
    errorIconCircle: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: C.errorBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    errorTitle: {
      fontSize: 14,
      fontWeight: '700',
      color: C.textPrimary,
    },
    errorDesc: {
      fontSize: 12,
      color: C.textSecondary,
      lineHeight: 18,
      marginTop: 3,
    },
    errorActionsRow: {
      flexDirection: 'row',
      gap: 10,
    },
    retryBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: C.primary,
      paddingVertical: 11,
      paddingHorizontal: 12,
      borderRadius: 12,
    },
    retryBtnText: {
      color: '#ffffff',
      fontSize: 13,
      fontWeight: '700',
    },
    manualBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: C.surfaceAlt,
      borderWidth: 1,
      borderColor: C.border,
      paddingVertical: 11,
      paddingHorizontal: 12,
      borderRadius: 12,
    },
    manualBtnText: {
      color: C.textPrimary,
      fontSize: 13,
      fontWeight: '700',
    },
    skeletonContainer: {
      gap: 12,
    },
    skeletonMap: {
      height: 270,
      borderRadius: 18,
      backgroundColor: C.surfaceAlt,
      borderWidth: 1,
      borderColor: C.border,
    },
    skeletonSearch: {
      height: 46,
      borderRadius: 14,
      backgroundColor: C.surfaceAlt,
    },
    skeletonCard: {
      backgroundColor: C.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: C.border,
      padding: 14,
      gap: 10,
    },
    skeletonTitle: {
      height: 16,
      width: '58%',
      borderRadius: 8,
      backgroundColor: C.surfaceAlt,
    },
    skeletonLine: {
      height: 12,
      width: '85%',
      borderRadius: 6,
      backgroundColor: C.surfaceAlt,
    },
    skeletonBadgesRow: {
      flexDirection: 'row',
      gap: 8,
    },
    skeletonBadge: {
      height: 22,
      width: 62,
      borderRadius: 8,
      backgroundColor: C.surfaceAlt,
    },
    skeletonBadgeWide: {
      height: 22,
      width: 120,
      borderRadius: 8,
      backgroundColor: C.surfaceAlt,
    },
    outsideMalangCard: {
      backgroundColor: C.surface,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: C.border,
      padding: 24,
      alignItems: 'center',
      gap: 10,
    },
    outsideIconWrap: {
      width: 68,
      height: 68,
      borderRadius: 34,
      backgroundColor: C.tagYellowBg,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 4,
    },
    outsideTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: C.textPrimary,
      textAlign: 'center',
    },
    outsideSub: {
      fontSize: 13,
      color: C.textSecondary,
      textAlign: 'center',
      lineHeight: 20,
    },
    outsideActionsRow: {
      flexDirection: 'row',
      width: '100%',
      gap: 10,
      marginTop: 8,
    },
    mapCard: {
      backgroundColor: C.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: C.border,
      padding: 10,
      gap: 8,
    },
    mapLegendRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 16,
      paddingTop: 2,
    },
    legendItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    legendDot: {
      width: 9,
      height: 9,
      borderRadius: 4.5,
    },
    legendText: {
      fontSize: 11,
      fontWeight: '600',
      color: C.textSecondary,
    },
    detailCard: {
      backgroundColor: C.surface,
      borderRadius: 18,
      borderWidth: 1.5,
      borderColor: C.primary,
      padding: 15,
      gap: 12,
    },
    detailTopRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
    },
    detailEyebrow: {
      fontSize: 11,
      fontWeight: '700',
      color: C.primary,
      textTransform: 'uppercase',
      letterSpacing: 0.4,
    },
    detailTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: C.textPrimary,
      marginTop: 2,
    },
    detailCloseBtn: {
      width: 30,
      height: 30,
      borderRadius: 10,
      backgroundColor: C.surfaceAlt,
      alignItems: 'center',
      justifyContent: 'center',
    },
    badgeWrapRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: 8,
    },
    detailInfoRows: {
      gap: 7,
    },
    detailInfoRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 8,
    },
    detailInfoText: {
      flex: 1,
      fontSize: 13,
      color: C.textSubtle,
      lineHeight: 18,
    },
    detailActionsRow: {
      flexDirection: 'row',
      gap: 8,
      marginTop: 2,
    },
    detailPrimaryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
      backgroundColor: C.primary,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 12,
    },
    detailPrimaryBtnText: {
      color: '#ffffff',
      fontSize: 12,
      fontWeight: '700',
    },
    detailSecondaryBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
      backgroundColor: C.surfaceAlt,
      borderWidth: 1,
      borderColor: C.border,
      paddingHorizontal: 10,
      paddingVertical: 10,
      borderRadius: 12,
    },
    detailSecondaryBtnText: {
      color: C.textPrimary,
      fontSize: 12,
      fontWeight: '700',
    },
    searchBox: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: C.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: C.border,
      paddingHorizontal: 14,
      height: 46,
    },
    searchInput: {
      flex: 1,
      fontSize: 14,
      color: C.textPrimary,
    },
    chipsRow: {
      flexDirection: 'row',
      gap: 8,
    },
    filterChip: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 999,
      backgroundColor: C.surface,
      borderWidth: 1,
      borderColor: C.border,
    },
    filterChipActive: {
      backgroundColor: C.primary,
      borderColor: C.primary,
    },
    filterChipText: {
      fontSize: 12,
      fontWeight: '700',
      color: C.textSecondary,
    },
    filterChipTextActive: {
      color: '#ffffff',
    },
    sectionHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 2,
    },
    sectionTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: C.textPrimary,
    },
    sectionCount: {
      fontSize: 12,
      fontWeight: '700',
      color: C.textSecondary,
    },
    storeCard: {
      backgroundColor: C.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: C.border,
      padding: 14,
      gap: 10,
    },
    storeCardSelected: {
      borderColor: C.primary,
      borderWidth: 1.5,
      backgroundColor: C.primarySoftBg,
    },
    storeHeaderRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
    },
    storeName: {
      fontSize: 15,
      fontWeight: '700',
      color: C.textPrimary,
    },
    storeAddress: {
      fontSize: 12,
      color: C.textSecondary,
      lineHeight: 17,
      marginTop: 3,
    },
    distancePill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: C.primarySoftBg,
      borderWidth: 1,
      borderColor: C.primarySoftBorder,
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: 10,
    },
    distancePillText: {
      fontSize: 12,
      fontWeight: '800',
      color: C.textBrand,
    },
    storeFooterRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: 8,
    },
    statusBadge: {
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: 8,
    },
    statusBadgeText: {
      fontSize: 11,
      fontWeight: '700',
    },
    hoursBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: C.surfaceAlt,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
    },
    hoursBadgeText: {
      fontSize: 11,
      fontWeight: '600',
      color: C.textSecondary,
    },
    barcodeBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: C.primarySoftBg,
      borderWidth: 1,
      borderColor: C.primarySoftBorder,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
    },
    barcodeBadgeText: {
      fontSize: 11,
      fontWeight: '700',
      color: C.primary,
    },
    emptyCard: {
      backgroundColor: C.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: C.border,
      padding: 28,
      alignItems: 'center',
      gap: 8,
    },
    emptyTitle: {
      fontSize: 15,
      fontWeight: '700',
      color: C.textPrimary,
      marginTop: 4,
    },
    emptySub: {
      fontSize: 12,
      color: C.textSecondary,
      textAlign: 'center',
      lineHeight: 18,
    },
    emptyResetBtn: {
      marginTop: 6,
      backgroundColor: C.primary,
      paddingHorizontal: 16,
      paddingVertical: 9,
      borderRadius: 10,
    },
    emptyResetBtnText: {
      color: '#ffffff',
      fontSize: 12,
      fontWeight: '700',
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: C.modalBackdrop,
      justifyContent: 'center',
      alignItems: 'center',
      padding: 20,
    },
    modalContent: {
      width: '100%',
      maxWidth: 420,
      backgroundColor: C.surface,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: C.border,
      padding: 18,
      gap: 14,
    },
    modalHeader: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 12,
    },
    modalTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: C.textPrimary,
    },
    modalSub: {
      fontSize: 12,
      color: C.textSecondary,
      lineHeight: 17,
      marginTop: 2,
    },
    districtList: {
      gap: 8,
    },
    districtOption: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: C.surfaceAlt,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: C.border,
      padding: 12,
    },
    districtIcon: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: C.primarySoftBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    districtName: {
      fontSize: 14,
      fontWeight: '700',
      color: C.textPrimary,
    },
    districtMeta: {
      fontSize: 11,
      color: C.textSecondary,
      marginTop: 1,
    },
    permissionGateCard: {
      backgroundColor: C.surface,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: C.border,
      padding: 24,
      alignItems: 'center',
      gap: 12,
      marginTop: 8,
    },
    permissionIconCircle: {
      width: 72,
      height: 72,
      borderRadius: 36,
      backgroundColor: C.primarySoftBg,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 4,
    },
    permissionGateTitle: {
      fontSize: 18,
      fontWeight: '800',
      color: C.textPrimary,
      textAlign: 'center',
    },
    permissionGateSub: {
      fontSize: 13,
      color: C.textSecondary,
      textAlign: 'center',
      lineHeight: 20,
    },
    browserGuideBox: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 8,
      backgroundColor: C.primarySoftBg,
      borderWidth: 1,
      borderColor: C.primarySoftBorder,
      borderRadius: 12,
      padding: 12,
      width: '100%',
    },
    browserGuideText: {
      flex: 1,
      fontSize: 12,
      color: C.textBrand,
      lineHeight: 18,
    },
    permissionBtnsCol: {
      width: '100%',
      gap: 10,
      marginTop: 6,
    },
    permissionPrimaryBtn: {
      width: '100%',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: C.primary,
      paddingVertical: 13,
      borderRadius: 14,
    },
    permissionPrimaryBtnText: {
      color: '#ffffff',
      fontSize: 14,
      fontWeight: '700',
    },
    permissionSecondaryBtn: {
      width: '100%',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: C.surfaceAlt,
      borderWidth: 1,
      borderColor: C.border,
      paddingVertical: 12,
      borderRadius: 14,
    },
    permissionSecondaryBtnText: {
      color: C.textPrimary,
      fontSize: 13,
      fontWeight: '700',
    },
    permissionLaterBtn: {
      width: '100%',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 10,
    },
    permissionLaterBtnText: {
      color: C.textSecondary,
      fontSize: 13,
      fontWeight: '600',
    },
  });
