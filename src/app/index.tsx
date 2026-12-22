import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  StatusBar,
  Dimensions,
  Platform,
  Modal,
  ActivityIndicator,
  Animated,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import {
  MaterialIcons,
  MaterialCommunityIcons,
  Feather,
  Ionicons,
} from '@expo/vector-icons';

import {
  type Category,
  getDaysUntilExpiry,
} from '@/types/ingredient';
import { DEFAULT_AVATAR_URL } from '@/types/user';
import { BottomTabInset } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { usePreferences } from '@/context/preferences-context';
import { useNotificationCenter } from '@/context/notification-context';
import { useUserLocation } from '@/context/user-location-context';
import { useAppTheme, type AppThemeColors } from '@/context/theme-context';
import { useAppTranslation } from '@/constants/translations';
import { useIngredients } from '@/hooks/use-ingredients';
import { mealApi, type MealDetail } from '@/data/services/meal-api';
import { ApiStateView } from '@/components/ui/api-state-view';
import { OfflineBanner } from '@/components/ui/offline-banner';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface RecipeTip {
  id: string;
  name: string;
  category: Category;
  rating: number;
  reviewsCount: number;
  cookTime: string;
  savingLabel: string;
  usedIngredients: string;
  tipMessage: string;
  imageUrl: string;
  matchBadge: string;
  mealId?: string;
}

function mapIngredientToMealQuery(name: string, category: Category): string {
  const lower = name.toLowerCase();
  if (lower.includes('ayam') || lower.includes('chicken')) return 'chicken';
  if (lower.includes('sapi') || lower.includes('daging') || lower.includes('beef')) return 'beef';
  if (lower.includes('ikan') || lower.includes('salmon') || lower.includes('udang') || lower.includes('fish')) return 'fish';
  if (lower.includes('telur') || lower.includes('egg')) return 'egg';
  if (lower.includes('pasta') || lower.includes('mie')) return 'pasta';
  if (lower.includes('susu') || lower.includes('keju') || lower.includes('cheese')) return 'cheese';
  if (lower.includes('bayam') || lower.includes('wortel') || lower.includes('tomat') || lower.includes('sayur')) return 'soup';
  if (lower.includes('apel') || lower.includes('pisang') || lower.includes('buah')) return 'apple';

  if (category === 'Daging & Olahan') return 'beef';
  if (category === 'Sayuran') return 'soup';
  if (category === 'Susu & Telur') return 'egg';
  if (category === 'Buah-buahan') return 'apple';
  return 'chicken';
}

function getDeterministicMeta(id: string, name: string) {
  let hash = 0;
  const str = id + name;
  for (let idx = 0; idx < str.length; idx++) {
    hash = (hash * 31 + str.charCodeAt(idx)) & 0xffffffff;
  }
  const positive = Math.abs(hash);
  const reviewsCount = 100 + (positive % 400);
  const cookMin = 10 + (positive % 15);
  const savingRb = 20 + (positive % 35);
  return {
    reviewsCount,
    cookTime: `${cookMin} Mnt`,
    savingLabel: `Hemat Rp ${savingRb}rb`,
  };
}

interface CategoryItem {
  id: string;
  labelKey: 'seeAll' | 'dairy' | 'meat' | 'pantry' | 'veggies' | 'fruits';
  categoryFilter?: Category;
  bgColor: string;
  iconName: string;
  iconColor: string;
  iconType: 'material' | 'mc' | 'ionicons';
}

const CIRCULAR_CATEGORIES: CategoryItem[] = [
  {
    id: 'see_all',
    labelKey: 'seeAll',
    bgColor: '#dcfce7',
    iconName: 'grid-view',
    iconColor: '#16a34a',
    iconType: 'material',
  },
  {
    id: 'dairy',
    labelKey: 'dairy',
    categoryFilter: 'Susu & Telur',
    bgColor: '#e0f2fe',
    iconName: 'cup-water',
    iconColor: '#0284c7',
    iconType: 'mc',
  },
  {
    id: 'meat',
    labelKey: 'meat',
    categoryFilter: 'Daging & Olahan',
    bgColor: '#ffe4e6',
    iconName: 'food-steak',
    iconColor: '#e11d48',
    iconType: 'mc',
  },
  {
    id: 'pantry',
    labelKey: 'pantry',
    categoryFilter: 'Bumbu Dapur',
    bgColor: '#fef3c7',
    iconName: 'shopping-bag',
    iconColor: '#d97706',
    iconType: 'material',
  },
  {
    id: 'veggies',
    labelKey: 'veggies',
    categoryFilter: 'Sayuran',
    bgColor: '#d1fae5',
    iconName: 'sprout',
    iconColor: '#059669',
    iconType: 'mc',
  },
  {
    id: 'fruits',
    labelKey: 'fruits',
    categoryFilter: 'Buah-buahan',
    bgColor: '#fce7f3',
    iconName: 'fruit-grapes',
    iconColor: '#db2777',
    iconType: 'mc',
  },
];

