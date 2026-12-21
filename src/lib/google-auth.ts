import { Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { makeRedirectUri } from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { authStorage } from '@/utils/auth-storage';

WebBrowser.maybeCompleteAuthSession();

const googleWebClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() ?? '';
const googleIosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim() ?? '';

export type GoogleAuthOutcome =
  | { success: true; accessToken?: string }
  | { success: false; cancelled?: boolean; error?: string };

function isPlaceholder(val: string): boolean {
  return !val || val.includes('YOUR_');
}

function isExpoGo(): boolean {
  return Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
}

export function isNativeGoogleSignInSupported(): boolean {
  return (
    Platform.OS !== 'web' &&
    !isExpoGo() &&
    !isPlaceholder(googleWebClientId)
  );
}

function extractUrlParams(url: string): Record<string, string> {
  const params: Record<string, string> = {};
  const [withoutHash, hashPart] = url.split('#');
  const queryPart = withoutHash.split('?')[1];

  const parseSegment = (segment?: string) => {
    if (!segment) return;
    for (const pair of segment.split('&')) {
      if (!pair) continue;
      const eqIndex = pair.indexOf('=');
      if (eqIndex === -1) continue;
      const key = decodeURIComponent(pair.slice(0, eqIndex));
      const value = decodeURIComponent(pair.slice(eqIndex + 1).replace(/\+/g, ' '));
      params[key] = value;
    }
  };

  parseSegment(queryPart);
  parseSegment(hashPart);
  return params;
}

async function signInWithGoogleNative(): Promise<GoogleAuthOutcome> {
  if (!supabase) {
    return { success: false, error: 'Supabase belum dikonfigurasi di .env.' };
  }

  try {
    const googleSignInModule = await import('@react-native-google-signin/google-signin');
    const {
      GoogleSignin,
      isCancelledResponse,
      isErrorWithCode,
      isSuccessResponse,
      statusCodes,
    } = googleSignInModule;

    GoogleSignin.configure({
      webClientId: googleWebClientId,
      ...(Platform.OS === 'ios' && !isPlaceholder(googleIosClientId)
        ? { iosClientId: googleIosClientId }
        : {}),
      scopes: ['openid', 'profile', 'email'],
    });

    if (Platform.OS === 'android') {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    }

    try {
      const response = await GoogleSignin.signIn();

      if (isCancelledResponse(response)) {
        return { success: false, cancelled: true };
      }

      if (!isSuccessResponse(response)) {
        return { success: false, error: 'Login Google tidak mengembalikan sesi.' };
      }

      const idToken = response.data.idToken;
      if (!idToken) {
        return {
          success: false,
          error:
            'ID token Google tidak ditemukan. Pastikan EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID sudah diisi dengan Web Client ID.',
        };
      }

      await authStorage.setBiometricLocked(false);
      const { data, error } = await supabase.auth.signInWithIdToken({
        provider: 'google',
        token: idToken,
      });

      if (error) {
        return { success: false, error: error.message };
      }

      return { success: true, accessToken: data.session?.access_token };
    } catch (error: unknown) {
      if (isErrorWithCode(error)) {
        if (error.code === statusCodes.SIGN_IN_CANCELLED) {
          return { success: false, cancelled: true };
        }
        if (error.code === statusCodes.IN_PROGRESS) {
          return { success: false, error: 'Proses login Google sedang berlangsung.' };
        }
        if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
          return {
            success: false,
            error: 'Google Play Services tidak tersedia atau perlu diperbarui.',
          };
        }
        if (error.code === '10' || error.message.includes('DEVELOPER_ERROR')) {
          return {
            success: false,
            error:
              'Konfigurasi Google Android belum cocok (DEVELOPER_ERROR). Pastikan package name com.freshg.app dan SHA-1 keystore terdaftar di Google Cloud Console.',
          };
        }
        return { success: false, error: error.message };
      }

      throw error;
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Gagal memuat Google Sign-In.';
    return { success: false, error: message };
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timeout saat ${label}. Periksa koneksi internet lalu coba lagi.`));
    }, ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

let activeCallbackPromise: Promise<GoogleAuthOutcome> | null = null;
let lastHandledCallbackUrl: string | null = null;

export async function completeGoogleCallbackUrl(url: string): Promise<GoogleAuthOutcome> {
  if (!supabase) {
    return { success: false, error: 'Supabase belum dikonfigurasi di .env.' };
  }
  const client = supabase;

  if (lastHandledCallbackUrl === url && activeCallbackPromise) {
    return activeCallbackPromise;
  }

  const run = async (): Promise<GoogleAuthOutcome> => {
    const params = extractUrlParams(url);
    if (params.error_description || params.error) {
      return {
        success: false,
        error: params.error_description || params.error || 'Otorisasi Google ditolak.',
      };
    }

    if (params.code) {
      console.log('[GoogleAuth] 4. Exchanging auth code for session...');
      await authStorage.setBiometricLocked(false);
      const { data: exchangeData, error: exchangeErr } = await withTimeout(
        client.auth.exchangeCodeForSession(params.code),
        15000,
        'menukar kode login Google'
      );
      if (exchangeErr) {
        return { success: false, error: exchangeErr.message };
      }
      console.log('[GoogleAuth] 5. Session ready (PKCE).');
      return { success: true, accessToken: exchangeData.session?.access_token };
    }

    if (params.access_token && params.refresh_token) {
      console.log('[GoogleAuth] 4. Setting session from tokens...');
      await authStorage.setBiometricLocked(false);
      const { data: sessionData, error: sessionErr } = await withTimeout(
        client.auth.setSession({
          access_token: params.access_token,
          refresh_token: params.refresh_token,
        }),
        15000,
        'menyimpan sesi login Google'
      );
      if (sessionErr) {
        return { success: false, error: sessionErr.message };
      }
      console.log('[GoogleAuth] 5. Session ready (implicit).');
      return { success: true, accessToken: sessionData.session?.access_token };
    }

    return { success: false, error: 'Token sesi tidak ditemukan pada callback Google Auth.' };
  };

  lastHandledCallbackUrl = url;
  activeCallbackPromise = run().finally(() => {
    setTimeout(() => {
      if (lastHandledCallbackUrl === url) {
        lastHandledCallbackUrl = null;
        activeCallbackPromise = null;
      }
    }, 3000);
  });

  return activeCallbackPromise;
}

async function signInWithGoogleOAuth(): Promise<GoogleAuthOutcome> {
  if (!supabase) {
    return { success: false, error: 'Supabase belum dikonfigurasi di .env.' };
  }

  try {
    if (Platform.OS === 'web') {
      const redirectTo =
        typeof window !== 'undefined' ? `${window.location.origin}/login` : undefined;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          queryParams: {
            prompt: 'select_account',
          },
        },
      });
      if (error) {
        return { success: false, error: error.message };
      }
      return { success: true };
    }

    // Clear any lingering Android Custom Tab auth session before launching a new one
    try {
      WebBrowser.dismissAuthSession();
    } catch {
      // Ignore if no active session
    }

    const redirectTo = makeRedirectUri({
      scheme: 'freshg',
      path: 'auth/callback',
    });
    console.log('[GoogleAuth] 1. Requesting OAuth URL, redirectTo:', redirectTo);

    const { data, error } = await withTimeout(
      supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          skipBrowserRedirect: true,
          queryParams: {
            prompt: 'select_account',
          },
        },
      }),
      15000,
      'membuat URL login Google'
    );

    if (error) {
      return { success: false, error: error.message };
    }
    if (!data?.url) {
      return { success: false, error: 'URL login Google tidak diterima dari Supabase.' };
    }

    console.log('[GoogleAuth] 2. Opening browser auth session...');
    const authResult = await WebBrowser.openAuthSessionAsync(data.url, redirectTo, {
      showInRecents: false,
      createTask: true,
      useProxyActivity: false,
    });
    console.log('[GoogleAuth] 3. Browser returned:', authResult.type);

    if (authResult.type === 'cancel' || authResult.type === 'dismiss') {
      return { success: false, cancelled: true };
    }

    if (authResult.type !== 'success' || !authResult.url) {
      return { success: false, error: 'Login Google tidak selesai. Silakan coba lagi.' };
    }

    return await completeGoogleCallbackUrl(authResult.url);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Gagal masuk dengan Google.';
    return { success: false, error: message };
  } finally {
    try {
      WebBrowser.dismissAuthSession();
    } catch {
      // Ignore cleanup errors
    }
  }
}

export async function signInWithGoogle(): Promise<GoogleAuthOutcome> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      success: false,
      error:
        'Google Auth memerlukan konfigurasi EXPO_PUBLIC_SUPABASE_URL dan EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY terlebih dahulu.',
    };
  }

  if (isNativeGoogleSignInSupported()) {
    return signInWithGoogleNative();
  }

  return signInWithGoogleOAuth();
}

export async function signOutGoogle(): Promise<void> {
  if (Platform.OS === 'web' || isExpoGo()) return;
  try {
    const { GoogleSignin } = await import('@react-native-google-signin/google-signin');
    if (GoogleSignin.hasPreviousSignIn()) {
      await GoogleSignin.signOut();
    }
  } catch {
    // Ignore when native module is unavailable or not configured
  }
}
