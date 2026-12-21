import { useState, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAppTheme, type AppThemeColors } from '@/context/theme-context';
import { useMotionSensor } from '@/hooks/use-motion-sensor';
import { useRecipes } from '@/hooks/use-recipes';
import type { Recipe } from '@/types/recipe';

const AXIS_COLORS = {
  x: '#ef4444',
  y: '#22c55e',
  z: '#3b82f6',
};

export default function SensorScreen() {
  const router = useRouter();
  const { colors, isDark } = useAppTheme();
  const s = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const { data: recipes } = useRecipes();
  const [surpriseRecipe, setSurpriseRecipe] = useState<Recipe | null>(null);

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/profile');
    }
  }, [router]);

  const handleShakeAction = useCallback(() => {
    if (!recipes || recipes.length === 0) return;
    const randomIndex = Math.floor(Math.random() * recipes.length);
    setSurpriseRecipe(recipes[randomIndex]);
  }, [recipes]);

  const {
    data,
    history,
    isActive,
    isShaking,
    shakeCount,
    isAvailable,
    setIsActive,
    simulateShake,
    magnitude,
  } = useMotionSensor({
    updateInterval: 100,
    shakeThreshold: 1.45,
    onShake: handleShakeAction,
  });

  const currentRecipe = useMemo(() => {
    if (surpriseRecipe) return surpriseRecipe;
    return recipes?.[0] ?? null;
  }, [surpriseRecipe, recipes]);

  return (
    <SafeAreaView edges={['top']} style={s.safeArea}>
      <StatusBar barStyle={colors.statusBarStyle} />

      <View style={s.appBar}>
        <TouchableOpacity style={s.backBtn} onPress={handleBack} activeOpacity={0.7}>
          <MaterialIcons name="arrow-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={s.appBarTitleWrap}>
          <Text style={s.appBarTitle}>Sensor Perangkat</Text>
          <Text style={s.appBarSub}>Week 7 • Accelerometer & Shake API</Text>
        </View>
        <TouchableOpacity
          style={s.cameraShortcut}
          onPress={() => router.push('/scan')}
          activeOpacity={0.8}
        >
          <MaterialIcons name="photo-camera" size={20} color={colors.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={s.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={s.statusCard}>
          <View style={s.statusHeader}>
            <View style={s.statusLeft}>
              <View style={[s.statusDot, isActive ? s.statusDotActive : s.statusDotInactive]} />
              <Text style={s.statusLabel}>
                {isActive ? 'Sensor Accelerometer Aktif (100ms)' : 'Sensor Dijeda'}
              </Text>
            </View>
            <TouchableOpacity
              style={s.pauseBtn}
              onPress={() => setIsActive(prev => !prev)}
              activeOpacity={0.7}
            >
              <Text style={s.pauseBtnTxt}>{isActive ? 'Jeda' : 'Aktifkan'}</Text>
            </TouchableOpacity>
          </View>
          {!isAvailable && (
            <Text style={s.warningTxt}>
              Catatan: Berjalan di mode Web/Simulator. Gunakan tombol simulasi di bawah untuk menguji pergerakan goyang.
            </Text>
          )}
        </View>

        <View style={s.metricsRow}>
          <View style={[s.metricCard, { borderTopColor: AXIS_COLORS.x }]}>
            <Text style={[s.axisTitle, { color: AXIS_COLORS.x }]}>Sumbu X</Text>
            <Text style={s.axisSub}>Kiri - Kanan</Text>
            <Text style={s.axisVal}>{data.x.toFixed(2)}</Text>
            <Text style={s.axisUnit}>m/s²</Text>
            <View style={s.levelTrack}>
              <View
                style={[
                  s.levelFill,
                  {
                    backgroundColor: AXIS_COLORS.x,
                    width: `${Math.min(Math.abs(data.x) * 50, 100)}%`,
                  },
                ]}
              />
            </View>
          </View>

          <View style={[s.metricCard, { borderTopColor: AXIS_COLORS.y }]}>
            <Text style={[s.axisTitle, { color: AXIS_COLORS.y }]}>Sumbu Y</Text>
            <Text style={s.axisSub}>Atas - Bawah</Text>
            <Text style={s.axisVal}>{data.y.toFixed(2)}</Text>
            <Text style={s.axisUnit}>m/s²</Text>
            <View style={s.levelTrack}>
              <View
                style={[
                  s.levelFill,
                  {
                    backgroundColor: AXIS_COLORS.y,
                    width: `${Math.min(Math.abs(data.y) * 50, 100)}%`,
                  },
                ]}
              />
            </View>
          </View>

          <View style={[s.metricCard, { borderTopColor: AXIS_COLORS.z }]}>
            <Text style={[s.axisTitle, { color: AXIS_COLORS.z }]}>Sumbu Z</Text>
            <Text style={s.axisSub}>Depan - Belakang</Text>
            <Text style={s.axisVal}>{data.z.toFixed(2)}</Text>
            <Text style={s.axisUnit}>m/s²</Text>
            <View style={s.levelTrack}>
              <View
                style={[
                  s.levelFill,
                  {
                    backgroundColor: AXIS_COLORS.z,
                    width: `${Math.min(Math.abs(data.z) * 50, 100)}%`,
                  },
                ]}
              />
            </View>
          </View>
        </View>

        <View style={s.chartCard}>
          <View style={s.chartHeader}>
            <Text style={s.chartTitle}>Grafik Perubahan Nilai Real-time</Text>
            <View style={s.legendRow}>
              <View style={s.legendItem}>
                <View style={[s.legendDot, { backgroundColor: AXIS_COLORS.x }]} />
                <Text style={s.legendTxt}>X</Text>
              </View>
              <View style={s.legendItem}>
                <View style={[s.legendDot, { backgroundColor: AXIS_COLORS.y }]} />
                <Text style={s.legendTxt}>Y</Text>
              </View>
              <View style={s.legendItem}>
                <View style={[s.legendDot, { backgroundColor: AXIS_COLORS.z }]} />
                <Text style={s.legendTxt}>Z</Text>
              </View>
            </View>
          </View>

          <View style={s.graphBarsWrap}>
            {history.map((pt, index) => (
              <View key={index} style={s.graphColumn}>
                <View
                  style={[
                    s.graphBar,
                    {
                      backgroundColor: AXIS_COLORS.x,
                      height: Math.max(Math.min(Math.abs(pt.x) * 22, 60), 4),
                    },
                  ]}
                />
                <View
                  style={[
                    s.graphBar,
                    {
                      backgroundColor: AXIS_COLORS.y,
                      height: Math.max(Math.min(Math.abs(pt.y) * 22, 60), 4),
                    },
                  ]}
                />
                <View
                  style={[
                    s.graphBar,
                    {
                      backgroundColor: AXIS_COLORS.z,
                      height: Math.max(Math.min(Math.abs(pt.z) * 22, 60), 4),
                    },
                  ]}
                />
              </View>
            ))}
          </View>
          <Text style={s.graphFooterTxt}>Magnitudo Total Akselerasi: {magnitude.toFixed(2)} G</Text>
        </View>

        <View style={[s.shakeSection, isShaking && s.shakeSectionActive]}>
          <View style={s.shakeHeader}>
            <View style={s.shakeHeaderLeft}>
              <View style={[s.shakeIconWrap, isShaking && s.shakeIconWrapActive]}>
                <MaterialCommunityIcons
                  name="vibrate"
                  size={24}
                  color={isShaking ? '#ffffff' : colors.primary}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.shakeTitle}>
                  {isShaking ? 'Goyang Terdeteksi! 📳' : 'Interaksi Goyang (Shake)'}
                </Text>
                <Text style={s.shakeSub}>
                  {isShaking
                    ? 'Getaran aktif • Mengacak resep bahan...'
                    : 'Goyangkan ponsel untuk mengacak ide resep'}
                </Text>
              </View>
            </View>
            <View style={s.shakeCountBadge}>
              <Text style={s.shakeCountTxt}>{shakeCount}x Goyang</Text>
            </View>
          </View>

          <TouchableOpacity
            style={s.simulateBtn}
            onPress={simulateShake}
            activeOpacity={0.8}
          >
            <MaterialIcons name="touch-app" size={18} color={colors.primary} />
            <Text style={s.simulateBtnTxt}>Simulasikan Goyang Handphone (Test Shake)</Text>
          </TouchableOpacity>

          {currentRecipe && (
            <View style={s.recipeCard}>
              <Text style={s.recipeBadge}>🎉 Resep Terpilih dari Kocokan Anda</Text>
              <View style={s.recipeRow}>
                <Image source={{ uri: currentRecipe.imageUrl }} style={s.recipeImage} contentFit="cover" />
                <View style={s.recipeDetails}>
                  <Text style={s.recipeName}>{currentRecipe.title}</Text>
                  <Text style={s.recipeDesc} numberOfLines={2}>{currentRecipe.description}</Text>
                  <View style={s.recipeMeta}>
                    <MaterialIcons name="schedule" size={14} color={colors.primary} />
                    <Text style={s.recipeMetaTxt}>{currentRecipe.cookTimeMinutes} menit</Text>
                    <Text style={s.recipeMetaTxt}>• Sisa stok cocok</Text>
                  </View>
                </View>
              </View>
            </View>
          )}
        </View>

        <TouchableOpacity
          style={s.cameraCardLink}
          onPress={() => router.push('/scan')}
          activeOpacity={0.8}
        >
          <View style={s.cameraCardLeft}>
            <View style={s.cameraIconCircle}>
              <MaterialIcons name="qr-code-scanner" size={24} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.cameraCardTitle}>Buka Sensor Kamera</Text>
              <Text style={s.cameraCardSub}>Scan barcode kemasan atau foto bahan makanan</Text>
            </View>
          </View>
          <MaterialIcons name="chevron-right" size={24} color={colors.textMuted} />
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

function createStyles(colors: AppThemeColors, isDark: boolean) {
  return StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.background,
    },
    appBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 12,
      backgroundColor: colors.background,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderLight,
    },
    backBtn: {
      padding: 6,
      borderRadius: 8,
    },
    appBarTitleWrap: {
      flex: 1,
      marginLeft: 10,
    },
    appBarTitle: {
      fontSize: 18,
      fontWeight: '800',
      color: colors.textPrimary,
    },
    appBarSub: {
      fontSize: 11,
      color: colors.textSecondary,
      fontWeight: '600',
    },
    cameraShortcut: {
      padding: 8,
      borderRadius: 99,
      backgroundColor: colors.primarySoftBg,
      borderWidth: 1,
      borderColor: colors.primarySoftBorder,
    },
    scrollContent: {
      padding: 16,
      gap: 16,
      paddingBottom: 40,
    },
    statusCard: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: 14,
      borderWidth: 1,
      borderColor: colors.borderLight,
    },
    statusHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    statusLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      flex: 1,
    },
    statusDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
    },
    statusDotActive: {
      backgroundColor: colors.primary,
    },
    statusDotInactive: {
      backgroundColor: colors.textMuted,
    },
    statusLabel: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.textPrimary,
      flexShrink: 1,
    },
    pauseBtn: {
      backgroundColor: colors.primarySoftBg,
      borderWidth: 1,
      borderColor: colors.primarySoftBorder,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 8,
    },
    pauseBtnTxt: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.textBrand,
    },
    warningTxt: {
      fontSize: 11,
      color: colors.tagYellowText,
      backgroundColor: colors.tagYellowBg,
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: 10,
      marginTop: 10,
      lineHeight: 16,
    },
    metricsRow: {
      flexDirection: 'row',
      gap: 10,
    },
    metricCard: {
      flex: 1,
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: 12,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.borderLight,
      borderTopWidth: 4,
    },
    axisTitle: {
      fontSize: 14,
      fontWeight: '800',
    },
    axisSub: {
      fontSize: 9,
      color: colors.textSecondary,
      marginBottom: 6,
    },
    axisVal: {
      fontSize: 18,
      fontWeight: '800',
      color: colors.textPrimary,
    },
    axisUnit: {
      fontSize: 10,
      color: colors.textSecondary,
      marginBottom: 8,
    },
    levelTrack: {
      width: '100%',
      height: 4,
      backgroundColor: colors.surfaceAlt,
      borderRadius: 99,
      overflow: 'hidden',
    },
    levelFill: {
      height: '100%',
      borderRadius: 99,
    },
    chartCard: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.borderLight,
    },
    chartHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 14,
    },
    chartTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    legendRow: {
      flexDirection: 'row',
      gap: 8,
    },
    legendItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    legendDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    legendTxt: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.textSubtle,
    },
    graphBarsWrap: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      height: 70,
      paddingBottom: 4,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderLight,
    },
    graphColumn: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: 2,
    },
    graphBar: {
      width: 5,
      borderRadius: 2,
    },
    graphFooterTxt: {
      fontSize: 11,
      color: colors.textSecondary,
      marginTop: 8,
      textAlign: 'center',
      fontWeight: '600',
    },
    shakeSection: {
      backgroundColor: colors.surface,
      borderRadius: 20,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.borderLight,
      gap: 14,
    },
    shakeSectionActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primarySoftBg,
    },
    shakeHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    shakeHeaderLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      flex: 1,
    },
    shakeIconWrap: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: colors.primarySoftBg,
      borderWidth: 1,
      borderColor: colors.primarySoftBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    shakeIconWrapActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    shakeTitle: {
      fontSize: 15,
      fontWeight: '800',
      color: colors.textPrimary,
    },
    shakeSub: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 2,
    },
    shakeCountBadge: {
      backgroundColor: colors.primarySoftBg,
      borderWidth: 1,
      borderColor: colors.primarySoftBorder,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 99,
    },
    shakeCountTxt: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.textBrand,
    },
    simulateBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: colors.primarySoftBg,
      borderWidth: 1,
      borderColor: colors.primarySoftBorder,
      paddingVertical: 10,
      borderRadius: 12,
    },
    simulateBtnTxt: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.textBrand,
    },
    recipeCard: {
      backgroundColor: isDark ? colors.surfaceAlt : colors.surface,
      borderRadius: 14,
      padding: 12,
      borderWidth: 1,
      borderColor: colors.primarySoftBorder,
      gap: 10,
    },
    recipeBadge: {
      fontSize: 11,
      fontWeight: '800',
      color: colors.tagGreenText,
      backgroundColor: colors.tagGreenBg,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 6,
      alignSelf: 'flex-start',
    },
    recipeRow: {
      flexDirection: 'row',
      gap: 12,
    },
    recipeImage: {
      width: 60,
      height: 60,
      borderRadius: 10,
    },
    recipeDetails: {
      flex: 1,
      justifyContent: 'center',
      gap: 2,
    },
    recipeName: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    recipeDesc: {
      fontSize: 11,
      color: colors.textSecondary,
      lineHeight: 15,
    },
    recipeMeta: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      marginTop: 2,
    },
    recipeMetaTxt: {
      fontSize: 11,
      color: colors.textBrand,
      fontWeight: '600',
    },
    cameraCardLink: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.borderLight,
    },
    cameraCardLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      flex: 1,
    },
    cameraIconCircle: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: colors.primarySoftBg,
      borderWidth: 1,
      borderColor: colors.primarySoftBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cameraCardTitle: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    cameraCardSub: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 2,
    },
  });
}