type HomeStyles = ReturnType<typeof createStyles>;

const CategoryCircleItem = React.memo(function CategoryCircleItem({
  cat,
  label,
  isActive,
  onSelect,
  s,
  colors,
}: {
  cat: CategoryItem;
  label: string;
  isActive: boolean;
  onSelect: (id: string) => void;
  s: HomeStyles;
  colors: AppThemeColors;
}) {
  return (
    <TouchableOpacity
      style={s.categoryItem}
      activeOpacity={0.75}
      onPress={() => onSelect(cat.id)}
    >
      <View
        style={[
          s.categoryCircle,
          { backgroundColor: cat.bgColor },
          isActive ? s.categoryCircleActive : cat.id === 'see_all' ? s.categoryCircleSeeAll : null,
        ]}
      >
        {cat.iconType === 'material' ? (
          <MaterialIcons
            name={cat.iconName as any}
            size={24}
            color={cat.iconColor}
          />
        ) : (
          <MaterialCommunityIcons
            name={cat.iconName as any}
            size={24}
            color={cat.iconColor}
          />
        )}
      </View>
      <Text
        style={[
          s.categoryLabel,
          isActive && { color: colors.primary, fontWeight: '700' },
        ]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
});

const RecipeTipCard = React.memo(function RecipeTipCard({
  tip,
  isFav,
  onOpen,
  onToggleFavorite,
  s,
  colors,
}: {
  tip: RecipeTip;
  isFav: boolean;
  onOpen: (tip: RecipeTip) => void;
  onToggleFavorite: (id: string) => void;
  s: HomeStyles;
  colors: AppThemeColors;
}) {
  return (
    <TouchableOpacity
      style={s.productCard}
      activeOpacity={0.88}
      onPress={() => onOpen(tip)}
    >
      <View style={s.cardImageWrap}>
        <Image
          source={{ uri: tip.imageUrl }}
          style={s.cardImage}
          contentFit="cover"
          cachePolicy="memory-disk"
          transition={200}
        />
        <TouchableOpacity
          style={s.favButton}
          activeOpacity={0.8}
          onPress={() => onToggleFavorite(tip.id)}
          accessibilityLabel="Favorit"
        >
          <Ionicons
            name={isFav ? 'heart' : 'heart-outline'}
            size={15}
            color={isFav ? colors.accentRed : colors.textSecondary}
          />
        </TouchableOpacity>
      </View>

      <View style={s.tagsRow}>
        <View style={s.ratingBadge}>
          <Ionicons name="star" size={10} color={colors.accentYellow} />
          <Text style={s.ratingText}>
            {tip.rating} ({tip.reviewsCount})
          </Text>
        </View>
        <View style={s.timeBadge}>
          <Ionicons name="time-outline" size={10} color={colors.primary} />
          <Text style={s.timeText}>{tip.cookTime}</Text>
        </View>
      </View>

      <Text style={s.productName} numberOfLines={1}>
        {tip.name}
      </Text>

      <View style={s.cardFooter}>
        <Text style={s.savingText} numberOfLines={1}>
          {tip.savingLabel}
        </Text>
      </View>

      <TouchableOpacity
        style={s.startCookBtn}
        activeOpacity={0.8}
        onPress={() => onOpen(tip)}
      >
        <Text style={s.startCookBtnTxt}>Mulai Memasak</Text>
        <MaterialIcons name="arrow-forward" size={14} color={colors.primary} />
      </TouchableOpacity>
    </TouchableOpacity>
  );
});

export default function HomeScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useAppTheme();
  const { t } = useAppTranslation();
  const s = useMemo(() => createStyles(colors), [colors]);
  const {
    preferences: { favoriteTipIds: favorites },
    toggleFavoriteTip: toggleFavorite,
  } = usePreferences();
  const { unreadCount, addNotification, syncIngredientAlerts } = useNotificationCenter();
  const { locationLabel } = useUserLocation();
  const { data, loading, isRetrying, error, refetch } = useIngredients();

  useEffect(() => {
    if (data && data.length > 0) {
      syncIngredientAlerts(data);
    }
  }, [data, syncIngredientAlerts]);

  const profileAvatarUrl = user?.avatarUrl || DEFAULT_AVATAR_URL;
  const profileName = user?.name || t.home.defaultUser;

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('see_all');
  const [recipeModalVisible, setRecipeModalVisible] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedMealDetail, setSelectedMealDetail] = useState<MealDetail | null>(null);
  const [modalFallbackTitle, setModalFallbackTitle] = useState('Detail Resep');
  const [mealListByQuery, setMealListByQuery] = useState<
    Record<string, { id: string; imageUrl: string }[]>
  >({});
  const [sheetExpanded, setSheetExpanded] = useState(false);
  const [sheetTranslateY] = useState(() => new Animated.Value(0));
  const dragStartYRef = useRef(0);
  const activeRecipeReqRef = useRef(0);

  useEffect(() => {
    return () => {
      activeRecipeReqRef.current += 1;
    };
  }, []);

  useEffect(() => {
    if (!data || data.length === 0) return;

    let isCancelled = false;
    const uniqueQueries = Array.from(
      new Set(
        data
          .filter(i => i.status === 'active')
          .map(i => mapIngredientToMealQuery(i.name, i.category))
      )
    );

    const loadMealThumbs = async () => {
      const entries = await Promise.all(
        uniqueQueries.map(async q => {
          try {
            let res = await mealApi.searchRecipes(q);
            if (res.length === 0 && q !== 'chicken') {
              res = await mealApi.searchRecipes('chicken');
            }
            return [q, res.map(r => ({ id: r.id, imageUrl: r.imageUrl }))] as const;
          } catch {
            return [q, [] as { id: string; imageUrl: string }[]] as const;
          }
        })
      );

      if (isCancelled) return;
      const nextMap: Record<string, { id: string; imageUrl: string }[]> = {};
      for (const [q, list] of entries) {
        if (list.length > 0) {
          nextMap[q] = list;
        }
      }
      setMealListByQuery(nextMap);
    };

    void loadMealThumbs();

    return () => {
      isCancelled = true;
    };
  }, [data]);

  const apiRecipeTips = useMemo<RecipeTip[]>(() => {
    if (!data) return [];
    const queryCounter: Record<string, number> = {};
    return data
      .filter(i => i.status === 'active')
      .map(i => {
        const daysLeft = getDaysUntilExpiry(i.expiryDate);
        const meta = getDeterministicMeta(i.id, i.name);
        const query = mapIngredientToMealQuery(i.name, i.category);
        const candidates = mealListByQuery[query];
        const idx = queryCounter[query] ?? 0;
        queryCounter[query] = idx + 1;
        const matchedMeal =
          candidates && candidates.length > 0
            ? candidates[idx % candidates.length]
            : undefined;

        return {
          id: `ing-${i.id}`,
          name: `${t.home.tipCreatePrefix} ${i.name}`,
          category: i.category,
          rating: 4.9,
          reviewsCount: meta.reviewsCount,
          cookTime: meta.cookTime.replace('Mnt', t.home.minSuffix),
          savingLabel: meta.savingLabel.replace('Hemat', t.home.savePrefix),
          usedIngredients: `${i.name} (${i.storageLocation})`,
          tipMessage: `${t.home.tipMsgPrefix} ${i.name} ${daysLeft <= 0 ? t.home.tipLeftToday : `${daysLeft} ${t.home.tipDaysLeftSuffix}`}. ${t.home.tipMsgSuffix}`,
          imageUrl:
            matchedMeal?.imageUrl ||
            'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=500&q=80',
          matchBadge: daysLeft <= 2 ? t.home.tipCookSoon : t.home.tipFridgeStock,
          mealId: matchedMeal?.id,
        };
      });
  }, [data, t, mealListByQuery]);

  const allTips = useMemo<RecipeTip[]>(() => {
    const map = new Map<string, RecipeTip>();
    for (const item of apiRecipeTips) {
      map.set(item.name.toLowerCase(), item);
    }
    return Array.from(map.values());
  }, [apiRecipeTips]);

  const filteredTips = useMemo(() => {
    let list = allTips;
    if (selectedCategory !== 'see_all') {
      const catObj = CIRCULAR_CATEGORIES.find(c => c.id === selectedCategory);
      if (catObj?.categoryFilter) {
        list = list.filter(p => p.category === catObj.categoryFilter);
      }
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        p => p.name.toLowerCase().includes(q) || p.usedIngredients.toLowerCase().includes(q)
      );
    }
    return list;
  }, [allTips, selectedCategory, searchQuery]);

  const tipPairs = useMemo(() => {
    const pairs: RecipeTip[][] = [];
    for (let i = 0; i < filteredTips.length; i += 2) {
      pairs.push(filteredTips.slice(i, i + 2));
    }
    return pairs;
  }, [filteredTips]);

  const handleCloseRecipeModal = useCallback(() => {
    activeRecipeReqRef.current += 1;
    sheetTranslateY.setValue(0);
    setSheetExpanded(false);
    setRecipeModalVisible(false);
    setSelectedMealDetail(null);
    setDetailLoading(false);
  }, [sheetTranslateY]);

  const handleSheetResponderGrant = useCallback((pageY: number) => {
    dragStartYRef.current = pageY;
  }, []);

  const handleSheetResponderMove = useCallback(
    (pageY: number) => {
      const dy = pageY - dragStartYRef.current;
      if (dy > 0) {
        sheetTranslateY.setValue(dy);
      } else {
        sheetTranslateY.setValue(Math.max(dy * 0.25, -24));
      }
    },
    [sheetTranslateY]
  );

  const handleSheetResponderRelease = useCallback(
    (pageY: number) => {
      const dy = pageY - dragStartYRef.current;
      if (dy < -45) {
        setSheetExpanded(true);
        Animated.spring(sheetTranslateY, {
          toValue: 0,
          useNativeDriver: true,
          bounciness: 4,
        }).start();
        return;
      }

      if (dy > 110) {
        Animated.timing(sheetTranslateY, {
          toValue: 500,
          duration: 180,
          useNativeDriver: true,
        }).start(() => {
          handleCloseRecipeModal();
        });
        return;
      }

      if (dy > 40) {
        setSheetExpanded(false);
      }

      Animated.spring(sheetTranslateY, {
        toValue: 0,
        useNativeDriver: true,
        bounciness: 4,
      }).start();
    },
    [sheetTranslateY, handleCloseRecipeModal]
  );

  const handleOpenRecipeTip = useCallback(async (tip: RecipeTip) => {
    const reqId = ++activeRecipeReqRef.current;
    sheetTranslateY.setValue(0);
    setSheetExpanded(false);
    setModalFallbackTitle(tip.name);
    setSelectedMealDetail(null);
    setDetailLoading(true);
    setRecipeModalVisible(true);

    try {
      let targetMealId = tip.mealId;
      if (!targetMealId) {
        const query = mapIngredientToMealQuery(tip.usedIngredients, tip.category);
        let recipes = await mealApi.searchRecipes(query);
        if (recipes.length === 0 && query !== 'chicken') {
          recipes = await mealApi.searchRecipes('chicken');
        }
        targetMealId = recipes[0]?.id;
      }

      if (activeRecipeReqRef.current !== reqId) return;

      if (targetMealId) {
        const detail = await mealApi.getRecipeDetail(targetMealId);
        if (activeRecipeReqRef.current !== reqId) return;
        setSelectedMealDetail(detail);
      }
    } catch (err) {
      console.warn('[HomeScreen] Gagal memuat detail resep:', err);
    } finally {
      if (activeRecipeReqRef.current === reqId) {
        setDetailLoading(false);
      }
    }
  }, [sheetTranslateY]);

  const handleSelectCategory = useCallback((id: string) => {
    setSelectedCategory(id);
  }, []);

  const handleToggleFavorite = useCallback((id: string) => {
    const wasFav = !!favorites[id];
    toggleFavorite(id);
    if (!wasFav) {
      const tip = allTips.find(t => t.id === id);
      if (tip) {
        addNotification({
          title: 'Resep Disimpan ke Favorit ❤️',
          subtitle: `"${tip.name}" (${tip.savingLabel}) ditambahkan ke daftar favorit Anda.`,
          iconName: 'heart-outline',
          iconColor: '#e11d48',
          iconBg: '#ffe4e6',
          targetScreen: '/',
        });
      }
    }
  }, [toggleFavorite, favorites, allTips, addNotification]);

  return (
    <View style={s.root}>
      <StatusBar barStyle={colors.statusBarStyle} />

      <SafeAreaView edges={['top']} style={s.topSafeArea}>
        <View style={s.locationBar}>
          <TouchableOpacity
            style={s.locationLeft}
            activeOpacity={0.7}
            onPress={() => router.push('/lokasi')}
            accessibilityLabel={t.home.selectLocationA11y}
          >
            <MaterialIcons name="location-on" size={17} color={colors.primary} />
            <Text style={s.locationText} numberOfLines={1} ellipsizeMode="tail">
              {locationLabel || t.home.addLocationFirst}
            </Text>
            <Feather name="chevron-right" size={15} color={colors.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity
            style={s.userGreetingPill}
            activeOpacity={0.75}
            onPress={() => router.push('/profile')}
            accessibilityLabel={`${profileName}`}
          >
            <Text style={s.userGreetingText} numberOfLines={1}>
              {t.home.greetingPrefix}, {profileName}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={s.searchRow}>
          <TouchableOpacity
            style={s.profileAvatarBtn}
            activeOpacity={0.8}
            onPress={() => router.push('/profile')}
            accessibilityLabel={`${profileName}`}
          >
            <Image
              source={{ uri: profileAvatarUrl }}
              style={s.profileAvatarImg}
              contentFit="cover"
              transition={200}
            />
          </TouchableOpacity>

          <View style={s.searchContainer}>
            <Feather name="search" size={17} color={colors.primary} style={s.searchIcon} />
            <TextInput
              style={s.searchInput}
              placeholder={t.home.searchPlaceholder}
              placeholderTextColor={colors.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
              returnKeyType="search"
            />
          </View>

          <TouchableOpacity
            style={s.cartBtn}
            onPress={() => router.push('/notifikasi')}
            activeOpacity={0.8}
            accessibilityLabel={t.home.notificationCenterA11y}
          >
            <Ionicons name="notifications-outline" size={26} color={colors.primary} />
            {unreadCount > 0 && (
              <View style={s.cartBadge}>
                <Text style={s.cartBadgeText}>{unreadCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      <OfflineBanner onRetryAll={refetch} />

      <ScrollView
        style={s.scroll}
        contentContainerStyle={[s.scrollContent, { paddingBottom: BottomTabInset + 44 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.bannerSection}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={s.bannerScroll}
            snapToInterval={SCREEN_WIDTH * 0.84 + 14}
            decelerationRate="fast"
          >
            <View style={s.bannerCard}>
              <Image
                source={{ uri: 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=800&q=80' }}
                style={s.bannerRightImage}
                contentFit="cover"
              />
              <View style={s.bannerLeftBase} />
              <View style={s.bannerContent}>
                <Text style={s.bannerTitle}>
                  {'Fresh Deals,\nFresh Groceries!'}
                </Text>
                <Text style={s.bannerSubtitle} numberOfLines={3}>
                  Up to 50% off on your favorite essentials. Shop now and save big!
                </Text>
              </View>
            </View>

            <View style={[s.bannerCard, { backgroundColor: '#4c0519' }]}>
              <Image
                source={{ uri: 'https://images.unsplash.com/photo-1610832958506-aa56368176cf?w=800&q=80' }}
                style={s.bannerRightImage}
                contentFit="cover"
              />
              <View style={[s.bannerLeftBase, { backgroundColor: '#4c0519' }]} />
              <View style={s.bannerContent}>
                <Text style={s.bannerTitle}>
                  {'Sweet Deals\non Fruits!'}
                </Text>
                <Text style={[s.bannerSubtitle, { color: '#ffe4e6' }]} numberOfLines={3}>
                  Enjoy delicious vitamin-packed seasonal fruits. Fresh & crisp every day!
                </Text>
              </View>
            </View>
          </ScrollView>
        </View>

        <View style={s.categoriesSection}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={s.categoriesScroll}
          >
            {CIRCULAR_CATEGORIES.map(cat => (
              <CategoryCircleItem
                key={cat.id}
                cat={cat}
                label={t.home.categories[cat.labelKey]}
                isActive={selectedCategory === cat.id}
                onSelect={handleSelectCategory}
                s={s}
                colors={colors}
              />
            ))}
          </ScrollView>
        </View>

        <View style={s.gridSection}>
          <View style={s.gridHeader}>
            <View>
              <Text style={s.gridTitle}>{t.home.topPicksTitle}</Text>
              <Text style={s.gridSubtitle}>{t.home.topPicksSubtitle}</Text>
            </View>
            {selectedCategory !== 'see_all' && (
              <TouchableOpacity
                onPress={() => setSelectedCategory('see_all')}
                activeOpacity={0.7}
              >
                <Text style={s.resetFilterText}>{t.home.showAll}</Text>
              </TouchableOpacity>
            )}
          </View>

          <ApiStateView
            loading={loading}
            isRetrying={isRetrying}
            error={error}
            isEmpty={!loading && !error && filteredTips.length === 0}
            emptyTitle={searchQuery ? t.home.recipeNotFound : t.home.noRecipeIdeas}
            emptyMessage={
              searchQuery
                ? t.home.tryAnotherKeyword
                : t.home.recipeEmptyMsg
            }
            onRetry={refetch}
          >
            <View style={s.gridContainer}>
              {tipPairs.map((pair, rowIndex) => (
                <View key={rowIndex} style={s.cardRow}>
                  {pair.map(tip => (
                    <RecipeTipCard
                      key={tip.id}
                      tip={tip}
                      isFav={!!favorites[tip.id]}
                      onOpen={handleOpenRecipeTip}
                      onToggleFavorite={handleToggleFavorite}
                      s={s}
                      colors={colors}
                    />
                  ))}
                  {pair.length === 1 && <View style={[s.productCard, { opacity: 0 }]} />}
                </View>
              ))}
            </View>
          </ApiStateView>
        </View>
      </ScrollView>

      <Modal
        visible={recipeModalVisible}
        animationType="slide"
        transparent
        onRequestClose={handleCloseRecipeModal}
      >
        <Pressable style={s.modalBackdrop} onPress={handleCloseRecipeModal}>
          <Animated.View
            style={[
              s.modalContainer,
              { maxHeight: sheetExpanded ? '94%' : '76%' },
              { transform: [{ translateY: sheetTranslateY }] },
            ]}
            onStartShouldSetResponder={() => true}
          >
            <View
              onStartShouldSetResponder={() => true}
              onMoveShouldSetResponder={() => true}
              onResponderGrant={(e) => handleSheetResponderGrant(e.nativeEvent.pageY)}
              onResponderMove={(e) => handleSheetResponderMove(e.nativeEvent.pageY)}
              onResponderRelease={(e) => handleSheetResponderRelease(e.nativeEvent.pageY)}
            >
              <View style={s.sheetHandleWrap}>
                <View style={s.sheetHandleBar} />
              </View>

              <View style={s.modalHeader}>
                <View style={{ flex: 1 }}>
                  <View style={s.modalBadgeRow}>
                    <View style={s.liveDot} />
                  </View>
                  <Text style={s.modalTitle} numberOfLines={1}>
                    {selectedMealDetail?.strMeal || modalFallbackTitle}
                  </Text>
                </View>
                <TouchableOpacity
                  style={s.modalCloseBtn}
                  onPress={handleCloseRecipeModal}
                >
                  <MaterialIcons name="close" size={22} color={colors.textPrimary} />
                </TouchableOpacity>
              </View>
            </View>

            {detailLoading ? (
              <View style={s.modalLoadingWrap}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={s.modalLoadingTxt}>Memuat takaran bahan & langkah memasak...</Text>
              </View>
            ) : selectedMealDetail ? (
              <ScrollView style={s.modalScroll} showsVerticalScrollIndicator={false}>
                <Image
                  source={{ uri: selectedMealDetail.strMealThumb }}
                  style={s.modalHeroImg}
                  contentFit="cover"
                />
                <View style={s.modalBody}>
                  <View style={s.modalTagRow}>
                    <View style={s.modalTagPill}>
                      <MaterialIcons name="restaurant" size={12} color={colors.primary} />
                      <Text style={s.modalTagTxt}>{selectedMealDetail.strCategory}</Text>
                    </View>
                    <View style={s.modalTagPill}>
                      <MaterialIcons name="public" size={12} color={colors.primary} />
                      <Text style={s.modalTagTxt}>{selectedMealDetail.strArea}</Text>
                    </View>
                  </View>

                  <Text style={s.modalSectionTitle}>Bahan & Takaran</Text>
                  <View style={s.modalIngredientsList}>
                    {selectedMealDetail.ingredients.map((ing, idx) => (
                      <View key={idx} style={s.modalIngRow}>
                        <MaterialIcons name="check-circle" size={16} color={colors.primary} />
                        <Text style={s.modalIngMeasure}>{ing.measure}</Text>
                        <Text style={s.modalIngName}>{ing.name}</Text>
                      </View>
                    ))}
                  </View>

                  <Text style={[s.modalSectionTitle, { marginTop: 18 }]}>Langkah Memasak</Text>
                  <Text style={s.modalInstructions}>{selectedMealDetail.strInstructions}</Text>
                </View>
              </ScrollView>
            ) : (
              <View style={s.modalLoadingWrap}>
                <Text style={s.modalLoadingTxt}>Detail resep tidak ditemukan.</Text>
              </View>
            )}
          </Animated.View>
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
      backgroundColor: C.surface,
      borderBottomWidth: 1,
      borderBottomColor: C.borderLight,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.04,
      shadowRadius: 3,
      elevation: 2,
      paddingTop: Platform.OS === 'android' ? 14 : 10,
      paddingBottom: 12,
    },

    locationBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
      paddingHorizontal: 16,
      paddingTop: 8,
      paddingBottom: 8,
    },
    locationLeft: {
      flex: 1,
      minWidth: 0,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    locationText: {
      flexShrink: 1,
      fontSize: 13,
      fontWeight: '700',
      color: C.textPrimary,
    },
    userGreetingPill: {
      backgroundColor: C.primarySoftBg,
      borderWidth: 1,
      borderColor: C.primarySoftBorder,
      borderRadius: 99,
      paddingHorizontal: 10,
      paddingVertical: 4,
      flexShrink: 0,
      maxWidth: '38%',
    },
    userGreetingText: {
      fontSize: 11,
      fontWeight: '700',
      color: C.textBrand,
    },

    searchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      gap: 8,
      marginTop: 2,
    },
    profileAvatarBtn: {
      width: 42,
      height: 42,
      borderRadius: 21,
      borderWidth: 1.5,
      borderColor: C.primarySoftBorder,
      backgroundColor: C.primarySoftBg,
      overflow: 'hidden',
      alignItems: 'center',
      justifyContent: 'center',
    },
    profileAvatarImg: {
      width: '100%',
      height: '100%',
    },
    searchContainer: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      height: 42,
      backgroundColor: C.surface,
      borderWidth: 1.2,
      borderColor: C.border,
      borderRadius: 21,
      paddingHorizontal: 12,
    },
    searchIcon: {
      marginRight: 6,
    },
    searchInput: {
      flex: 1,
      fontSize: 13,
      color: C.textPrimary,
      paddingVertical: 0,
    },
    cameraBtn: {
      padding: 4,
    },
    cartBtn: {
      width: 42,
      height: 42,
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
    },
    cartBadge: {
      position: 'absolute',
      top: 1,
      right: 2,
      minWidth: 17,
      height: 17,
      borderRadius: 9,
      backgroundColor: C.accentRed,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 3,
      borderWidth: 1.5,
      borderColor: C.surface,
    },
    cartBadgeText: {
      color: '#ffffff',
      fontSize: 9,
      fontWeight: '800',
    },

    scroll: {
      flex: 1,
      backgroundColor: C.background,
    },
    scrollContent: {
      paddingTop: 14,
    },

    bannerSection: {
      marginBottom: 20,
    },
    bannerScroll: {
      paddingHorizontal: 16,
      gap: 14,
    },
    bannerCard: {
      width: SCREEN_WIDTH > 420 ? 340 : SCREEN_WIDTH * 0.85,
      height: 155,
      borderRadius: 22,
      overflow: 'hidden',
      position: 'relative',
      backgroundColor: '#064e3b',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.1,
      shadowRadius: 8,
      elevation: 3,
    },
    bannerRightImage: {
      position: 'absolute',
      right: 0,
      top: 0,
      bottom: 0,
      width: '46%',
    },
    bannerLeftBase: {
      position: 'absolute',
      left: 0,
      top: 0,
      bottom: 0,
      width: '58%',
      backgroundColor: '#064e3b',
    },
    bannerContent: {
      width: '57%',
      height: '100%',
      paddingLeft: 18,
      paddingRight: 10,
      paddingVertical: 16,
      justifyContent: 'center',
      zIndex: 2,
    },
    bannerTitle: {
      fontSize: 18,
      fontWeight: '800',
      color: '#ffffff',
      lineHeight: 23,
      letterSpacing: -0.3,
    },
    bannerSubtitle: {
      fontSize: 11.5,
      color: '#d1fae5',
      marginTop: 7,
      lineHeight: 16.5,
    },

    categoriesSection: {
      marginBottom: 20,
    },
    categoriesScroll: {
      paddingHorizontal: 16,
      gap: 16,
    },
    categoryItem: {
      alignItems: 'center',
      gap: 6,
    },
    categoryCircle: {
      width: 60,
      height: 60,
      borderRadius: 30,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1.5,
      borderColor: 'transparent',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.04,
      shadowRadius: 4,
      elevation: 1,
    },
    categoryCircleSeeAll: {
      borderColor: C.primary,
      borderWidth: 1.8,
    },
    categoryCircleActive: {
      borderColor: C.primary,
      borderWidth: 2,
    },
    categoryLabel: {
      fontSize: 11,
      fontWeight: '600',
      color: C.textSecondary,
    },

    gridSection: {
      paddingHorizontal: 16,
    },
    gridHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 12,
    },
    gridTitle: {
      fontSize: 18,
      fontWeight: '800',
      color: C.textPrimary,
      letterSpacing: -0.3,
    },
    gridSubtitle: {
      fontSize: 11,
      color: C.textSecondary,
      marginTop: 2,
    },
    resetFilterText: {
      fontSize: 12,
      fontWeight: '700',
      color: C.primary,
    },
    gridContainer: {
      width: '100%',
    },
    cardRow: {
      flexDirection: 'row',
      gap: 12,
      marginBottom: 12,
    },
    productCard: {
      flex: 1,
      backgroundColor: C.surface,
      borderRadius: 18,
      padding: 10,
      borderWidth: 1,
      borderColor: C.borderLight,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 6,
      elevation: 2,
    },
    cardImageWrap: {
      width: '100%',
      height: 118,
      borderRadius: 13,
      overflow: 'hidden',
      position: 'relative',
      backgroundColor: C.surfaceMuted,
    },
    cardImage: {
      width: '100%',
      height: '100%',
    },
    favButton: {
      position: 'absolute',
      top: 6,
      right: 6,
      width: 26,
      height: 26,
      borderRadius: 13,
      backgroundColor: C.mode === 'dark' ? 'rgba(17, 24, 39, 0.9)' : 'rgba(255, 255, 255, 0.92)',
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.1,
      shadowRadius: 2,
      elevation: 2,
    },
    tagsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      marginTop: 8,
      marginBottom: 4,
      flexWrap: 'wrap',
    },
    ratingBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: C.tagYellowBg,
      paddingHorizontal: 5,
      paddingVertical: 2,
      borderRadius: 6,
      gap: 2,
    },
    ratingText: {
      fontSize: 9,
      fontWeight: '700',
      color: C.tagYellowText,
    },
    timeBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: C.tagGreenBg,
      paddingHorizontal: 5,
      paddingVertical: 2,
      borderRadius: 6,
      gap: 2,
    },
    timeText: {
      fontSize: 9,
      fontWeight: '600',
      color: C.tagGreenText,
    },
    productName: {
      fontSize: 13,
      fontWeight: '700',
      color: C.textPrimary,
      marginTop: 2,
      lineHeight: 18,
    },
    cardFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 8,
      paddingTop: 6,
      borderTopWidth: 1,
      borderTopColor: C.borderLight,
    },
    savingText: {
      fontSize: 11,
      color: C.textPrimary,
      fontWeight: '800',
      flex: 1,
    },
    btnAction: {
      width: 24,
      height: 24,
      borderRadius: 6,
      backgroundColor: C.primarySoftBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    startCookBtn: {
      marginTop: 8,
      backgroundColor: C.primarySoftBg,
      borderRadius: 10,
      paddingVertical: 8,
      paddingHorizontal: 10,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
    },
    startCookBtnTxt: {
      fontSize: 11,
      fontWeight: '700',
      color: C.primary,
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.5)',
      justifyContent: 'flex-end',
    },
    modalContainer: {
      backgroundColor: C.surface,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      maxHeight: '85%',
      overflow: 'hidden',
    },
    sheetHandleWrap: {
      alignItems: 'center',
      paddingTop: 10,
      paddingBottom: 4,
    },
    sheetHandleBar: {
      width: 44,
      height: 5,
      borderRadius: 3,
      backgroundColor: C.border,
    },
    modalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 20,
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: C.borderLight,
    },
    modalBadgeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      marginBottom: 4,
    },
    liveDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: '#16a34a',
    },
    modalBadgeTxt: {
      fontSize: 10,
      fontWeight: '700',
      color: '#16a34a',
    },
    modalTitle: {
      fontSize: 18,
      fontWeight: '800',
      color: C.textPrimary,
    },
    modalCloseBtn: {
      padding: 6,
      borderRadius: 20,
      backgroundColor: C.surfaceMuted,
    },
    modalLoadingWrap: {
      padding: 48,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 12,
    },
    modalLoadingTxt: {
      fontSize: 13,
      color: C.textSecondary,
      textAlign: 'center',
    },
    modalScroll: {
      flexGrow: 0,
    },
    modalHeroImg: {
      width: '100%',
      height: 200,
    },
    modalBody: {
      padding: 20,
      paddingBottom: 40,
    },
    modalTagRow: {
      flexDirection: 'row',
      gap: 8,
      marginBottom: 16,
    },
    modalTagPill: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: C.primarySoftBg,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 12,
      gap: 4,
    },
    modalTagTxt: {
      fontSize: 11,
      fontWeight: '700',
      color: C.primary,
    },
    modalSectionTitle: {
      fontSize: 15,
      fontWeight: '800',
      color: C.textPrimary,
      marginBottom: 10,
    },
    modalIngredientsList: {
      backgroundColor: C.background,
      borderRadius: 14,
      padding: 12,
      gap: 8,
    },
    modalIngRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    modalIngMeasure: {
      fontSize: 12,
      fontWeight: '700',
      color: C.textPrimary,
      minWidth: 70,
    },
    modalIngName: {
      fontSize: 12,
      color: C.textSecondary,
      flex: 1,
    },
    modalInstructions: {
      fontSize: 13,
      color: C.textSecondary,
      lineHeight: 20,
    },
  });
}
