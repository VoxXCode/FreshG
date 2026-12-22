import { useEffect } from 'react';
import { LogBox } from 'react-native';
import { DarkTheme, DefaultTheme, ThemeProvider, Tabs, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import * as Notifications from 'expo-notifications';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import BottomTabBar from '@/components/bottom-tab-bar';
import { AuthProvider, useAuth } from '@/context/auth-context';
import { IngredientsProvider } from '@/context/ingredients-context';
import { PreferencesProvider, usePreferences } from '@/context/preferences-context';
import { NotificationCenterProvider, useNotificationCenter } from '@/context/notification-context';
import { UserLocationProvider } from '@/context/user-location-context';
import { AppThemeProvider, useAppTheme } from '@/context/theme-context';
import { useAppState } from '@/hooks/use-app-state';

LogBox.ignoreAllLogs(true);

SplashScreen.preventAutoHideAsync();

function GlobalNotificationHandler() {
  const router = useRouter();
  const { addNotification } = useNotificationCenter();

  useEffect(() => {
    const receivedSub = Notifications.addNotificationReceivedListener((notification) => {
      const { title, body, data } = notification.request.content;
      const payloadData = data as { screen?: string } | undefined;
      addNotification({
        title: title || 'Notifikasi FreshG',
        subtitle: body || 'Anda memiliki pembaruan baru di FreshG.',
        iconName: 'bell-ring-outline',
        iconColor: '#064e3b',
        iconBg: '#dcfce7',
        targetScreen: payloadData?.screen,
      });
    });

    const responseSub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response?.notification?.request?.content?.data as { screen?: string } | undefined;
      if (data?.screen) {
        console.log('[RootLayout] Deep linking via notification tap ke:', data.screen);
        try {
          router.push(data.screen as any);
        } catch (err) {
          console.log('[RootLayout] Gagal navigasi deep link:', err);
        }
      }
    });

    return () => {
      receivedSub.remove();
      responseSub.remove();
    };
  }, [router, addNotification]);

  return null;
}

function GlobalLifecycleHandler() {
  const { flushPreferences } = usePreferences();

  useAppState({
    onChange: (nextState, previousState) => {
      console.log(`[AppState] Status berubah: ${previousState} -> ${nextState}`);
    },
    onBackground: () => {
      console.log('[AppState] Aplikasi masuk background -> menyimpan preferensi...');
      void flushPreferences();
    },
    onForeground: () => {
      console.log('[AppState] Aplikasi kembali ke foreground (active).');
    },
  });

  return null;
}

function AuthNavigationGuard() {
  const { isAuthenticated, isLoading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;

    const inLoginScreen = segments[0] === 'login';
    const inAuthCallback = (segments[0] as string) === 'auth';

    if (!isAuthenticated && !inLoginScreen && !inAuthCallback) {
      console.log('[AuthGuard] Belum login. Mengarahkan ke /login...');
      router.replace('/login');
    } else if (isAuthenticated && inLoginScreen) {
      console.log('[AuthGuard] Sesi aktif terdeteksi. Mengarahkan ke beranda...');
      router.replace('/');
    }
  }, [isAuthenticated, isLoading, segments, router]);

  return null;
}

function MainNavigation() {
  const { isDark } = useAppTheme();

  return (
    <ThemeProvider value={isDark ? DarkTheme : DefaultTheme}>
      <AnimatedSplashOverlay />
      <AuthNavigationGuard />
      <GlobalLifecycleHandler />
      <GlobalNotificationHandler />
      <Tabs
        key="tabs-full-history"
        backBehavior="fullHistory"
        screenOptions={{
          headerShown: false,
          tabBarHideOnKeyboard: true,
        }}
        tabBar={(props) => <BottomTabBar {...props} />}
      >
        <Tabs.Screen name="index"       options={{ title: 'Home' }} />
        <Tabs.Screen name="stok"        options={{ title: 'Stok' }} />
        <Tabs.Screen name="todo"        options={{ title: 'Belanja' }} />
        <Tabs.Screen name="profile"     options={{ title: 'Profile' }} />

        <Tabs.Screen name="notifikasi"          options={{ title: 'Notification', href: null }} />
        <Tabs.Screen name="setting-notifikasi"  options={{ title: 'Notification Settings', href: null }} />
        <Tabs.Screen name="password-security"   options={{ title: 'Password & Security', href: null }} />
        <Tabs.Screen name="rekap-keuangan"      options={{ title: 'Rekap Keuangan', href: null }} />
        <Tabs.Screen name="lokasi"      options={{ href: null }} />
        <Tabs.Screen name="sensor"      options={{ href: null }} />
        <Tabs.Screen name="scan"        options={{ href: null }} />
        <Tabs.Screen name="login"       options={{ href: null }} />
        <Tabs.Screen name="auth/callback" options={{ href: null }} />
        <Tabs.Screen name="explore"     options={{ href: null }} />
      </Tabs>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <AppThemeProvider>
      <AuthProvider>
        <PreferencesProvider>
          <UserLocationProvider>
            <NotificationCenterProvider>
              <IngredientsProvider>
                <MainNavigation />
              </IngredientsProvider>
            </NotificationCenterProvider>
          </UserLocationProvider>
        </PreferencesProvider>
      </AuthProvider>
    </AppThemeProvider>
  );
}
