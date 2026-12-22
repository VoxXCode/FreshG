import React, { useMemo, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, MaterialCommunityIcons, MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useIngredients } from '@/hooks/use-ingredients';
import { useAppTheme, type AppThemeColors } from '@/context/theme-context';
import { formatRupiah } from '@/utils/format';
import {
  CATEGORIES,
  STORAGE_LOCATIONS,
  type Category,
  type Ingredient,
  type IngredientStatus,
  type StorageLocation,
} from '@/types/ingredient';

type ScopeFilter = 'all' | 'active' | 'used' | 'discarded';
type GroupByMode = 'category' | 'location';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

const CATEGORY_VISUALS: Record<
  Category,
  { icon: IconName; color: string; bgLight: string; bgDark: string }
> = {
  Sayuran: { icon: 'leaf', color: '#16a34a', bgLight: '#dcfce7', bgDark: '#14532d' },
  'Buah-buahan': { icon: 'food-apple', color: '#e11d48', bgLight: '#ffe4e6', bgDark: '#4c0519' },
  'Daging & Olahan': { icon: 'food-steak', color: '#dc2626', bgLight: '#fee2e2', bgDark: '#450a0a' },
  'Susu & Telur': { icon: 'egg-outline', color: '#d97706', bgLight: '#fef3c7', bgDark: '#451a03' },
  'Bumbu Dapur': { icon: 'chili-mild', color: '#ea580c', bgLight: '#ffedd5', bgDark: '#431407' },
  Herbal: { icon: 'sprout', color: '#0d9488', bgLight: '#ccfbf1', bgDark: '#134e4a' },
  Kering: { icon: 'grain', color: '#7c3aed', bgLight: '#ede9fe', bgDark: '#2e1065' },
};

const LOCATION_VISUALS: Record<
  StorageLocation,
  { icon: IconName; color: string; bgLight: string; bgDark: string }
> = {
  Kulkas: { icon: 'fridge-outline', color: '#0284c7', bgLight: '#e0f2fe', bgDark: '#0c4a6e' },
  Freezer: { icon: 'snowflake', color: '#2563eb', bgLight: '#dbeafe', bgDark: '#1e3a8a' },
  'Suhu Ruang': { icon: 'home-thermometer-outline', color: '#d97706', bgLight: '#fef3c7', bgDark: '#451a03' },
  Lemari: { icon: 'cupboard-outline', color: '#7c3aed', bgLight: '#ede9fe', bgDark: '#2e1065' },
};

const SCOPE_OPTIONS: { id: ScopeFilter; label: string }[] = [
  { id: 'all', label: 'Semua' },
  { id: 'active', label: 'Aktif' },
  { id: 'used', label: 'Terpakai' },
  { id: 'discarded', label: 'Terbuang' },
];

const STATUS_LABEL: Record<IngredientStatus, string> = {
  active: 'Aktif',
  used: 'Terpakai',
  discarded: 'Terbuang',
};

interface BreakdownGroup {
  key: string;
  label: string;
  icon: IconName;
  iconColor: string;
  iconBg: string;
  totalValue: number;
  usedValue: number;
  discardedValue: number;
  activeValue: number;
  itemCount: number;
  pricedCount: number;
  items: Ingredient[];
  sharePercent: number;
}

function getPrice(item: Ingredient): number {
  return typeof item.price === 'number' && Number.isFinite(item.price) && item.price > 0
    ? item.price
    : 0;
}

