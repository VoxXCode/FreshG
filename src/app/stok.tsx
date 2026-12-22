import React, { useMemo, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  Modal,
  Pressable,
  Alert,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons, MaterialCommunityIcons, Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { BottomTabInset } from '@/constants/theme';
import { useIngredients } from '@/hooks/use-ingredients';
import { useNotificationCenter } from '@/context/notification-context';
import { useAppTheme, type AppThemeColors } from '@/context/theme-context';
import { useAppTranslation, type TranslationDictionary } from '@/constants/translations';
import { ApiStateView } from '@/components/ui/api-state-view';
import { OfflineBanner } from '@/components/ui/offline-banner';
import { formatRupiah } from '@/utils/format';
import {
  type Category,
  type Ingredient,
  type StorageLocation,
  getDaysUntilExpiry,
  getFreshnessPercent,
} from '@/types/ingredient';

interface FilterTab {
  id: string;
  labelKey: keyof TranslationDictionary['stok']['tabs'];
  type: 'all' | 'category' | 'location' | 'status';
}

const FILTER_TABS: FilterTab[] = [
  { id: 'all', labelKey: 'all', type: 'all' },
  { id: 'Sayuran', labelKey: 'veggies', type: 'category' },
  { id: 'Daging & Olahan', labelKey: 'meat', type: 'category' },
  { id: 'Buah-buahan', labelKey: 'fruits', type: 'category' },
  { id: 'Susu & Telur', labelKey: 'dairyEggs', type: 'category' },
  { id: 'Bumbu Dapur', labelKey: 'pantry', type: 'category' },
  { id: 'Kulkas', labelKey: 'fridge', type: 'location' },
  { id: 'Freezer', labelKey: 'freezer', type: 'location' },
  { id: 'kritis', labelKey: 'critical', type: 'status' },
];

interface IngredientVisual {
  bg: string;
  iconName: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  iconColor: string;
}

function getIngredientVisual(name: string, category: Category): IngredientVisual {
  const n = name.toLowerCase();

  if (n.includes('telur') || n.includes('egg') || n.includes('ceplok') || n.includes('dadar')) {
    return { bg: '#fef3c7', iconName: 'egg-fried', iconColor: '#d97706' };
  }
  if (n.includes('salad') || n.includes('selada')) {
    return { bg: '#dcfce7', iconName: 'bowl-mix', iconColor: '#16a34a' };
  }
  if (n.includes('roti') || n.includes('toast') || n.includes('bread')) {
    return { bg: '#ffedd5', iconName: 'bread-slice', iconColor: '#c2410c' };
  }
  if (n.includes('salmon') || n.includes('ikan') || n.includes('fish') || n.includes('tuna')) {
    return { bg: '#e0f2fe', iconName: 'fish', iconColor: '#0284c7' };
  }
  if (n.includes('sup') || n.includes('soup') || n.includes('soto') || n.includes('rawon') || n.includes('kuah')) {
    return { bg: '#fef9c3', iconName: 'pot-steam', iconColor: '#ca8a04' };
  }
  if (n.includes('ayam') || n.includes('chicken') || n.includes('bebek')) {
    return { bg: '#fed7aa', iconName: 'food-drumstick', iconColor: '#ea580c' };
  }
  if (n.includes('daging') || n.includes('steak') || n.includes('sapi') || n.includes('beef')) {
    return { bg: '#ffe4e6', iconName: 'food-steak', iconColor: '#e11d48' };
  }
  if (n.includes('jamur') || n.includes('mushroom')) {
    return { bg: '#f5d0fe', iconName: 'mushroom', iconColor: '#a21caf' };
  }
  if (n.includes('kue') || n.includes('cake') || n.includes('dessert') || n.includes('cokelat')) {
    return { bg: '#fce7f3', iconName: 'cupcake', iconColor: '#db2777' };
  }
  if (n.includes('bayam') || n.includes('kangkung') || n.includes('sawi') || n.includes('brokoli') || n.includes('wortel')) {
    return { bg: '#dcfce7', iconName: 'sprout', iconColor: '#15803d' };
  }
  if (n.includes('apel') || n.includes('pisang') || n.includes('jeruk') || n.includes('mangga') || n.includes('anggur')) {
    return { bg: '#fce7f3', iconName: 'food-apple', iconColor: '#e11d48' };
  }
  if (n.includes('susu') || n.includes('milk') || n.includes('keju') || n.includes('cheese') || n.includes('yogurt')) {
    return { bg: '#e0f2fe', iconName: 'cup-water', iconColor: '#0284c7' };
  }
  if (n.includes('bawang') || n.includes('cabai') || n.includes('chili') || n.includes('jahe') || n.includes('kunyit')) {
    return { bg: '#ffedd5', iconName: 'chili-mild', iconColor: '#ea580c' };
  }

  switch (category) {
    case 'Sayuran':
      return { bg: '#dcfce7', iconName: 'sprout', iconColor: '#16a34a' };
    case 'Buah-buahan':
      return { bg: '#fce7f3', iconName: 'food-apple', iconColor: '#db2777' };
    case 'Daging & Olahan':
      return { bg: '#ffe4e6', iconName: 'food-steak', iconColor: '#e11d48' };
    case 'Susu & Telur':
      return { bg: '#fef3c7', iconName: 'egg-fried', iconColor: '#d97706' };
    case 'Bumbu Dapur':
      return { bg: '#ffedd5', iconName: 'chili-mild', iconColor: '#ea580c' };
    case 'Herbal':
      return { bg: '#ecfdf5', iconName: 'leaf', iconColor: '#059669' };
    case 'Kering':
    default:
      return { bg: '#f3f4f6', iconName: 'grain', iconColor: '#64748b' };
  }
}

type StokStyles = ReturnType<typeof createStyles>;

const IngredientCard = React.memo(function IngredientCard({
  item,
  onSelect,
  s,
  colors,
  t,
}: {
  item: Ingredient;
  onSelect: (item: Ingredient) => void;
  s: StokStyles;
  colors: AppThemeColors;
  t: TranslationDictionary;
}) {
  const visual = getIngredientVisual(item.name, item.category);
  const daysLeft = getDaysUntilExpiry(item.expiryDate);
  const isUrgent = daysLeft <= 2;

  let timeLabel = `${daysLeft} ${t.stok.daysUnit}`;
  if (daysLeft < 0) timeLabel = t.stok.expired;
  else if (daysLeft === 0) timeLabel = t.stok.today;

  return (
    <TouchableOpacity
      style={s.card}
      activeOpacity={0.85}
      onPress={() => onSelect(item)}
    >
      <View style={[s.cardThumbnail, { backgroundColor: visual.bg }]}>
        <MaterialCommunityIcons
          name={visual.iconName}
          size={28}
          color={visual.iconColor}
        />
      </View>

      <View style={s.cardMiddle}>
        <View style={s.cardTitleRow}>
          <Text style={s.cardTitle} numberOfLines={1}>
            {item.name}
          </Text>
          {typeof item.price === 'number' && item.price > 0 && (
            <View style={s.cardPricePill}>
              <Text style={s.cardPriceText}>{formatRupiah(item.price)}</Text>
            </View>
          )}
        </View>
        <View style={s.cardMetaRow}>
          <MaterialIcons
            name="access-time"
            size={13}
            color={isUrgent ? colors.accentRed : colors.textSecondary}
          />
          <Text style={[s.cardMetaText, isUrgent && s.cardMetaTextAlert]}>
            {timeLabel}
          </Text>
          <Text style={s.cardMetaDot}>•</Text>
          <Text style={s.cardMetaText}>
            {item.storageLocation}{item.quantity ? ` (${item.quantity})` : ''}
          </Text>
        </View>
      </View>

      <MaterialIcons name="chevron-right" size={24} color={colors.textMuted} />
    </TouchableOpacity>
  );
});

export default function StokScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { t } = useAppTranslation();
  const s = useMemo(() => createStyles(colors), [colors]);
  const {
    data,
    loading,
    isRetrying,
    error,
    refetch,
    updateIngredient,
    updateIngredientStatus,
  } = useIngredients();
  const { addNotification } = useNotificationCenter();

  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<string>('all');

  const [selectedItemForDetail, setSelectedItemForDetail] = useState<Ingredient | null>(null);

  const [editingItem, setEditingItem] = useState<Ingredient | null>(null);
  const [editForm, setEditForm] = useState<{
    name: string;
    quantity: string;
    price: string;
    storageLocation: StorageLocation;
  }>({
    name: '',
    quantity: '',
    price: '',
    storageLocation: 'Kulkas',
  });

  const activeIngredients = useMemo<Ingredient[]>(() => {
    return (data ?? [])
      .filter(i => i.status === 'active')
      .sort((a, b) => a.expiryDate.getTime() - b.expiryDate.getTime());
  }, [data]);

  const filteredIngredients = useMemo(() => {
    let list = activeIngredients;

    const tabObj = FILTER_TABS.find(t => t.id === activeTab);
    if (tabObj && tabObj.type !== 'all') {
      if (tabObj.type === 'category') {
        list = list.filter(item => item.category === tabObj.id);
      } else if (tabObj.type === 'location') {
        list = list.filter(item => item.storageLocation === tabObj.id);
      } else if (tabObj.type === 'status' && tabObj.id === 'kritis') {
        list = list.filter(item => getDaysUntilExpiry(item.expiryDate) <= 2);
      }
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        item =>
          item.name.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          item.storageLocation.toLowerCase().includes(q) ||
          (item.quantity && item.quantity.toLowerCase().includes(q))
      );
    }

    return list;
  }, [activeIngredients, activeTab, searchQuery]);

  const handleSelectDetail = useCallback((item: Ingredient) => {
    setSelectedItemForDetail(item);
  }, []);

  const handleOpenEdit = useCallback((item: Ingredient) => {
    setEditingItem(item);
    setEditForm({
      name: item.name,
      quantity: item.quantity ?? '',
      price: typeof item.price === 'number' && item.price > 0 ? String(Math.round(item.price)) : '',
      storageLocation: item.storageLocation,
    });
  }, []);

  const handleSaveEdit = useCallback(async () => {
    if (!editingItem) return;
    if (!editForm.name.trim()) {
      Alert.alert(t.common.attention, t.stok.emptyNameWarning);
      return;
    }
    const priceDigits = editForm.price.replace(/[^0-9]/g, '');
    const parsedPrice = priceDigits ? Number(priceDigits) : null;
    try {
      await updateIngredient(editingItem.id, {
        name: editForm.name.trim(),
        quantity: editForm.quantity.trim() || undefined,
        price: parsedPrice,
        storageLocation: editForm.storageLocation,
      });
      addNotification({
        title: `"${editForm.name.trim()}" ${t.stok.notifUpdatedTitle}`,
        subtitle: `${t.stok.notifSavedIn} ${editForm.storageLocation}${editForm.quantity.trim() ? ` (${editForm.quantity.trim()})` : ''}.`,
        iconName: 'fridge-outline',
        iconColor: '#064e3b',
        iconBg: '#dcfce7',
        targetScreen: '/stok',
      });
      setEditingItem(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan perubahan bahan.';
      Alert.alert(t.common.error, msg);
    }
  }, [editingItem, editForm, updateIngredient, addNotification, t]);

  const handleDelete = useCallback((item: Ingredient) => {
    const confirmDelete = () => {
      void updateIngredientStatus(item.id, 'discarded');
      addNotification({
        title: `"${item.name}" ${t.stok.notifDeletedTitle}`,
        subtitle: `${t.stok.notifDeletedSubPrefix} ${item.storageLocation} ${t.stok.notifDeletedSubSuffix}`,
        iconName: 'delete-outline',
        iconColor: '#dc2626',
        iconBg: '#fee2e2',
        targetScreen: '/stok',
      });
    };

    if (Platform.OS === 'web') {
      const ok = window.confirm(`${t.stok.deleteConfirmPrefix} "${item.name}" ${t.stok.deleteConfirmSuffix}`);
      if (ok) {
        confirmDelete();
      }
      return;
    }

    Alert.alert(
      t.stok.deleteTitle,
      `${t.stok.deleteConfirmPrefix} "${item.name}" ${t.stok.deleteConfirmSuffix}`,
      [
        { text: t.common.cancel, style: 'cancel' },
        {
          text: t.common.delete,
          style: 'destructive',
          onPress: confirmDelete,
        },
      ]
    );
  }, [updateIngredientStatus, addNotification, t]);

  const handleUse = useCallback((item: Ingredient) => {
    const confirmUse = () => {
      void updateIngredientStatus(item.id, 'used');
      addNotification({
        title: `"${item.name}" ${t.stok.notifUsedTitleSuffix}`,
        subtitle: `${t.stok.notifUsedSubPrefix} ${item.storageLocation} ${t.stok.notifUsedSubSuffix}`,
        iconName: 'pot-steam-outline',
        iconColor: '#16a34a',
        iconBg: '#dcfce7',
        targetScreen: '/stok',
      });
    };

    if (Platform.OS === 'web') {
      const ok = window.confirm(`${t.stok.useConfirmPrefix} "${item.name}" ${t.stok.useConfirmSuffix}`);
      if (ok) {
        confirmUse();
      }
      return;
    }

    Alert.alert(
      t.stok.useTitle,
      `${t.stok.useConfirmPrefix} "${item.name}" ${t.stok.useConfirmSuffix}`,
      [
        { text: t.common.cancel, style: 'cancel' },
        {
          text: t.stok.useConfirmBtn,
          onPress: confirmUse,
        },
      ]
    );
  }, [updateIngredientStatus, addNotification, t]);

  return (
    <View style={s.root}>
      <StatusBar barStyle={colors.statusBarStyle} />
      <SafeAreaView edges={['top']} style={s.topSafeArea} />

      <View style={s.headerContainer}>
        <Text style={s.headerTitle}>{t.stok.title}</Text>

        <TouchableOpacity
          style={s.roundBtn}
          activeOpacity={0.8}
          onPress={() => router.push('/scan')}
          accessibilityLabel={t.stok.scanA11y}
        >
          <MaterialCommunityIcons name="camera-plus-outline" size={20} color={colors.textHeading} />
        </TouchableOpacity>
      </View>

      <OfflineBanner onRetryAll={refetch} />

      <View style={s.searchContainer}>
        <View style={s.searchBar}>
          <Feather name="search" size={17} color={colors.textBrand} style={s.searchIcon} />
          <TextInput
            style={s.searchInput}
            placeholder={t.stok.searchPlaceholder}
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
            autoCapitalize="none"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity
              onPress={() => setSearchQuery('')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={{ marginRight: 4 }}
            >
              <MaterialIcons name="close" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <View style={s.filterContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.filterScroll}
        >
          {FILTER_TABS.map(tab => {
            const isActive = activeTab === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                style={[s.filterChip, isActive ? s.filterChipActive : s.filterChipInactive]}
                activeOpacity={0.8}
                onPress={() => setActiveTab(tab.id)}
              >
                <Text
                  style={[
                    s.filterChipText,
                    isActive ? s.filterChipTextActive : s.filterChipTextInactive,
                  ]}
                >
                  {t.stok.tabs[tab.labelKey]}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={[
          s.listContainer,
          { paddingBottom: BottomTabInset + 40 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <ApiStateView
          loading={loading}
          isRetrying={isRetrying}
          error={error}
          isEmpty={false}
          onRetry={refetch}
        >
          {activeIngredients.length === 0 && !searchQuery.trim() && activeTab === 'all' ? (
            <View style={s.emptyStateWrap}>
              <View style={s.emptyStateCard}>
                <View style={s.emptyIconBadge}>
                  <MaterialCommunityIcons
                    name="fridge-outline"
                    size={38}
                    color={colors.primary}
                  />
                </View>
                <Text style={s.emptyStateTitle}>{t.stok.emptyStockTitle}</Text>
                <Text style={s.emptyStateDesc}>{t.stok.emptyStockSub}</Text>
                <TouchableOpacity
                  style={s.emptyAddBtn}
                  activeOpacity={0.85}
                  onPress={() => router.push('/scan')}
                >
                  <MaterialCommunityIcons name="camera-plus-outline" size={18} color="#ffffff" />
                  <Text style={s.emptyAddBtnTxt}>{t.stok.addIngredientBtn}</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : filteredIngredients.length === 0 ? (
            <View style={s.emptyStateWrap}>
              <View style={s.emptyStateCard}>
                <View style={[s.emptyIconBadge, { backgroundColor: colors.surfaceAlt }]}>
                  <MaterialCommunityIcons
                    name="inbox-remove-outline"
                    size={36}
                    color={colors.textSecondary}
                  />
                </View>
                <Text style={s.emptyStateTitle}>{t.stok.emptyTitle}</Text>
                <Text style={s.emptyStateDesc}>
                  {searchQuery.trim()
                    ? `${t.stok.emptySearchPrefix} "${searchQuery}".`
                    : t.stok.emptyCategoryMsg}
                </Text>
              </View>
            </View>
          ) : (
            filteredIngredients.map(item => (
              <IngredientCard
                key={item.id}
                item={item}
                onSelect={handleSelectDetail}
                s={s}
                colors={colors}
                t={t}
              />
            ))
          )}
        </ApiStateView>
      </ScrollView>

      <Modal
        visible={selectedItemForDetail !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedItemForDetail(null)}
      >
        <Pressable
          style={s.modalBackdrop}
          onPress={() => setSelectedItemForDetail(null)}
        >
          <Pressable style={s.detailSheetContainer} onPress={e => e.stopPropagation()}>
            {selectedItemForDetail && (() => {
              const item = selectedItemForDetail;
              const visual = getIngredientVisual(item.name, item.category);
              const daysLeft = getDaysUntilExpiry(item.expiryDate);
              const percent = getFreshnessPercent(daysLeft, item.totalDays);
              const isUrgent = daysLeft <= 2;

              return (
                <View>
                  <View style={s.sheetHandleBar} />

                  <View style={s.detailHeaderRow}>
                    <View style={[s.detailThumbnail, { backgroundColor: visual.bg }]}>
                      <MaterialCommunityIcons
                        name={visual.iconName}
                        size={36}
                        color={visual.iconColor}
                      />
                    </View>
                    <View style={s.detailHeaderTextCol}>
                      <View style={s.detailTitleRow}>
                        <Text style={s.detailItemName} numberOfLines={1}>
                          {item.name}
                        </Text>
                        <TouchableOpacity
                          style={[
                            s.detailPricePill,
                            !(typeof item.price === 'number' && item.price > 0) &&
                              s.detailPricePillEmpty,
                          ]}
                          activeOpacity={0.75}
                          onPress={() => {
                            setSelectedItemForDetail(null);
                            handleOpenEdit(item);
                          }}
                          accessibilityLabel="Ubah harga bahan"
                        >
                          <Text
                            style={[
                              s.detailPriceText,
                              !(typeof item.price === 'number' && item.price > 0) &&
                                s.detailPriceTextEmpty,
                            ]}
                          >
                            {typeof item.price === 'number' && item.price > 0
                              ? formatRupiah(item.price)
                              : '+ Harga'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                      <View style={s.detailBadgeRow}>
                        <View style={[s.detailTag, { backgroundColor: visual.bg }]}>
                          <Text style={[s.detailTagText, { color: visual.iconColor }]}>
                            {item.category}
                          </Text>
                        </View>
                        <View style={[s.detailTag, { backgroundColor: colors.surfaceAlt }]}>
                          <Text style={[s.detailTagText, { color: colors.textSubtle }]}>
                            {item.storageLocation}
                          </Text>
                        </View>
                      </View>
                    </View>
                    <TouchableOpacity
                      style={s.detailCloseBtn}
                      onPress={() => setSelectedItemForDetail(null)}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <MaterialIcons name="close" size={20} color={colors.textSecondary} />
                    </TouchableOpacity>
                  </View>

                  <View style={s.detailStatsCard}>
                    <View style={s.detailStatItem}>
                      <Text style={s.detailStatLabel}>{t.stok.shelfLife}</Text>
                      <Text style={[s.detailStatValue, isUrgent && { color: colors.accentRed }]}>
                        {daysLeft <= 0
                          ? daysLeft === 0
                            ? t.stok.today
                            : t.stok.expired
                          : `${daysLeft} ${t.stok.daysLeftSuffix}`}
                      </Text>
                    </View>
                    <View style={s.detailStatDivider} />
                    <View style={s.detailStatItem}>
                      <Text style={s.detailStatLabel}>{t.stok.condition}</Text>
                      <Text style={[s.detailStatValue, isUrgent ? { color: colors.accentRed } : { color: colors.primary }]}>
                        {isUrgent ? t.stok.cookSoon : `${percent}${t.stok.freshSuffix}`}
                      </Text>
                    </View>
                    <View style={s.detailStatDivider} />
                    <View style={s.detailStatItem}>
                      <Text style={s.detailStatLabel}>{t.stok.quantity}</Text>
                      <Text style={s.detailStatValue}>{item.quantity ?? t.stok.defaultPortion}</Text>
                    </View>
                  </View>

                  <View style={s.detailActions}>
                    <TouchableOpacity
                      style={s.actionBtnPrimary}
                      activeOpacity={0.85}
                      onPress={() => {
                        setSelectedItemForDetail(null);
                        handleUse(item);
                      }}
                    >
                      <MaterialCommunityIcons name="chef-hat" size={20} color="#ffffff" />
                      <Text style={s.actionBtnPrimaryText}>{t.stok.markAsUsed}</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={s.actionBtnSecondary}
                      activeOpacity={0.85}
                      onPress={() => {
                        setSelectedItemForDetail(null);
                        router.push('/');
                      }}
                    >
                      <MaterialIcons name="lightbulb-outline" size={20} color={colors.textBrand} />
                      <Text style={s.actionBtnSecondaryText}>{t.stok.findLeftoverRecipes}</Text>
                    </TouchableOpacity>

                    <View style={s.actionBtnRow}>
                      <TouchableOpacity
                        style={s.actionBtnOutline}
                        activeOpacity={0.8}
                        onPress={() => {
                          setSelectedItemForDetail(null);
                          handleOpenEdit(item);
                        }}
                      >
                        <MaterialIcons name="edit" size={18} color={colors.textSubtle} />
                        <Text style={s.actionBtnOutlineText}>{t.common.edit}</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={s.actionBtnDestructive}
                        activeOpacity={0.8}
                        onPress={() => {
                          setSelectedItemForDetail(null);
                          handleDelete(item);
                        }}
                      >
                        <MaterialIcons name="delete-outline" size={18} color={colors.accentRed} />
                        <Text style={s.actionBtnDestructiveText}>{t.common.delete}</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              );
            })()}
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={editingItem !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setEditingItem(null)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={s.editModalBackdrop}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setEditingItem(null)} />
          <View style={s.editModalContent}>
            <View style={s.editModalHeader}>
              <View style={s.editModalTitleRow}>
                <MaterialIcons name="edit" size={20} color={colors.textBrand} />
                <Text style={s.editModalTitle}>{t.stok.editIngredient}</Text>
              </View>
              <TouchableOpacity
                onPress={() => setEditingItem(null)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <MaterialIcons name="close" size={22} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={s.editFormGroup}>
              <Text style={s.editLabel}>{t.stok.ingredientName}</Text>
              <TextInput
                style={s.editInput}
                value={editForm.name}
                onChangeText={text => setEditForm(prev => ({ ...prev, name: text }))}
                placeholder={t.stok.ingredientNamePlaceholder}
                placeholderTextColor={colors.textMuted}
              />
            </View>

            <View style={s.editFormGroup}>
              <Text style={s.editLabel}>{t.stok.quantityLabel}</Text>
              <TextInput
                style={s.editInput}
                value={editForm.quantity}
                onChangeText={text => setEditForm(prev => ({ ...prev, quantity: text }))}
                placeholder={t.stok.quantityPlaceholder}
                placeholderTextColor={colors.textMuted}
              />
            </View>

            <View style={s.editFormGroup}>
              <Text style={s.editLabel}>Harga (Rp)</Text>
              <TextInput
                style={s.editInput}
                value={editForm.price}
                onChangeText={text =>
                  setEditForm(prev => ({ ...prev, price: text.replace(/[^0-9]/g, '') }))
                }
                placeholder="Contoh: 25000"
                placeholderTextColor={colors.textMuted}
                keyboardType="number-pad"
              />
            </View>

            <View style={s.editFormGroup}>
              <Text style={s.editLabel}>{t.stok.storageZone}</Text>
              <View style={s.editLocRow}>
                {(['Kulkas', 'Freezer', 'Suhu Ruang'] as StorageLocation[]).map(loc => {
                  const isSelected = editForm.storageLocation === loc;
                  return (
                    <TouchableOpacity
                      key={loc}
                      style={[s.editLocBtn, isSelected && s.editLocBtnActive]}
                      onPress={() => setEditForm(prev => ({ ...prev, storageLocation: loc }))}
                      activeOpacity={0.7}
                    >
                      <Text style={[s.editLocTxt, isSelected && s.editLocTxtActive]}>{loc}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <View style={s.editActions}>
              <TouchableOpacity
                style={s.editCancelBtn}
                onPress={() => setEditingItem(null)}
                activeOpacity={0.8}
              >
                <Text style={s.editCancelTxt}>{t.common.cancel}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={s.editSaveBtn}
                onPress={() => void handleSaveEdit()}
                activeOpacity={0.8}
              >
                <MaterialIcons name="check" size={16} color="#ffffff" />
                <Text style={s.editSaveTxt}>{t.common.save}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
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
      paddingHorizontal: 16,
      paddingTop: Platform.OS === 'android' ? 14 : 8,
      paddingBottom: 12,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: C.background,
    },
    roundBtn: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: C.surface,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 6,
      elevation: 2,
      borderWidth: 1,
      borderColor: C.borderLight,
    },
    headerTitle: {
      fontSize: 22,
      fontWeight: '800',
      color: C.textBrand,
      letterSpacing: -0.4,
    },

    searchContainer: {
      paddingHorizontal: 16,
      marginBottom: 14,
    },
    searchBar: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: C.surface,
      height: 44,
      borderWidth: 1.2,
      borderColor: C.border,
      borderRadius: 22,
      paddingHorizontal: 14,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.04,
      shadowRadius: 3,
      elevation: 1,
    },
    searchIcon: {
      marginRight: 8,
    },
    searchInput: {
      flex: 1,
      fontSize: 13,
      color: C.textHeading,
      paddingVertical: 0,
    },
    cameraBtn: {
      padding: 4,
    },

    filterContainer: {
      marginBottom: 14,
    },
    filterScroll: {
      paddingHorizontal: 16,
      gap: 10,
    },
    filterChip: {
      paddingHorizontal: 18,
      paddingVertical: 9,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
    },
    filterChipActive: {
      backgroundColor: C.chipActiveBg,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.12,
      shadowRadius: 4,
      elevation: 2,
    },
    filterChipInactive: {
      backgroundColor: C.surface,
      borderWidth: 1,
      borderColor: C.border,
    },
    filterChipText: {
      fontSize: 13,
    },
    filterChipTextActive: {
      color: C.chipActiveText,
      fontWeight: '700',
    },
    filterChipTextInactive: {
      color: C.textSubtle,
      fontWeight: '600',
    },

    listContainer: {
      paddingTop: 2,
    },
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: C.surface,
      borderRadius: 22,
      paddingVertical: 12,
      paddingHorizontal: 14,
      marginHorizontal: 16,
      marginBottom: 12,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 8,
      elevation: 2,
      borderWidth: 1,
      borderColor: C.borderLight,
    },
    cardThumbnail: {
      width: 58,
      height: 58,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cardMiddle: {
      flex: 1,
      marginLeft: 14,
      marginRight: 8,
      justifyContent: 'center',
      gap: 5,
    },
    cardTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    cardTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: C.textHeading,
      letterSpacing: -0.2,
      flexShrink: 1,
    },
    cardPricePill: {
      backgroundColor: C.primarySoftBg,
      borderWidth: 1,
      borderColor: C.primarySoftBorder,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 999,
      flexShrink: 0,
    },
    cardPriceText: {
      fontSize: 11,
      fontWeight: '700',
      color: C.textBrand,
    },
    cardMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    cardMetaText: {
      fontSize: 12,
      fontWeight: '500',
      color: C.textSecondary,
    },
    cardMetaTextAlert: {
      color: C.accentRed,
      fontWeight: '700',
    },
    cardMetaDot: {
      fontSize: 10,
      color: C.textMuted,
      marginHorizontal: 2,
    },

    modalBackdrop: {
      flex: 1,
      backgroundColor: C.modalBackdrop,
      justifyContent: 'flex-end',
    },
    detailSheetContainer: {
      backgroundColor: C.surface,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      paddingHorizontal: 20,
      paddingTop: 12,
      paddingBottom: Platform.OS === 'ios' ? 36 : 24,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: -4 },
      shadowOpacity: 0.1,
      shadowRadius: 12,
      elevation: 8,
    },
    sheetHandleBar: {
      width: 40,
      height: 4,
      borderRadius: 2,
      backgroundColor: C.border,
      alignSelf: 'center',
      marginBottom: 16,
    },
    detailHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 18,
    },
    detailThumbnail: {
      width: 64,
      height: 64,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
    },
    detailHeaderTextCol: {
      flex: 1,
      marginLeft: 14,
      marginRight: 8,
      gap: 6,
    },
    detailTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      flexWrap: 'wrap',
    },
    detailItemName: {
      fontSize: 18,
      fontWeight: '800',
      color: C.textHeading,
      flexShrink: 1,
    },
    detailPricePill: {
      backgroundColor: C.primarySoftBg,
      borderWidth: 1,
      borderColor: C.primarySoftBorder,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 999,
      flexShrink: 0,
    },
    detailPricePillEmpty: {
      backgroundColor: C.surfaceAlt,
      borderColor: C.border,
    },
    detailPriceText: {
      fontSize: 12,
      fontWeight: '800',
      color: C.textBrand,
    },
    detailPriceTextEmpty: {
      fontSize: 11,
      fontWeight: '700',
      color: C.textSecondary,
    },
    detailBadgeRow: {
      flexDirection: 'row',
      gap: 6,
    },
    detailTag: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 8,
    },
    detailTagText: {
      fontSize: 11,
      fontWeight: '700',
    },
    detailCloseBtn: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: C.surfaceAlt,
      alignItems: 'center',
      justifyContent: 'center',
    },
    detailStatsCard: {
      flexDirection: 'row',
      backgroundColor: C.surfaceMuted,
      borderRadius: 16,
      paddingVertical: 14,
      paddingHorizontal: 12,
      borderWidth: 1,
      borderColor: C.border,
      marginBottom: 20,
      alignItems: 'center',
      justifyContent: 'space-around',
    },
    detailStatItem: {
      alignItems: 'center',
      gap: 4,
      flex: 1,
    },
    detailStatLabel: {
      fontSize: 11,
      fontWeight: '600',
      color: C.textSecondary,
    },
    detailStatValue: {
      fontSize: 14,
      fontWeight: '800',
      color: C.textHeading,
    },
    detailStatDivider: {
      width: 1,
      height: 24,
      backgroundColor: C.border,
    },
    detailActions: {
      gap: 10,
    },
    actionBtnPrimary: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: C.primaryDark,
      paddingVertical: 14,
      borderRadius: 16,
      gap: 8,
    },
    actionBtnPrimaryText: {
      color: '#ffffff',
      fontSize: 14,
      fontWeight: '700',
    },
    actionBtnSecondary: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: C.primaryLight,
      paddingVertical: 13,
      borderRadius: 16,
      gap: 8,
    },
    actionBtnSecondaryText: {
      color: C.textBrand,
      fontSize: 13,
      fontWeight: '700',
    },
    actionBtnRow: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 4,
    },
    actionBtnOutline: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: C.surface,
      borderWidth: 1,
      borderColor: C.borderInput,
      paddingVertical: 12,
      borderRadius: 14,
      gap: 6,
    },
    actionBtnOutlineText: {
      color: C.textSubtle,
      fontSize: 13,
      fontWeight: '700',
    },
    actionBtnDestructive: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: C.tagRedBg,
      paddingVertical: 12,
      borderRadius: 14,
      gap: 6,
    },
    actionBtnDestructiveText: {
      color: C.accentRed,
      fontSize: 13,
      fontWeight: '700',
    },

    editModalBackdrop: {
      flex: 1,
      backgroundColor: C.modalBackdrop,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 20,
    },
    editModalContent: {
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
    editModalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 18,
    },
    editModalTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    editModalTitle: {
      fontSize: 17,
      fontWeight: '800',
      color: C.textHeading,
    },
    editFormGroup: {
      marginBottom: 14,
      gap: 6,
    },
    editLabel: {
      fontSize: 12,
      fontWeight: '700',
      color: C.textSubtle,
    },
    editInput: {
      borderWidth: 1,
      borderColor: C.borderInput,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontSize: 14,
      color: C.textHeading,
      backgroundColor: C.surfaceMuted,
    },
    editLocRow: {
      flexDirection: 'row',
      gap: 8,
    },
    editLocBtn: {
      flex: 1,
      paddingVertical: 9,
      borderRadius: 10,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: C.border,
      backgroundColor: C.surface,
    },
    editLocBtnActive: {
      borderColor: C.primary,
      backgroundColor: C.primaryLight,
    },
    editLocTxt: {
      fontSize: 12,
      fontWeight: '600',
      color: C.textSecondary,
    },
    editLocTxtActive: {
      color: C.textBrand,
      fontWeight: '700',
    },
    editActions: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 18,
    },
    editCancelBtn: {
      flex: 1,
      paddingVertical: 12,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: C.borderInput,
      alignItems: 'center',
      backgroundColor: C.surface,
    },
    editCancelTxt: {
      fontSize: 13,
      fontWeight: '700',
      color: C.textSubtle,
    },
    editSaveBtn: {
      flex: 1,
      paddingVertical: 12,
      borderRadius: 14,
      backgroundColor: C.primaryDark,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
      gap: 6,
    },
    editSaveTxt: {
      fontSize: 13,
      fontWeight: '700',
      color: '#ffffff',
    },
    emptyStateWrap: {
      paddingVertical: 32,
      paddingHorizontal: 20,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emptyStateCard: {
      width: '100%',
      maxWidth: 360,
      backgroundColor: C.surface,
      borderRadius: 22,
      paddingVertical: 28,
      paddingHorizontal: 20,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: C.borderLight,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 6,
      elevation: 2,
    },
    emptyIconBadge: {
      width: 72,
      height: 72,
      borderRadius: 36,
      backgroundColor: C.primarySoftBg,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 16,
    },
    emptyStateTitle: {
      fontSize: 17,
      fontWeight: '800',
      color: C.textPrimary,
      textAlign: 'center',
      marginBottom: 6,
    },
    emptyStateDesc: {
      fontSize: 13,
      color: C.textSecondary,
      textAlign: 'center',
      lineHeight: 19,
      marginBottom: 18,
    },
    emptyAddBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: C.primary,
      paddingHorizontal: 20,
      paddingVertical: 12,
      borderRadius: 14,
    },
    emptyAddBtnTxt: {
      fontSize: 14,
      fontWeight: '700',
      color: '#ffffff',
    },
  });
}
