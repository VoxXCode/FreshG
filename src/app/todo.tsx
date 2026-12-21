import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
  StatusBar,
  Modal,
  Pressable,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons, MaterialCommunityIcons, Feather } from '@expo/vector-icons';
import { BottomTabInset } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useNotificationCenter } from '@/context/notification-context';
import { useAppTheme, type AppThemeColors } from '@/context/theme-context';
import { useAppTranslation, type TranslationDictionary } from '@/constants/translations';
import { todoStorage } from '@/utils/todo-storage';
import { isSupabaseConfigured } from '@/lib/supabase';
import { supabaseService } from '@/data/services/supabase-service';
import type { TodoItem } from '@/types/todo';

type TodoStyles = ReturnType<typeof createStyles>;

const TodoRowCard = React.memo(function TodoRowCard({
  item,
  isUpdating,
  onToggle,
  onDelete,
  s,
  colors,
  t,
}: {
  item: TodoItem;
  isUpdating: boolean;
  onToggle: (item: TodoItem) => void;
  onDelete: (item: TodoItem) => void;
  s: TodoStyles;
  colors: AppThemeColors;
  t: TranslationDictionary;
}) {
  return (
    <TouchableOpacity
      style={[s.card, item.completed && s.cardCompleted]}
      activeOpacity={0.75}
      onPress={() => onToggle(item)}
    >
      <TouchableOpacity
        style={s.checkBtn}
        onPress={() => onToggle(item)}
        disabled={isUpdating}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        accessibilityLabel={item.completed ? t.todo.markIncompleteA11y : t.todo.markCompleteA11y}
      >
        {isUpdating ? (
          <ActivityIndicator size="small" color={colors.textBrand} />
        ) : (
          <MaterialCommunityIcons
            name={
              item.completed
                ? 'checkbox-marked-circle'
                : 'checkbox-blank-circle-outline'
            }
            size={25}
            color={item.completed ? colors.primary : colors.textMuted}
          />
        )}
      </TouchableOpacity>

      <View style={s.cardMiddle}>
        <Text
          style={[s.cardTitle, item.completed && s.cardTitleCompleted]}
          numberOfLines={2}
        >
          {item.title}
        </Text>
      </View>

      <TouchableOpacity
        style={s.trashBtn}
        onPress={() => onDelete(item)}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        accessibilityLabel={t.todo.deleteItemA11y}
      >
        <MaterialIcons name="delete-outline" size={22} color={colors.error} />
      </TouchableOpacity>
    </TouchableOpacity>
  );
});