export default function RekapKeuanganScreen() {
  const router = useRouter();
  const { colors, isDark } = useAppTheme();
  const s = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const { data } = useIngredients();

  const [scope, setScope] = useState<ScopeFilter>('all');
  const [groupBy, setGroupBy] = useState<GroupByMode>('category');
  const [hideAmount, setHideAmount] = useState(false);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/profile');
    }
  }, [router]);

  const allItems = useMemo(() => data ?? [], [data]);

  const summary = useMemo(() => {
    let totalAll = 0;
    let totalActive = 0;
    let totalUsed = 0;
    let totalDiscarded = 0;
    let pricedCount = 0;

    for (const item of allItems) {
      const p = getPrice(item);
      if (p > 0) pricedCount += 1;
      totalAll += p;
      if (item.status === 'active') totalActive += p;
      else if (item.status === 'used') totalUsed += p;
      else if (item.status === 'discarded') totalDiscarded += p;
    }

    const displayTotal =
      scope === 'active'
        ? totalActive
        : scope === 'used'
          ? totalUsed
          : scope === 'discarded'
            ? totalDiscarded
            : totalAll;

    const usedPercent = totalAll > 0 ? Math.round((totalUsed / totalAll) * 100) : 0;
    const wastedPercent = totalAll > 0 ? Math.round((totalDiscarded / totalAll) * 100) : 0;

    let badgeLabel = 'Mulai Catat';
    let badgeBg = colors.surfaceAlt;
    let badgeText = colors.textSecondary;

    if (totalAll > 0) {
      if (totalDiscarded > totalUsed && wastedPercent >= 25) {
        badgeLabel = 'Perlu Cek';
        badgeBg = colors.tagRedBg;
        badgeText = colors.tagRedText;
      } else if (usedPercent >= 40 || totalDiscarded === 0) {
        badgeLabel = 'Hemat';
        badgeBg = colors.tagGreenBg;
        badgeText = colors.tagGreenText;
      } else {
        badgeLabel = 'Waspada';
        badgeBg = colors.tagYellowBg;
        badgeText = colors.tagYellowText;
      }
    }

    return {
      totalAll,
      totalActive,
      totalUsed,
      totalDiscarded,
      displayTotal,
      pricedCount,
      totalCount: allItems.length,
      usedPercent,
      wastedPercent,
      badgeLabel,
      badgeBg,
      badgeText,
    };
  }, [allItems, scope, colors]);

  const scopedItems = useMemo(() => {
    if (scope === 'all') return allItems;
    return allItems.filter((item) => item.status === scope);
  }, [allItems, scope]);

  const allocationCircles = useMemo(() => {
    const bucket = new Map<string, number>();
    let denominator = 0;

    if (groupBy === 'category') {
      for (const cat of CATEGORIES) bucket.set(cat, 0);
      for (const item of scopedItems) {
        const p = getPrice(item);
        bucket.set(item.category, (bucket.get(item.category) ?? 0) + p);
        denominator += p;
      }
      return CATEGORIES.map((cat) => {
        const val = bucket.get(cat) ?? 0;
        const vis = CATEGORY_VISUALS[cat];
        return {
          key: cat,
          label: cat,
          percent: denominator > 0 ? Math.round((val / denominator) * 100) : 0,
          color: vis.color,
          bg: isDark ? vis.bgDark : vis.bgLight,
        };
      });
    }

    for (const loc of STORAGE_LOCATIONS) bucket.set(loc, 0);
    for (const item of scopedItems) {
      const p = getPrice(item);
      bucket.set(item.storageLocation, (bucket.get(item.storageLocation) ?? 0) + p);
      denominator += p;
    }
    return STORAGE_LOCATIONS.map((loc) => {
      const val = bucket.get(loc) ?? 0;
      const vis = LOCATION_VISUALS[loc];
      return {
        key: loc,
        label: loc,
        percent: denominator > 0 ? Math.round((val / denominator) * 100) : 0,
        color: vis.color,
        bg: isDark ? vis.bgDark : vis.bgLight,
      };
    });
  }, [scopedItems, groupBy, isDark]);

  const breakdownGroups = useMemo<BreakdownGroup[]>(() => {
    const map = new Map<string, BreakdownGroup>();
    const totalScopeValue = scopedItems.reduce((sum, item) => sum + getPrice(item), 0);

    for (const item of scopedItems) {
      const key = groupBy === 'category' ? item.category : item.storageLocation;
      const vis =
        groupBy === 'category'
          ? CATEGORY_VISUALS[item.category]
          : LOCATION_VISUALS[item.storageLocation];
      const p = getPrice(item);

      const existing = map.get(key);
      if (existing) {
        existing.totalValue += p;
        existing.itemCount += 1;
        if (p > 0) existing.pricedCount += 1;
        if (item.status === 'active') existing.activeValue += p;
        else if (item.status === 'used') existing.usedValue += p;
        else if (item.status === 'discarded') existing.discardedValue += p;
        existing.items.push(item);
      } else {
        map.set(key, {
          key,
          label: key,
          icon: vis.icon,
          iconColor: vis.color,
          iconBg: isDark ? vis.bgDark : vis.bgLight,
          totalValue: p,
          activeValue: item.status === 'active' ? p : 0,
          usedValue: item.status === 'used' ? p : 0,
          discardedValue: item.status === 'discarded' ? p : 0,
          itemCount: 1,
          pricedCount: p > 0 ? 1 : 0,
          items: [item],
          sharePercent: 0,
        });
      }
    }

    return Array.from(map.values())
      .map((group) => ({
        ...group,
        sharePercent: totalScopeValue > 0 ? Math.round((group.totalValue / totalScopeValue) * 100) : 0,
        items: group.items.sort((a, b) => getPrice(b) - getPrice(a)),
      }))
      .sort((a, b) => b.totalValue - a.totalValue || b.itemCount - a.itemCount);
  }, [scopedItems, groupBy, isDark]);

  const formatMoney = useCallback(
    (amount: number) => (hideAmount ? 'Rp ••••••' : formatRupiah(amount)),
    [hideAmount]
  );

  const scopeTitleLabel =
    scope === 'active'
      ? 'Nilai Stok Aktif'
      : scope === 'used'
        ? 'Nilai Bahan Terpakai'
        : scope === 'discarded'
          ? 'Nilai Bahan Terbuang'
          : 'Total Nilai Bahan';

  return (
    <View style={s.root}>
      <StatusBar barStyle={colors.statusBarStyle} />
      <SafeAreaView edges={['top']} style={s.topSafeArea} />

      <View style={s.headerContainer}>
        <TouchableOpacity
          style={s.headerBtn}
          onPress={handleBack}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityLabel="Kembali"
        >
          <Feather name="arrow-left" size={22} color={colors.textBrand} />
        </TouchableOpacity>

        <Text style={s.headerTitle}>Rekap Keuangan</Text>

        <TouchableOpacity
          style={s.headerBtn}
          onPress={() => router.push('/scan')}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityLabel="Tambah bahan"
        >
          <Feather name="plus" size={22} color={colors.textBrand} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={s.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.summaryCard}>
          <View style={s.summaryTopRow}>
            <Text style={s.summaryLabel}>{scopeTitleLabel}</Text>
            <View style={[s.statusBadge, { backgroundColor: summary.badgeBg }]}>
              <MaterialCommunityIcons name="wallet-outline" size={13} color={summary.badgeText} />
              <Text style={[s.statusBadgeText, { color: summary.badgeText }]}>
                {summary.badgeLabel}
              </Text>
            </View>
          </View>

          <View style={s.totalRow}>
            <Text style={s.totalAmount}>{formatMoney(summary.displayTotal)}</Text>
            <TouchableOpacity
              onPress={() => setHideAmount((prev) => !prev)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityLabel={hideAmount ? 'Tampilkan nominal' : 'Sembunyikan nominal'}
            >
              <Feather
                name={hideAmount ? 'eye-off' : 'eye'}
                size={18}
                color={colors.textSecondary}
              />
            </TouchableOpacity>
          </View>

          <View style={s.deltaRow}>
            <View style={s.deltaItem}>
              <Feather name="trending-up" size={14} color={colors.primary} />
              <Text style={[s.deltaText, { color: colors.primary }]}>
                {formatMoney(summary.totalUsed)} diolah ({summary.usedPercent}%)
              </Text>
            </View>
            {summary.totalDiscarded > 0 && (
              <View style={s.deltaItem}>
                <Feather name="trending-down" size={14} color={colors.error} />
                <Text style={[s.deltaText, { color: colors.error }]}>
                  {formatMoney(summary.totalDiscarded)} terbuang
                </Text>
              </View>
            )}
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={s.circlesRow}
          >
            {allocationCircles.map((circle) => (
              <View key={circle.key} style={s.circleItem}>
                <View style={[s.circleBadge, { backgroundColor: circle.bg }]}>
                  <Text style={[s.circlePercent, { color: circle.color }]}>
                    {circle.percent}%
                  </Text>
                </View>
                <Text style={s.circleLabel} numberOfLines={1}>
                  {circle.label}
                </Text>
              </View>
            ))}
          </ScrollView>

          <View style={s.summaryFooter}>
            <Text style={s.summaryFooterLabel}>Bahan Tercatat Harga</Text>
            <View style={s.summaryFooterRight}>
              <Text style={s.summaryFooterValue}>
                {summary.pricedCount} / {summary.totalCount} bahan
              </Text>
              <MaterialCommunityIcons name="tag-outline" size={15} color={colors.primary} />
            </View>
          </View>
        </View>

        <View style={s.controlsRow}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={s.scopeScroll}
          >
            {SCOPE_OPTIONS.map((opt) => {
              const active = scope === opt.id;
              return (
                <TouchableOpacity
                  key={opt.id}
                  style={[s.scopeChip, active && s.scopeChipActive]}
                  activeOpacity={0.8}
                  onPress={() => {
                    setScope(opt.id);
                    setExpandedKey(null);
                  }}
                >
                  <Text style={[s.scopeChipText, active && s.scopeChipTextActive]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        <View style={s.sectionHeaderRow}>
          <Text style={s.sectionTitle}>
            {groupBy === 'category' ? 'Rincian per Kategori' : 'Rincian per Lokasi'}
          </Text>

          <View style={s.groupToggle}>
            <TouchableOpacity
              style={[s.groupToggleBtn, groupBy === 'category' && s.groupToggleBtnActive]}
              onPress={() => {
                setGroupBy('category');
                setExpandedKey(null);
              }}
              activeOpacity={0.8}
            >
              <Text
                style={[s.groupToggleText, groupBy === 'category' && s.groupToggleTextActive]}
              >
                Kategori
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.groupToggleBtn, groupBy === 'location' && s.groupToggleBtnActive]}
              onPress={() => {
                setGroupBy('location');
                setExpandedKey(null);
              }}
              activeOpacity={0.8}
            >
              <Text
                style={[s.groupToggleText, groupBy === 'location' && s.groupToggleTextActive]}
              >
                Lokasi
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {breakdownGroups.length === 0 ? (
          <View style={s.emptyCard}>
            <View style={s.emptyIconWrap}>
              <MaterialCommunityIcons name="cash-register" size={32} color={colors.primary} />
            </View>
            <Text style={s.emptyTitle}>Belum Ada Data Bahan</Text>
            <Text style={s.emptyDesc}>
              Tambahkan bahan makanan dan isi harganya di halaman Stok Bahan untuk melihat rekap keuangan dapur Anda.
            </Text>
            <View style={s.emptyActions}>
              <TouchableOpacity
                style={s.emptyPrimaryBtn}
                onPress={() => router.push('/stok')}
                activeOpacity={0.85}
              >
                <Text style={s.emptyPrimaryText}>Buka Stok Bahan</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={s.emptySecondaryBtn}
                onPress={() => router.push('/scan')}
                activeOpacity={0.85}
              >
                <Text style={s.emptySecondaryText}>+ Tambah Bahan</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={s.cardsStack}>
            {breakdownGroups.map((group) => {
              const isExpanded = expandedKey === group.key;
              const rightMetricLabel =
                scope === 'used'
                  ? 'Porsi Total'
                  : scope === 'discarded'
                    ? 'Kerugian'
                    : group.discardedValue > 0 && scope !== 'active'
                      ? 'Terbuang'
                      : 'Terpakai';
              const rightMetricValue =
                scope === 'used'
                  ? `${group.sharePercent}%`
                  : scope === 'discarded'
                    ? formatMoney(group.discardedValue)
                    : group.discardedValue > 0 && scope !== 'active'
                      ? formatMoney(group.discardedValue)
                      : formatMoney(group.usedValue);
              const rightMetricColor =
                scope === 'discarded' || (group.discardedValue > 0 && scope !== 'active' && scope !== 'used')
                  ? colors.error
                  : colors.primary;

              return (
                <View key={group.key} style={s.groupCard}>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => setExpandedKey(isExpanded ? null : group.key)}
                  >
                    <View style={s.groupCardTop}>
                      <View style={[s.groupIconWrap, { backgroundColor: group.iconBg }]}>
                        <MaterialCommunityIcons
                          name={group.icon}
                          size={22}
                          color={group.iconColor}
                        />
                      </View>
                      <View style={s.groupTitleCol}>
                        <Text style={s.groupName}>{group.label}</Text>
                        <Text style={s.groupSub}>
                          {group.itemCount} bahan • {group.pricedCount} ada harga
                        </Text>
                      </View>
                      <Feather
                        name={isExpanded ? 'chevron-up' : 'chevron-down'}
                        size={18}
                        color={colors.textMuted}
                      />
                    </View>

                    <View style={s.groupMetricsRow}>
                      <View style={s.groupMetricCol}>
                        <Text style={s.metricLabel}>Total Nilai</Text>
                        <Text style={s.metricValue}>{formatMoney(group.totalValue)}</Text>
                      </View>
                      <View style={[s.groupMetricCol, { alignItems: 'flex-end' }]}>
                        <Text style={s.metricLabel}>{rightMetricLabel}</Text>
                        <Text style={[s.metricValue, { color: rightMetricColor }]}>
                          {rightMetricValue}
                        </Text>
                      </View>
                    </View>
                  </TouchableOpacity>

                  {isExpanded && (
                    <View style={s.expandedList}>
                      {group.items.map((item, idx) => {
                        const itemPrice = getPrice(item);
                        const statusColor =
                          item.status === 'used'
                            ? colors.tagGreenText
                            : item.status === 'discarded'
                              ? colors.tagRedText
                              : colors.textSecondary;
                        const statusBg =
                          item.status === 'used'
                            ? colors.tagGreenBg
                            : item.status === 'discarded'
                              ? colors.tagRedBg
                              : colors.surfaceAlt;
                        return (
                          <TouchableOpacity
                            key={item.id}
                            style={[s.expandedItemRow, idx > 0 && s.expandedDivider]}
                            activeOpacity={0.75}
                            onPress={() => router.push('/stok')}
                          >
                            <View style={s.expandedItemLeft}>
                              <Text style={s.expandedItemName} numberOfLines={1}>
                                {item.name}
                              </Text>
                              <View style={[s.itemStatusTag, { backgroundColor: statusBg }]}>
                                <Text style={[s.itemStatusText, { color: statusColor }]}>
                                  {STATUS_LABEL[item.status]}
                                </Text>
                              </View>
                            </View>
                            <Text
                              style={[
                                s.expandedItemPrice,
                                itemPrice === 0 && { color: colors.textMuted, fontWeight: '500' },
                              ]}
                            >
                              {itemPrice > 0 ? formatMoney(itemPrice) : 'Belum ada harga'}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        )}

        <TouchableOpacity
          style={s.manageStockBtn}
          activeOpacity={0.85}
          onPress={() => router.push('/stok')}
        >
          <MaterialIcons name="inventory-2" size={18} color={colors.textBrand} />
          <Text style={s.manageStockText}>Kelola Harga di Stok Bahan</Text>
          <Feather name="chevron-right" size={18} color={colors.textMuted} />
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

function createStyles(colors: AppThemeColors, isDark: boolean) {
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
    headerBtn: {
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
    scrollContent: {
      paddingHorizontal: 16,
      paddingTop: 16,
      paddingBottom: 40,
      gap: 16,
    },
    summaryCard: {
      backgroundColor: colors.surface,
      borderRadius: 22,
      padding: 18,
      borderWidth: 1,
      borderColor: colors.borderLight,
      gap: 12,
    },
    summaryTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    summaryLabel: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    statusBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
    },
    statusBadgeText: {
      fontSize: 11,
      fontWeight: '700',
    },
    totalRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    totalAmount: {
      fontSize: 30,
      fontWeight: '800',
      color: colors.textPrimary,
      letterSpacing: -0.8,
    },
    deltaRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 12,
      marginTop: -4,
    },
    deltaItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    deltaText: {
      fontSize: 12,
      fontWeight: '700',
    },
    circlesRow: {
      paddingTop: 6,
      paddingBottom: 4,
      gap: 14,
    },
    circleItem: {
      alignItems: 'center',
      width: 64,
      gap: 6,
    },
    circleBadge: {
      width: 52,
      height: 52,
      borderRadius: 26,
      alignItems: 'center',
      justifyContent: 'center',
    },
    circlePercent: {
      fontSize: 13,
      fontWeight: '800',
    },
    circleLabel: {
      fontSize: 11,
      fontWeight: '600',
      color: colors.textSecondary,
      textAlign: 'center',
    },
    summaryFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: 12,
      borderTopWidth: 1,
      borderTopColor: colors.borderLight,
    },
    summaryFooterLabel: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    summaryFooterRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    summaryFooterValue: {
      fontSize: 13,
      fontWeight: '800',
      color: colors.textPrimary,
    },
    controlsRow: {
      marginTop: -2,
    },
    scopeScroll: {
      gap: 8,
    },
    scopeChip: {
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 999,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    scopeChipActive: {
      backgroundColor: colors.chipActiveBg,
      borderColor: colors.chipActiveBg,
    },
    scopeChipText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textSubtle,
    },
    scopeChipTextActive: {
      color: colors.chipActiveText,
      fontWeight: '700',
    },
    sectionHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
      marginTop: 2,
    },
    sectionTitle: {
      fontSize: 15,
      fontWeight: '800',
      color: colors.textPrimary,
      letterSpacing: -0.2,
    },
    groupToggle: {
      flexDirection: 'row',
      backgroundColor: colors.surfaceAlt,
      borderRadius: 10,
      padding: 3,
    },
    groupToggleBtn: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 8,
    },
    groupToggleBtnActive: {
      backgroundColor: colors.surface,
    },
    groupToggleText: {
      fontSize: 11,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    groupToggleTextActive: {
      color: colors.textBrand,
      fontWeight: '700',
    },
    cardsStack: {
      gap: 12,
    },
    groupCard: {
      backgroundColor: colors.surface,
      borderRadius: 20,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.borderLight,
      gap: 12,
    },
    groupCardTop: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    groupIconWrap: {
      width: 44,
      height: 44,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },
    groupTitleCol: {
      flex: 1,
      gap: 2,
    },
    groupName: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.textHeading,
    },
    groupSub: {
      fontSize: 12,
      color: colors.textSecondary,
    },
    groupMetricsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 14,
      paddingTop: 12,
      borderTopWidth: 1,
      borderTopColor: colors.borderLight,
    },
    groupMetricCol: {
      gap: 3,
    },
    metricLabel: {
      fontSize: 11,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    metricValue: {
      fontSize: 15,
      fontWeight: '800',
      color: colors.textPrimary,
    },
    expandedList: {
      marginTop: 2,
      backgroundColor: isDark ? colors.surfaceAlt : colors.surfaceMuted,
      borderRadius: 14,
      paddingHorizontal: 12,
      paddingVertical: 4,
      borderWidth: 1,
      borderColor: colors.borderLight,
    },
    expandedItemRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 10,
      gap: 8,
    },
    expandedDivider: {
      borderTopWidth: 1,
      borderTopColor: colors.borderLight,
    },
    expandedItemLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      flex: 1,
    },
    expandedItemName: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.textHeading,
      flexShrink: 1,
    },
    itemStatusTag: {
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: 6,
    },
    itemStatusText: {
      fontSize: 10,
      fontWeight: '700',
    },
    expandedItemPrice: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.textBrand,
    },
    emptyCard: {
      backgroundColor: colors.surface,
      borderRadius: 22,
      padding: 24,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.borderLight,
      gap: 10,
    },
    emptyIconWrap: {
      width: 60,
      height: 60,
      borderRadius: 30,
      backgroundColor: colors.primarySoftBg,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 2,
    },
    emptyTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: colors.textPrimary,
    },
    emptyDesc: {
      fontSize: 13,
      color: colors.textSecondary,
      textAlign: 'center',
      lineHeight: 19,
    },
    emptyActions: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 6,
    },
    emptyPrimaryBtn: {
      backgroundColor: colors.primary,
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 12,
    },
    emptyPrimaryText: {
      fontSize: 13,
      fontWeight: '700',
      color: '#ffffff',
    },
    emptySecondaryBtn: {
      backgroundColor: colors.primarySoftBg,
      borderWidth: 1,
      borderColor: colors.primarySoftBorder,
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 12,
    },
    emptySecondaryText: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.textBrand,
    },
    manageStockBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderLight,
      borderRadius: 16,
      paddingVertical: 14,
      paddingHorizontal: 16,
    },
    manageStockText: {
      flex: 1,
      fontSize: 14,
      fontWeight: '700',
      color: colors.textBrand,
    },
  });
}
