import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  Platform,
  Modal,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { BottomTabInset } from '@/constants/theme';
import {
  useNotificationCenter,
  type ActivityNotificationItem,
} from '@/context/notification-context';
import { useAppTheme, type AppThemeColors } from '@/context/theme-context';
import { useIngredients } from '@/hooks/use-ingredients';

interface NotificationGroup {
  sectionTitle: string;
  items: ActivityNotificationItem[];
}

function getSectionLabel(timestamp: number): string {
  const target = new Date(timestamp);
  const now = new Date();

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;
  const targetDayStart = new Date(target.getFullYear(), target.getMonth(), target.getDate()).getTime();

  if (targetDayStart >= startOfToday) return 'Hari Ini';
  if (targetDayStart >= startOfYesterday) return 'Kemarin';

  return target.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function formatTimeHHMM(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export default function NotificationScreen() {
  const router = useRouter();
  const { colors, isDark } = useAppTheme();
  const s = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    clearNotifications,
    syncIngredientAlerts,
  } = useNotificationCenter();
  const { data: ingredients } = useIngredients();

  useEffect(() => {
    if (ingredients && ingredients.length > 0) {
      syncIngredientAlerts(ingredients);
    }
  }, [ingredients, syncIngredientAlerts]);

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  }, [router]);

  const notificationGroups = useMemo<NotificationGroup[]>(() => {
    const groupsMap = new Map<string, ActivityNotificationItem[]>();
    const sorted = [...notifications].sort((a, b) => b.createdAt - a.createdAt);

    for (const item of sorted) {
      const sectionTitle = getSectionLabel(item.createdAt);
      const existing = groupsMap.get(sectionTitle);
      if (existing) {
        existing.push(item);
      } else {
        groupsMap.set(sectionTitle, [item]);
      }
    }

    return Array.from(groupsMap.entries()).map(([sectionTitle, items]) => ({
      sectionTitle,
      items,
    }));
  }, [notifications]);

  const handlePressNotification = useCallback(
    (item: ActivityNotificationItem) => {
      markAsRead(item.id);
      if (item.targetScreen) {
        router.push(item.targetScreen as any);
      }
    },
    [markAsRead, router]
  );

  const [showMenuModal, setShowMenuModal] = useState(false);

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
          <Feather name="chevron-left" size={24} color={colors.textBrand} />
        </TouchableOpacity>

        <Text style={s.headerTitle}>Notifikasi</Text>

        <TouchableOpacity
          style={s.headerBtn}
          onPress={() => setShowMenuModal(true)}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityLabel="Opsi Notifikasi"
        >
          <MaterialIcons name="more-vert" size={22} color={colors.textBrand} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={[s.scrollContent, { paddingBottom: BottomTabInset + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        {notificationGroups.map(group => (
          <View key={group.sectionTitle} style={s.groupContainer}>
            <Text style={s.groupHeader}>{group.sectionTitle}</Text>

            <View style={s.groupCard}>
              {group.items.map((item, idx) => (
                <TouchableOpacity
                  key={item.id}
                  style={[s.itemCard, idx > 0 && s.itemDivider]}
                  activeOpacity={0.75}
                  onPress={() => handlePressNotification(item)}
                >
                  <View style={[s.iconBox, { backgroundColor: item.iconBg }]}>
                    <MaterialCommunityIcons name={item.iconName} size={22} color={item.iconColor} />
                  </View>

                  <View style={s.itemContent}>
                    <View style={s.titleRow}>
                      <Text style={s.itemTitle} numberOfLines={1}>
                        {item.title}
                      </Text>
                      <View style={s.timeRow}>
                        <Text style={s.itemTime}>{formatTimeHHMM(item.createdAt)}</Text>
                        {item.unread && <View style={s.unreadDot} />}
                      </View>
                    </View>

                    <Text style={s.itemSubtitle} numberOfLines={2}>
                      {item.subtitle}
                    </Text>

                    {item.hasActions && (
                      <View style={s.actionBtnRow}>
                        <TouchableOpacity
                          style={s.primaryActionBtn}
                          activeOpacity={0.8}
                          onPress={() => {
                            markAsRead(item.id);
                            router.push('/scan');
                          }}
                        >
                          <Text style={s.primaryActionTxt}>Coba Scan Bahan</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={s.secondaryActionBtn}
                          activeOpacity={0.8}
                          onPress={() => {
                            markAsRead(item.id);
                            router.push('/stok');
                          }}
                        >
                          <Text style={s.secondaryActionTxt}>Lihat Stok Kulkas</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ))}
      </ScrollView>

      <Modal
        visible={showMenuModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowMenuModal(false)}
      >
        <Pressable style={s.modalBackdrop} onPress={() => setShowMenuModal(false)}>
          <Pressable style={s.modalCard} onPress={e => e.stopPropagation()}>
            <View style={s.modalHeader}>
              <View style={s.modalHeaderLeft}>
                <MaterialCommunityIcons name="bell-cog-outline" size={22} color={colors.textBrand} />
                <Text style={s.modalTitle}>Opsi Notifikasi FreshG</Text>
              </View>
              <TouchableOpacity onPress={() => setShowMenuModal(false)}>
                <Feather name="x" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={s.menuRow}
              onPress={() => {
                markAllAsRead();
                setShowMenuModal(false);
              }}
            >
              <View style={s.menuIconWrap}>
                <Feather name="check-circle" size={18} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.menuRowTitle}>Tandai Semua Sudah Dibaca</Text>
                <Text style={s.menuRowDesc}>
                  {unreadCount > 0 ? `${unreadCount} notifikasi belum dibaca` : 'Semua notifikasi sudah dibaca'}
                </Text>
              </View>
            </TouchableOpacity>

            <View style={s.menuDivider} />

            <TouchableOpacity
              style={s.menuRow}
              onPress={() => {
                clearNotifications();
                setShowMenuModal(false);
              }}
            >
              <View style={[s.menuIconWrap, { backgroundColor: colors.errorBg }]}>
                <Feather name="trash-2" size={18} color={colors.error} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.menuRowTitle}>Bersihkan Riwayat Notifikasi</Text>
                <Text style={s.menuRowDesc}>Hapus log aktivitas notifikasi lama</Text>
              </View>
            </TouchableOpacity>

            <View style={s.menuDivider} />

            <TouchableOpacity
              style={s.menuRow}
              onPress={() => {
                setShowMenuModal(false);
                router.push('/setting-notifikasi');
              }}
            >
              <View style={s.menuIconWrap}>
                <Feather name="sliders" size={18} color={colors.textBrand} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.menuRowTitle}>Pengaturan Notifikasi</Text>
                <Text style={s.menuRowDesc}>Atur suara, getar, pembaruan stok & rekomendasi tips</Text>
              </View>
              <Feather name="chevron-right" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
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
      fontSize: 18,
      fontWeight: '800',
      color: colors.textBrand,
      letterSpacing: -0.3,
    },
    scrollContent: {
      paddingHorizontal: 16,
      paddingTop: 14,
    },
    groupContainer: {
      marginBottom: 18,
    },
    groupHeader: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.textSecondary,
      marginBottom: 8,
      paddingLeft: 4,
      letterSpacing: 0.2,
    },
    groupCard: {
      backgroundColor: colors.surface,
      borderRadius: 20,
      paddingHorizontal: 14,
      paddingVertical: 4,
      borderWidth: 1,
      borderColor: colors.borderLight,
    },
    itemCard: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      paddingVertical: 12,
    },
    itemDivider: {
      borderTopWidth: 1,
      borderTopColor: colors.borderLight,
    },
    iconBox: {
      width: 44,
      height: 44,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
    },
    itemContent: {
      flex: 1,
      gap: 4,
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    itemTitle: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.textHeading,
      flex: 1,
      marginRight: 8,
      letterSpacing: -0.2,
    },
    timeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    itemTime: {
      fontSize: 11,
      fontWeight: '600',
      color: colors.textMuted,
    },
    unreadDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.primary,
    },
    itemSubtitle: {
      fontSize: 12,
      color: colors.textSecondary,
      lineHeight: 18,
    },
    actionBtnRow: {
      flexDirection: 'row',
      gap: 8,
      marginTop: 10,
    },
    primaryActionBtn: {
      backgroundColor: isDark ? colors.primary : '#064e3b',
      paddingVertical: 8,
      paddingHorizontal: 14,
      borderRadius: 10,
    },
    primaryActionTxt: {
      color: isDark ? '#052e16' : '#ffffff',
      fontSize: 12,
      fontWeight: '700',
    },
    secondaryActionBtn: {
      backgroundColor: colors.surfaceAlt,
      borderWidth: 1,
      borderColor: colors.borderInput,
      paddingVertical: 8,
      paddingHorizontal: 14,
      borderRadius: 10,
    },
    secondaryActionTxt: {
      color: colors.textBrand,
      fontSize: 12,
      fontWeight: '700',
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: colors.modalBackdrop,
      justifyContent: 'flex-end',
    },
    modalCard: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      padding: 20,
      paddingBottom: Platform.OS === 'ios' ? 36 : 24,
      borderTopWidth: 1,
      borderColor: colors.borderLight,
    },
    modalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 16,
    },
    modalHeaderLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    modalTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: colors.textBrand,
    },
    menuRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 12,
      gap: 12,
    },
    menuIconWrap: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: colors.primarySoftBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    menuRowTitle: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.textHeading,
    },
    menuRowDesc: {
      fontSize: 11,
      color: colors.textSecondary,
      marginTop: 2,
    },
    menuDivider: {
      height: 1,
      backgroundColor: colors.borderLight,
      marginVertical: 4,
    },
  });
}
