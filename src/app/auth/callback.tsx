import { useEffect, useRef } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import { useAuth } from '@/hooks/use-auth';
import { useAppTheme } from '@/context/theme-context';
import { completeGoogleCallbackUrl } from '@/lib/google-auth';

export default function AuthCallbackScreen() {
  const router = useRouter();
  const { isAuthenticated, isLoading } = useAuth();
  const { colors } = useAppTheme();
  const handledRef = useRef(false);

  useEffect(() => {
    if (isAuthenticated) {
      router.replace('/');
      return;
    }
    if (isLoading || handledRef.current) return;

    handledRef.current = true;
    const processInitialUrl = async () => {
      try {
        const initialUrl = await Linking.getInitialURL();
        if (initialUrl && (initialUrl.includes('code=') || initialUrl.includes('access_token='))) {
          const result = await completeGoogleCallbackUrl(initialUrl);
          if (result.success) {
            router.replace('/');
            return;
          }
        }
      } catch {
        // Fallback below
      }
      router.replace('/login');
    };

    void processInitialUrl();
  }, [isAuthenticated, isLoading, router]);

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <ActivityIndicator size="large" color={colors.primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
