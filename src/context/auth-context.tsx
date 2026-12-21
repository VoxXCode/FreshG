import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { authStorage } from '@/utils/auth-storage';
import { securityStorage } from '@/utils/security-storage';
import { api } from '@/data/services/api';
import { toUserProfile } from '@/data/mappers/user.mapper';
import type { AuthContextValue, LoginCredentials, LoginResponseDTO, LoginResult } from '@/types/auth';
import type { UpdateUserProfileInput, UserProfile } from '@/types/user';
import type { UserProfileDTO } from '@/data/dto/user.dto';

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [rawUser, setRawUser] = useState<UserProfileDTO | null>(null);
  const rawUserRef = useRef<UserProfileDTO | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    rawUserRef.current = rawUser;
  }, [rawUser]);

  useEffect(() => {
    let isMounted = true;

    const restoreSession = async () => {
      try {
        console.log('[Auth] [1] Memeriksa sesi tersimpan di SecureStore...');
        const storedToken = await authStorage.getAccessToken();
        const storedUser = await authStorage.getStoredUser<UserProfileDTO>();

        if (!isMounted) return;

        if (storedToken && storedUser) {
          setToken(storedToken);
          setRawUser(storedUser);
          setUser(toUserProfile(storedUser));
          console.log('[Auth] [1] Sesi aktif ditemukan di SecureStore. Token:', storedToken.substring(0, 20) + '...');
        } else {
          console.log('[Auth] [1] Belum ada sesi login tersimpan di SecureStore.');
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

  const finalizeSession = useCallback(async (response: LoginResponseDTO) => {
    const accessToken = response.access_token;
    const userDTO = response.user;

    await authStorage.setAccessToken(accessToken);
    await authStorage.setStoredUser(userDTO);

    const secState = await securityStorage.load();
    await securityStorage.save({
      ...secState,
      quickLoginEmail: userDTO.email,
    });

    setToken(accessToken);
    setRawUser(userDTO);
    setUser(toUserProfile(userDTO));
  }, []);

  const login = async (credentials: LoginCredentials): Promise<LoginResult> => {
    try {
      console.log('[Auth] [2] Mengirim kredensial ke API Login...');
      const response = await api.login(credentials);

      console.log('[Auth] [3] Token diterima dari API. Menyimpan ke SecureStore...');
      await finalizeSession(response);
      console.log('[Auth] [4] Token berhasil disimpan di SecureStore.');

      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Terjadi kesalahan saat login.';
      console.warn('[Auth] Login gagal:', message);
      return { success: false, error: message };
    }
  };

  const loginWithQuickAccess = useCallback(async (): Promise<{ success: boolean; error?: string }> => {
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

  const logout = async (): Promise<void> => {
    try {
      console.log('[Auth] [8] Logout dipicu -> Menghapus access_token dari SecureStore...');
      await authStorage.clearSession();
      setToken(null);
      setRawUser(null);
      setUser(null);
      console.log('[Auth] [8] Token dihapus dari SecureStore. Sesi pengguna berakhir.');
    } catch (error) {
      console.error('[Auth] Gagal saat proses logout:', error);
    }
  };

  const updateProfile = useCallback(
    async (updates: UpdateUserProfileInput): Promise<void> => {
      const nextName = updates.name?.trim();
      const nextEmail = updates.email?.trim();
      const nextAvatarUrl = updates.avatarUrl?.trim();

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
    []
  );

  const value: AuthContextValue = {
    user,
    rawUser,
    token,
    isAuthenticated: Boolean(token),
    isLoading,
    login,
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
