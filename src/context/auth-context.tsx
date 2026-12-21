import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { authStorage } from '@/utils/auth-storage';
import { securityStorage } from '@/utils/security-storage';
import { api } from '@/data/services/api';
import { toUserProfile } from '@/data/mappers/user.mapper';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { signInWithGoogle, signOutGoogle } from '@/lib/google-auth';
import { supabaseService } from '@/data/services/supabase-service';
import type {
  AuthContextValue,
  LoginCredentials,
  LoginResponseDTO,
  LoginResult,
  SignUpCredentials,
} from '@/types/auth';
import { DEFAULT_AVATAR_URL, type UpdateUserProfileInput, type UserProfile } from '@/types/user';
import type { UserProfileDTO } from '@/data/dto/user.dto';

const AuthContext = createContext<AuthContextValue | null>(null);

function userProfileToDTO(profile: UserProfile): UserProfileDTO {
  const numericId = Number.parseInt(profile.id.replace(/\D/g, '').slice(0, 9), 10);
  return {
    id: Number.isNaN(numericId) ? 1 : numericId,
    full_name: profile.name,
    email: profile.email,
    avatar_url: profile.avatarUrl || DEFAULT_AVATAR_URL,
    member_code: profile.memberId.replace(/^#/, ''),
    membership_tier: profile.membershipLabel,
    impact_stats: {
      saved_amount_idr: profile.impact.savedAmount,
      rescued_items: profile.impact.rescuedItems,
      success_rate: profile.impact.successPercent,
      co2_prevented_kg: profile.impact.co2PreventedKg,
      percentile_rank: profile.impact.topPercentile,
    },
  };
}

function buildFallbackProfile(id: string, email?: string | null, fullName?: string | null): UserProfile {
  const cleanEmail = email ?? '';
  const code = `FG-${id.replace(/-/g, '').slice(0, 6).toUpperCase()}`;
  return {
    id,
    name: fullName?.trim() || (cleanEmail ? cleanEmail.split('@')[0] : 'Pengguna FreshG'),
    email: cleanEmail,
    avatarUrl: DEFAULT_AVATAR_URL,
    memberId: `#${code}`,
    membershipLabel: 'Member FreshG',
    impact: {
      savedAmount: 0,
      rescuedItems: 0,
      successPercent: 0,
      co2PreventedKg: 0,
      topPercentile: 50,
    },
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [rawUser, setRawUser] = useState<UserProfileDTO | null>(null);
  const rawUserRef = useRef<UserProfileDTO | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [supabaseUserMeta, setSupabaseUserMeta] = useState<{
    id: string;
    email?: string | null;
    fullName?: string | null;
  } | null>(null);

  useEffect(() => {
    rawUserRef.current = rawUser;
  }, [rawUser]);

  // Hydrate initial session (Supabase Auth when configured, otherwise local SecureStore mock)
  useEffect(() => {
    let isMounted = true;

    if (isSupabaseConfigured && supabase) {
      const client = supabase;

      const initSupabaseSession = async () => {
        try {
          const isLocked = await authStorage.isBiometricLocked();
          if (isLocked) {
            if (!isMounted) return;
            setToken(null);
            setSupabaseUserMeta(null);
            setUser(null);
            setRawUser(null);
            return;
          }

          const {
            data: { session },
            error,
          } = await client.auth.getSession();

          if (!isMounted) return;
          if (error) {
            console.warn('[Auth] Gagal membaca sesi Supabase:', error.message);
          }

          if (session?.user) {
            const metaName =
              typeof session.user.user_metadata?.full_name === 'string'
                ? session.user.user_metadata.full_name
                : null;
            setToken(session.access_token);
            setSupabaseUserMeta({
              id: session.user.id,
              email: session.user.email,
              fullName: metaName,
            });
            setUser((prev) => prev ?? buildFallbackProfile(session.user.id, session.user.email, metaName));
          } else {
            setToken(null);
            setSupabaseUserMeta(null);
            setUser(null);
            setRawUser(null);
          }
        } catch (err) {
          console.warn('[Auth] Error inisialisasi Supabase:', err);
        } finally {
          if (isMounted) {
            setIsLoading(false);
          }
        }
      };

      void initSupabaseSession();

      const {
        data: { subscription },
      } = client.auth.onAuthStateChange((_event, session) => {
        if (!isMounted) return;
        if (session?.user) {
          if (session.refresh_token) {
            void securityStorage.load().then((secState) => {
              if (secState.settings.biometricOrPinEnabled) {
                void authStorage.setBiometricRefreshToken(session.refresh_token);
              }
            });
          }
          void authStorage.isBiometricLocked().then((isLocked) => {
            if (!isMounted || isLocked) return;
            const metaName =
              typeof session.user.user_metadata?.full_name === 'string'
                ? session.user.user_metadata.full_name
                : null;
            setToken(session.access_token);
            setSupabaseUserMeta({
              id: session.user.id,
              email: session.user.email,
              fullName: metaName,
            });
            setUser((prev) =>
              prev && prev.id === session.user.id
                ? prev
                : buildFallbackProfile(session.user.id, session.user.email, metaName)
            );
          });
        } else {
          setToken(null);
          setSupabaseUserMeta(null);
          setUser(null);
          setRawUser(null);
        }
      });

      return () => {
        isMounted = false;
        subscription.unsubscribe();
      };
    }

    const restoreSession = async () => {
      try {
        const storedToken = await authStorage.getAccessToken();
        const storedUser = await authStorage.getStoredUser<UserProfileDTO>();

        if (!isMounted) return;

        if (storedToken && storedUser) {
          setToken(storedToken);
          setRawUser(storedUser);
          setUser(toUserProfile(storedUser));
        }
      } catch (error) {
        console.warn('[Auth] Gagal membaca session dari SecureStore:', error);
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    void restoreSession();

    return () => {
      isMounted = false;
    };
  }, []);

  // Fetch or create public.profiles row outside onAuthStateChange callback
  useEffect(() => {
    if (!isSupabaseConfigured || !supabaseUserMeta?.id) return;
    let isMounted = true;

    const loadProfile = async () => {
      try {
        const profile = await supabaseService.getOrCreateProfile(
          supabaseUserMeta.id,
          supabaseUserMeta.email,
          supabaseUserMeta.fullName
        );
        if (!isMounted) return;
        setUser(profile);
        const dto = userProfileToDTO(profile);
        setRawUser(dto);
        await authStorage.setStoredUser(dto);
      } catch (err) {
        console.warn('[Auth] Gagal memuat profil dari Supabase:', err);
      }
    };

    void loadProfile();

    return () => {
      isMounted = false;
    };
  }, [supabaseUserMeta?.id, supabaseUserMeta?.email, supabaseUserMeta?.fullName]);

  const finalizeSession = useCallback(async (response: LoginResponseDTO) => {
    const accessToken = response.access_token;
    const userDTO = response.user;

    await authStorage.setAccessToken(accessToken);
    await authStorage.setStoredUser(userDTO);

    setToken(accessToken);
    setRawUser(userDTO);
    setUser(toUserProfile(userDTO));
  }, []);

  const login = async (credentials: LoginCredentials): Promise<LoginResult> => {
    const email = credentials.email.trim().toLowerCase();
    const password = credentials.password;

    if (isSupabaseConfigured && supabase) {
      try {
        await authStorage.setBiometricLocked(false);
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          return { success: false, error: error.message };
        }
        if (!data.session) {
          return { success: false, error: 'Sesi login tidak diterima dari server Supabase.' };
        }

        await authStorage.setBiometricLocked(false);
        await authStorage.setAccessToken(data.session.access_token);
        setToken(data.session.access_token);
        return { success: true };
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Terjadi kesalahan saat login Supabase.';
        return { success: false, error: message };
      }
    }

    try {
      const response = await api.login(credentials);
      await finalizeSession(response);
      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Terjadi kesalahan saat login.';
      return { success: false, error: message };
    }
  };

  const register = async (credentials: SignUpCredentials): Promise<LoginResult> => {
    const email = credentials.email.trim().toLowerCase();
    const password = credentials.password;
    const fullName = credentials.name?.trim();

    if (!isSupabaseConfigured || !supabase) {
      return {
        success: false,
        error:
          'Pendaftaran akun baru memerlukan konfigurasi Supabase di file .env.local.',
      };
    }

    if (!email || !password || password.length < 6) {
      return {
        success: false,
        error: 'Masukkan email valid dan kata sandi minimal 6 karakter.',
      };
    }

    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: fullName ? { full_name: fullName } : undefined,
        },
      });

      if (error) {
        return { success: false, error: error.message };
      }

      if (data.session) {
        await authStorage.setBiometricLocked(false);
        await authStorage.setAccessToken(data.session.access_token);
        setToken(data.session.access_token);
        return { success: true };
      }

      return {
        success: true,
        needsEmailConfirmation: true,
        message: 'Akun berhasil dibuat. Silakan cek email Anda untuk verifikasi sebelum masuk.',
      };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Gagal mendaftarkan akun.';
      return { success: false, error: message };
    }
  };

  const loginWithQuickAccess = useCallback(async (): Promise<{ success: boolean; error?: string }> => {
    if (isSupabaseConfigured && supabase) {
      try {
        await authStorage.setBiometricLocked(false);

        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (session?.user) {
          if (session.refresh_token) {
            await authStorage.setBiometricRefreshToken(session.refresh_token);
          }
          const metaName =
            typeof session.user.user_metadata?.full_name === 'string'
              ? session.user.user_metadata.full_name
              : null;
          await authStorage.setAccessToken(session.access_token);
          setToken(session.access_token);
          setSupabaseUserMeta({
            id: session.user.id,
            email: session.user.email,
            fullName: metaName,
          });
          setUser((prev) =>
            prev && prev.id === session.user.id
              ? prev
              : buildFallbackProfile(session.user.id, session.user.email, metaName)
          );
          return { success: true };
        }

        const savedRefreshToken = await authStorage.getBiometricRefreshToken();
        if (savedRefreshToken) {
          const { data: refreshed, error: refreshErr } = await supabase.auth.refreshSession({
            refresh_token: savedRefreshToken,
          });
          if (!refreshErr && refreshed.session?.user) {
            if (refreshed.session.refresh_token) {
              await authStorage.setBiometricRefreshToken(refreshed.session.refresh_token);
            }
            const metaName =
              typeof refreshed.session.user.user_metadata?.full_name === 'string'
                ? refreshed.session.user.user_metadata.full_name
                : null;
            await authStorage.setAccessToken(refreshed.session.access_token);
            setToken(refreshed.session.access_token);
            setSupabaseUserMeta({
              id: refreshed.session.user.id,
              email: refreshed.session.user.email,
              fullName: metaName,
            });
            setUser(
              buildFallbackProfile(
                refreshed.session.user.id,
                refreshed.session.user.email,
                metaName
              )
            );
            return { success: true };
          }
          await authStorage.clearBiometricRefreshToken();
          return {
            success: false,
            error:
              'Sesi sidik jari sudah kedaluwarsa. Silakan masuk ulang via Email atau Google untuk mengaktifkannya lagi.',
          };
        }

        return {
          success: false,
          error:
            'Login sidik jari belum terhubung ke akun. Masuk sekali via Email atau Google (pastikan Login Sidik Jari/PIN aktif di Pengaturan).',
        };
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Gagal memeriksa sesi Supabase.';
        return { success: false, error: message };
      }
    }

    try {
      const secState = await securityStorage.load();
      const response = await api.quickLogin(secState.quickLoginEmail);
      await finalizeSession(response);
      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Gagal login cepat.';
      return { success: false, error: message };
    }
  }, [finalizeSession]);

  const loginWithGoogle = useCallback(async (): Promise<LoginResult> => {
    const result = await signInWithGoogle();
    if (result.success) {
      await authStorage.setBiometricLocked(false);
      if (result.accessToken) {
        await authStorage.setAccessToken(result.accessToken);
        setToken(result.accessToken);
      }
      return { success: true };
    }
    return {
      success: false,
      cancelled: result.cancelled,
      error: result.error,
    };
  }, []);

  const logout = async (): Promise<void> => {
    try {
      const secState = await securityStorage.load();
      const keepBiometricSession = Boolean(secState.settings.biometricOrPinEnabled);

      await signOutGoogle();
      if (isSupabaseConfigured && supabase) {
        if (keepBiometricSession) {
          const {
            data: { session },
          } = await supabase.auth.getSession();
          if (session?.refresh_token) {
            await authStorage.setBiometricRefreshToken(session.refresh_token);
          }
          // Do not call supabase.auth.signOut({ scope: 'local' }) because GoTrue v2 still
          // calls POST /logout and revokes the server session, breaking biometric unlock.
          await authStorage.setBiometricLocked(true);
        } else {
          await authStorage.clearBiometricRefreshToken();
          await supabase.auth.signOut();
        }
      } else if (!keepBiometricSession) {
        await authStorage.clearBiometricRefreshToken();
      }
      await authStorage.clearSession();
      setToken(null);
      setSupabaseUserMeta(null);
      setRawUser(null);
      setUser(null);
    } catch (error) {
      console.error('[Auth] Gagal saat proses logout:', error);
    }
  };

  const currentUserId = user?.id ?? null;
  const updateProfile = useCallback(
    async (updates: UpdateUserProfileInput): Promise<void> => {
      const nextName = updates.name?.trim();
      const nextEmail = updates.email?.trim();
      const nextAvatarUrl = updates.avatarUrl?.trim();

      if (isSupabaseConfigured && currentUserId) {
        const updatedProfile = await supabaseService.updateProfile(currentUserId, updates);
        setUser(updatedProfile);
        const dto = userProfileToDTO(updatedProfile);
        rawUserRef.current = dto;
        setRawUser(dto);
        await authStorage.setStoredUser(dto);
        return;
      }

      setUser((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          ...(nextName ? { name: nextName } : {}),
          ...(nextEmail ? { email: nextEmail } : {}),
          ...(nextAvatarUrl ? { avatarUrl: nextAvatarUrl } : {}),
        };
      });

      const currentRaw = rawUserRef.current;
      if (currentRaw) {
        const updatedRawUser: UserProfileDTO = {
          ...currentRaw,
          ...(nextName ? { full_name: nextName } : {}),
          ...(nextEmail ? { email: nextEmail } : {}),
          ...(nextAvatarUrl ? { avatar_url: nextAvatarUrl } : {}),
        };
        rawUserRef.current = updatedRawUser;
        setRawUser(updatedRawUser);
        await authStorage.setStoredUser(updatedRawUser);
      }
    },
    [currentUserId]
  );

  const value: AuthContextValue = {
    user,
    rawUser,
    token,
    isAuthenticated: Boolean(token),
    isLoading,
    isSupabaseEnabled: isSupabaseConfigured,
    login,
    register,
    loginWithGoogle,
    loginWithQuickAccess,
    logout,
    updateProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
