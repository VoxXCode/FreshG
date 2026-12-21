import React, { useState, useEffect, useCallback, type ComponentProps } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform, Keyboard, Animated } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Tabs, useRouter } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useAppTheme } from '@/context/theme-context';
import { useAppTranslation } from '@/constants/translations';

type TabDef = {
  name: string;
  labelKey: 'home' | 'stok' | 'belanja' | 'profile';
  renderIcon: (focused: boolean, color: string) => React.ReactNode;
};

const LEFT_TABS: TabDef[] = [
  {
    name: 'index',
    labelKey: 'home',
    renderIcon: (focused, color) => (
      <Ionicons name={focused ? 'home' : 'home-outline'} size={23} color={color} />
    ),
  },
  {
    name: 'stok',
    labelKey: 'stok',
    renderIcon: (focused, color) => (
      <MaterialCommunityIcons
        name={focused ? 'fridge' : 'fridge-outline'}
        size={23}
        color={color}
      />
    ),
  },
];

const RIGHT_TABS: TabDef[] = [
  {
    name: 'todo',
    labelKey: 'belanja',
    renderIcon: (focused, color) => (
      <Ionicons
        name={focused ? 'clipboard' : 'clipboard-outline'}
        size={23}
        color={color}
      />
    ),
  },
  {
    name: 'profile',
    labelKey: 'profile',
    renderIcon: (focused, color) => (
      <Ionicons
        name={focused ? 'person' : 'person-outline'}
        size={23}
        color={color}
      />
    ),
  },
];

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const TabBarButton = React.memo(function TabBarButton({
  tabDef,
  routeKey,
  label,
  focused,
  emitter,
  navigateToTab,
  activeColor,
  inactiveColor,
}: {
  tabDef: TabDef;
  routeKey?: string;
  label: string;
  focused: boolean;
  emitter: TabBarProps['emitter'];
  navigateToTab: TabBarProps['navigateToTab'];
  activeColor: string;
  inactiveColor: string;
}) {
  const color = focused ? activeColor : inactiveColor;

  const onPress = useCallback(() => {
    const target = routeKey ?? tabDef.name;
    const event = emitter.emit({
      type: 'tabPress',
      target,
      canPreventDefault: true,
    });
    if (!focused && !event.defaultPrevented && routeKey) {
      navigateToTab(routeKey);
    }
  }, [focused, emitter, navigateToTab, routeKey, tabDef.name]);

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      style={s.tab}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
    >
      {tabDef.renderIcon(focused, color)}
      <Text style={[s.label, { color, fontWeight: focused ? '700' : '500' }]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
});

const BottomTabBar = React.memo(function BottomTabBar({
  state,
  emitter,
  navigateToTab,
}: TabBarProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const { t } = useAppTranslation();
  const [isKeyboardVisible, setKeyboardVisible] = useState(false);
  const [anim] = useState(() => new Animated.Value(1));

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, () => {
      setKeyboardVisible(true);
      Animated.timing(anim, {
        toValue: 0,
        duration: 150,
        useNativeDriver: true,
      }).start();
    });

    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardVisible(false);
      Animated.timing(anim, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }).start();
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [anim]);

  const handleOpenScan = useCallback(() => {
    router.push('/scan');
  }, [router]);

  const currentRouteName = state.routes[state.index]?.name;
  if (
    currentRouteName === 'login' ||
    currentRouteName === 'scan' ||
    currentRouteName === 'notifikasi' ||
    currentRouteName === 'setting-notifikasi' ||
    currentRouteName === 'password-security'
  ) {
    return null;
  }

  const bottomInset = Math.max(insets.bottom, Platform.OS === 'android' ? 12 : 14);

  return (
    <Animated.View
      style={[
        s.wrapper,
        {
          backgroundColor: colors.tabBarBg,
          borderTopColor: colors.tabBarBorder,
          paddingBottom: bottomInset,
          opacity: anim,
          transform: [
            {
              translateY: anim.interpolate({
                inputRange: [0, 1],
                outputRange: [100, 0],
              }),
            },
          ],
        },
      ]}
      pointerEvents={isKeyboardVisible ? 'none' : 'auto'}
    >
      <View style={s.container}>
        <View style={s.tabGroup}>
          {LEFT_TABS.map((tabDef) => {
            const route = state.routes.find((r) => r.name === tabDef.name);
            return (
              <TabBarButton
                key={tabDef.name}
                tabDef={tabDef}
                routeKey={route?.key}
                label={t.tabs[tabDef.labelKey]}
                focused={currentRouteName === tabDef.name}
                emitter={emitter}
                navigateToTab={navigateToTab}
                activeColor={colors.tabActive}
                inactiveColor={colors.tabInactive}
              />
            );
          })}
        </View>

        <View style={s.fabWrapper}>
          <TouchableOpacity
            style={[
              s.fabOuter,
              { backgroundColor: colors.fabRing, borderColor: colors.fabRing },
            ]}
            activeOpacity={0.85}
            onPress={handleOpenScan}
            accessibilityRole="button"
            accessibilityLabel={t.tabs.scanCamera}
          >
            <View style={[s.fabInner, { backgroundColor: colors.primary }]}>
              <MaterialCommunityIcons name="camera" size={24} color="#ffffff" />
            </View>
          </TouchableOpacity>
        </View>

        <View style={s.tabGroup}>
          {RIGHT_TABS.map((tabDef) => {
            const route = state.routes.find((r) => r.name === tabDef.name);
            return (
              <TabBarButton
                key={tabDef.name}
                tabDef={tabDef}
                routeKey={route?.key}
                label={t.tabs[tabDef.labelKey]}
                focused={currentRouteName === tabDef.name}
                emitter={emitter}
                navigateToTab={navigateToTab}
                activeColor={colors.tabActive}
                inactiveColor={colors.tabInactive}
              />
            );
          })}
        </View>
      </View>
    </Animated.View>
  );
});

export default BottomTabBar;

const s = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    borderTopWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 8,
  },
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingTop: 8,
  },
  tabGroup: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  tab: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    minWidth: 56,
    gap: 4,
  },
  label: {
    fontSize: 11,
    letterSpacing: 0.1,
  },
  fabWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -22,
    zIndex: 10,
    paddingHorizontal: 6,
  },
  fabOuter: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 6,
    borderWidth: 2,
  },
  fabInner: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