export default function TodoAsyncScreen() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const { addNotification } = useNotificationCenter();
  const { colors } = useAppTheme();
  const { t } = useAppTranslation();
  const s = useMemo(() => createStyles(colors), [colors]);

  const [todoState, setTodoState] = useState<{ ownerId: string | null; items: TodoItem[] }>(() => ({
    ownerId: userId,
    items: todoStorage.loadInitialSync(userId),
  }));
  const todos = useMemo(
    () => (todoState.ownerId === userId ? todoState.items : todoStorage.loadInitialSync(userId)),
    [todoState, userId]
  );
  const [loading, setLoading] = useState<boolean>(() => Platform.OS !== 'web');
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');

  const [showAddModal, setShowAddModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const refetch = useCallback(async () => {
    setRefreshing(true);
    setError(null);

    try {
      if (isSupabaseConfigured && userId) {
        const remote = await supabaseService.listTodos(userId);
        setTodoState({ ownerId: userId, items: remote });
        await todoStorage.save(userId, remote);
      } else {
        const stored = await todoStorage.load(userId);
        setTodoState({ ownerId: userId, items: stored });
      }
    } catch {
      setError(t.todo.loadErrorFallback);
    } finally {
      setRefreshing(false);
    }
  }, [userId, t.todo.loadErrorFallback]);

  useEffect(() => {
    let isCancelled = false;

    const loadUserTodos = async () => {
      try {
        const stored = await todoStorage.load(userId);
        if (!isCancelled) {
          setTodoState({ ownerId: userId, items: stored });
          setError(null);
        }

        if (isSupabaseConfigured && userId) {
          const remote = await supabaseService.listTodos(userId);
          if (!isCancelled) {
            setTodoState({ ownerId: userId, items: remote });
            await todoStorage.save(userId, remote);
            setError(null);
          }
        }
      } catch {
        if (!isCancelled) {
          setError(t.todo.loadErrorFallback);
        }
      } finally {
        if (!isCancelled) {
          setLoading(false);
        }
      }
    };

    void loadUserTodos();

    return () => {
      isCancelled = true;
    };
  }, [userId, t.todo.loadErrorFallback]);

  const handleAddTodo = async () => {
    const trimmed = newTitle.trim();
    if (!trimmed) {
      Alert.alert(t.common.attention, t.todo.emptyTitleWarning);
      return;
    }

    setIsSubmitting(true);

    try {
      const newItem: TodoItem =
        isSupabaseConfigured && userId
          ? await supabaseService.createTodo(userId, trimmed)
          : {
              id: Date.now(),
              userId: 1,
              title: trimmed,
              completed: false,
            };

      const nextTodos = [newItem, ...todos];
      setTodoState({ ownerId: userId, items: nextTodos });
      await todoStorage.save(userId, nextTodos);
      setNewTitle('');
      setShowAddModal(false);
      addNotification({
        title: t.todo.notifAddedTitle,
        subtitle: `"${trimmed}" ${t.todo.notifAddedSub}`,
        iconName: 'cart-plus',
        iconColor: '#0284c7',
        iconBg: '#e0f2fe',
        targetScreen: '/todo',
      });
      if (Platform.OS !== 'web') {
        Alert.alert(t.todo.addedSuccessTitle, `"${trimmed}" ${t.todo.addedSuccessMsg}`);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t.todo.addErrorFallback;
      Alert.alert(t.common.error, msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleTodo = useCallback(async (item: TodoItem) => {
    const newStatus = !item.completed;
    setUpdatingId(item.id);

    try {
      if (isSupabaseConfigured && userId) {
        await supabaseService.updateTodoStatus(userId, item.id, newStatus);
      }
      const nextTodos = todos.map(tItem =>
        tItem.id === item.id ? { ...tItem, completed: newStatus } : tItem
      );
      setTodoState({ ownerId: userId, items: nextTodos });
      await todoStorage.save(userId, nextTodos);
      if (newStatus) {
        addNotification({
          title: t.todo.notifCompletedTitle,
          subtitle: `"${item.title}" ${t.todo.notifCompletedSub}`,
          iconName: 'cart-check',
          iconColor: '#16a34a',
          iconBg: '#dcfce7',
          targetScreen: '/todo',
        });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t.todo.toggleErrorFallback;
      Alert.alert(t.common.error, msg);
    } finally {
      setUpdatingId(null);
    }
  }, [todos, userId, addNotification, t]);

  const executeDelete = useCallback(async (item: TodoItem) => {
    try {
      if (isSupabaseConfigured && userId) {
        await supabaseService.deleteTodo(userId, item.id);
      }
      const nextTodos = todos.filter(tItem => tItem.id !== item.id);
      setTodoState({ ownerId: userId, items: nextTodos });
      await todoStorage.save(userId, nextTodos);
      addNotification({
        title: t.todo.notifDeletedTitle,
        subtitle: `"${item.title}" ${t.todo.notifDeletedSub}`,
        iconName: 'cart-remove',
        iconColor: '#dc2626',
        iconBg: '#fee2e2',
        targetScreen: '/todo',
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t.todo.deleteErrorFallback;
      if (Platform.OS === 'web') {
        window.alert(`${t.common.attention}: ${msg}`);
      } else {
        Alert.alert(t.common.attention, msg);
      }
    }
  }, [todos, userId, addNotification, t]);

  const handleDeleteTodo = useCallback((item: TodoItem) => {
    if (Platform.OS === 'web') {
      const ok = window.confirm(`${t.todo.deleteConfirmPrefix} "${item.title}" ${t.todo.deleteConfirmSuffix}`);
      if (ok) {
        void executeDelete(item);
      }
      return;
    }

    Alert.alert(t.todo.deleteTitle, `${t.todo.deleteConfirmPrefix} "${item.title}" ${t.todo.deleteConfirmSuffix}`, [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: t.common.delete,
        style: 'destructive',
        onPress: () => {
          void executeDelete(item);
        },
      },
    ]);
  }, [executeDelete, t]);

  const keyExtractor = useCallback((item: TodoItem) => String(item.id), []);

  const renderTodoItem = useCallback(
    ({ item }: { item: TodoItem }) => (
      <TodoRowCard
        item={item}
        isUpdating={updatingId === item.id}
        onToggle={handleToggleTodo}
        onDelete={handleDeleteTodo}
        s={s}
        colors={colors}
        t={t}
      />
    ),
    [updatingId, handleToggleTodo, handleDeleteTodo, s, colors, t]
  );

  const filteredTodos = useMemo(() => {
    let list = todos;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(t => t.title.toLowerCase().includes(q));
    }

    return list.slice().sort((a, b) => {
      if (a.completed === b.completed) return 0;
      return a.completed ? 1 : -1;
    });
  }, [todos, searchQuery]);

  return (
    <View style={s.root}>
      <StatusBar barStyle={colors.statusBarStyle} />
      <SafeAreaView edges={['top']} style={s.topSafeArea} />

      <View style={s.headerContainer}>
        <Text style={s.headerTitle}>{t.todo.title}</Text>

        <TouchableOpacity
          style={s.roundBtn}
          activeOpacity={0.8}
          onPress={() => setShowAddModal(true)}
          accessibilityLabel={t.todo.addA11y}
        >
          <MaterialIcons name="add" size={26} color={colors.textBrand} />
        </TouchableOpacity>
      </View>

      <View style={s.searchContainer}>
        <View style={s.searchBar}>
          <Feather name="search" size={17} color={colors.textBrand} style={s.searchIcon} />
          <TextInput
            style={s.searchInput}
            placeholder={t.todo.searchPlaceholder}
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

      {loading ? (
        <View style={s.centerContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={s.loadingText}>{t.todo.connectingApi}</Text>
        </View>
      ) : error ? (
        <View style={s.centerContainer}>
          <MaterialIcons name="error-outline" size={48} color={colors.error} />
          <Text style={s.errorTitle}>{t.todo.loadFailedTitle}</Text>
          <Text style={s.errorSubtitle}>{error}</Text>
          <TouchableOpacity
            style={s.retryBtn}
            onPress={() => {
              setLoading(true);
              void refetch().then(() => setLoading(false));
            }}
          >
            <MaterialIcons name="replay" size={18} color="#ffffff" />
            <Text style={s.retryBtnText}>{t.todo.tryAgain}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={filteredTodos}
          keyExtractor={keyExtractor}
          renderItem={renderTodoItem}
          initialNumToRender={10}
          maxToRenderPerBatch={10}
          windowSize={5}
          removeClippedSubviews={Platform.OS === 'android'}
          contentContainerStyle={[s.listContainer, { paddingBottom: BottomTabInset + 40 }]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={refetch}
              colors={[colors.primary]}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <View style={s.emptyContainer}>
              <MaterialCommunityIcons name="clipboard-text-outline" size={48} color={colors.textMuted} />
              {searchQuery.trim() ? (
                <>
                  <Text style={s.emptyText}>{t.todo.emptyTitle}</Text>
                  <Text style={s.emptySubtext}>
                    {`${t.todo.emptySearchPrefix} "${searchQuery}".`}
                  </Text>
                </>
              ) : (
                <>
                  <Text style={s.emptyText}>{t.todo.emptyListTitle}</Text>
                  <Text style={s.emptySubtext}>{t.todo.emptyListSub}</Text>
                  <TouchableOpacity
                    style={s.emptyAddBtn}
                    activeOpacity={0.85}
                    onPress={() => setShowAddModal(true)}
                  >
                    <MaterialIcons name="add" size={18} color="#ffffff" />
                    <Text style={s.emptyAddBtnText}>{t.todo.addItemBtn}</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          }
        />
      )}

      <Modal
        visible={showAddModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAddModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={s.modalBackdrop}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowAddModal(false)} />
          <View style={s.modalContent}>
            <View style={s.modalHeader}>
              <View style={s.modalTitleRow}>
                <MaterialIcons name="add-shopping-cart" size={22} color={colors.textBrand} />
                <Text style={s.modalTitle}>{t.todo.addModalTitle}</Text>
              </View>
              <TouchableOpacity
                onPress={() => setShowAddModal(false)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <MaterialIcons name="close" size={22} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={s.formGroup}>
              <Text style={s.formLabel}>{t.todo.itemLabel}</Text>
              <TextInput
                style={s.formInput}
                value={newTitle}
                onChangeText={setNewTitle}
                placeholder={t.todo.itemPlaceholder}
                placeholderTextColor={colors.textMuted}
                autoFocus
                returnKeyType="done"
                onSubmitEditing={handleAddTodo}
                editable={!isSubmitting}
              />
            </View>

            <View style={s.presetRow}>
              {t.todo.presets.map(preset => (
                <TouchableOpacity
                  key={preset}
                  style={s.presetChip}
                  onPress={() => setNewTitle(`${t.todo.buyPrefix} ${preset}`)}
                >
                  <Text style={s.presetChipText}>+ {preset}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={s.modalActions}>
              <TouchableOpacity
                style={s.modalCancelBtn}
                onPress={() => setShowAddModal(false)}
                disabled={isSubmitting}
              >
                <Text style={s.modalCancelText}>{t.common.cancel}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.modalSaveBtn, isSubmitting && { opacity: 0.7 }]}
                onPress={handleAddTodo}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <>
                    <MaterialIcons name="check" size={18} color="#ffffff" />
                    <Text style={s.modalSaveText}>{t.todo.saveToList}</Text>
                  </>
                )}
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
    headerTitle: {
      fontSize: 22,
      fontWeight: '800',
      color: C.textBrand,
      letterSpacing: -0.4,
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

    searchContainer: {
      paddingHorizontal: 16,
      marginBottom: 12,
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

    listContainer: {
      paddingTop: 4,
    },
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: C.surface,
      borderRadius: 18,
      paddingVertical: 14,
      paddingHorizontal: 16,
      marginHorizontal: 16,
      marginBottom: 10,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.04,
      shadowRadius: 6,
      elevation: 1.5,
      borderWidth: 1,
      borderColor: C.borderLight,
    },
    cardCompleted: {
      opacity: 0.65,
      backgroundColor: C.surfaceMuted,
      borderColor: C.border,
    },
    checkBtn: {
      marginRight: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cardMiddle: {
      flex: 1,
      marginRight: 10,
      justifyContent: 'center',
    },
    cardTitle: {
      fontSize: 15,
      fontWeight: '600',
      color: C.textHeading,
      lineHeight: 21,
      letterSpacing: -0.2,
    },
    cardTitleCompleted: {
      textDecorationLine: 'line-through',
      color: C.textMuted,
      fontWeight: '500',
    },
    trashBtn: {
      padding: 6,
      alignItems: 'center',
      justifyContent: 'center',
    },

    centerContainer: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 32,
      marginTop: 40,
    },
    loadingText: {
      marginTop: 14,
      fontSize: 14,
      fontWeight: '600',
      color: C.textBrand,
    },
    loadingSubtext: {
      marginTop: 4,
      fontSize: 11,
      color: C.textMuted,
    },
    errorTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: C.textHeading,
      marginTop: 12,
    },
    errorSubtitle: {
      fontSize: 12,
      color: C.textSecondary,
      textAlign: 'center',
      marginTop: 4,
      marginBottom: 16,
    },
    retryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: C.primaryDark,
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 12,
    },
    retryBtnText: {
      color: '#ffffff',
      fontSize: 13,
      fontWeight: '700',
    },
    emptyContainer: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 48,
      paddingHorizontal: 24,
    },
    emptyText: {
      fontSize: 15,
      fontWeight: '700',
      color: C.textHeading,
      marginTop: 12,
    },
    emptySubtext: {
      fontSize: 12,
      color: C.textSecondary,
      textAlign: 'center',
      marginTop: 4,
    },
    emptyAddBtn: {
      marginTop: 16,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: C.primary,
      paddingHorizontal: 18,
      paddingVertical: 11,
      borderRadius: 12,
    },
    emptyAddBtnText: {
      color: '#ffffff',
      fontSize: 13,
      fontWeight: '700',
    },

    modalBackdrop: {
      flex: 1,
      backgroundColor: C.modalBackdrop,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 20,
    },
    modalContent: {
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
      marginBottom: 16,
    },
    modalTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    modalTitle: {
      fontSize: 17,
      fontWeight: '800',
      color: C.textHeading,
    },
    formGroup: {
      marginBottom: 12,
      gap: 6,
    },
    formLabel: {
      fontSize: 12,
      fontWeight: '700',
      color: C.textSubtle,
    },
    formInput: {
      borderWidth: 1,
      borderColor: C.borderInput,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 11,
      fontSize: 14,
      color: C.textHeading,
      backgroundColor: C.surfaceMuted,
    },
    presetRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
      marginBottom: 18,
    },
    presetChip: {
      backgroundColor: C.surfaceAlt,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 8,
    },
    presetChipText: {
      fontSize: 11,
      color: C.textSubtle,
      fontWeight: '600',
    },
    modalActions: {
      flexDirection: 'row',
      gap: 10,
    },
    modalCancelBtn: {
      flex: 1,
      paddingVertical: 12,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: C.borderInput,
      alignItems: 'center',
      backgroundColor: C.surface,
    },
    modalCancelText: {
      fontSize: 13,
      fontWeight: '700',
      color: C.textSubtle,
    },
    modalSaveBtn: {
      flex: 1.5,
      paddingVertical: 12,
      borderRadius: 14,
      backgroundColor: C.primaryDark,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
      gap: 6,
    },
    modalSaveText: {
      fontSize: 13,
      fontWeight: '700',
      color: '#ffffff',
    },
  });
}
