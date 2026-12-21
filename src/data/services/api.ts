import type { ApiResponse } from '@/data/dto/api-response.dto';
import type { IngredientDTO } from '@/data/dto/ingredient.dto';
import type { RecipeDTO } from '@/data/dto/recipe.dto';
import type { GuideDTO } from '@/data/dto/guide.dto';
import type { UserProfileDTO } from '@/data/dto/user.dto';
import type { LoginCredentials, LoginResponseDTO } from '@/types/auth';
import { ApiError } from '@/types/api-error';
import { authStorage } from '@/utils/auth-storage';
import { securityStorage } from '@/utils/security-storage';
import { getSimulatedOffline } from '@/hooks/use-network-status';

import ingredientsResponse from '@/data/server/ingredients.json';
import recipesResponse from '@/data/server/recipes.json';
import guidesResponse from '@/data/server/guides.json';
import userProfileResponse from '@/data/server/user-profile.json';

const NETWORK_DELAY_MS = 400;
const DEFAULT_TIMEOUT_MS = 10000;

export type SimulatedErrorType = 'none' | '500' | '404' | 'timeout' | 'empty';
let activeSimulation: SimulatedErrorType = 'none';

export function setSimulatedError(type: SimulatedErrorType) {
  activeSimulation = type;
  console.log(`[API] Mode simulasi diubah menjadi: ${type}`);
}

export function getSimulatedError(): SimulatedErrorType {
  return activeSimulation;
}

const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

function getUserIdForEmail(email: string): number {
  const normalized = email.trim().toLowerCase();
  if (normalized === 'sari.rahmawati@email.com') {
    return 90214;
  }
  let hash = 5381;
  for (let i = 0; i < normalized.length; i++) {
    hash = ((hash * 33) ^ normalized.charCodeAt(i)) >>> 0;
  }
  return 10000 + (hash % 890000);
}

const SAMPLE_JWT_TOKEN =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.' +
  'eyJzdWIiOiI5MDIxNCIsIm5hbWUiOiJTYXJpIFJhaG1hd2F0aSIsImVtYWlsIjoic2FyaS5yYWhtYXdhdGlAZW1haWwuY29tIiwicm9sZSI6InVzZXIiLCJpYXQiOjE3MDQwNjcyMDAsImV4cCI6MTgwNzY4OTYwMH0.' +
  '3kE5f6G9L1q2W4r5T7u8V9x0Z1a2B3c4D5e6F7g8H9i';

function shiftDates(value: unknown, offsetMs: number): unknown {
  if (Array.isArray(value)) return value.map(v => shiftDates(v, offsetMs));
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, v] of Object.entries(value)) {
      out[key] =
        key.endsWith('_at') && typeof v === 'string'
          ? new Date(Date.parse(v) + offsetMs).toISOString()
          : shiftDates(v, offsetMs);
    }
    return out;
  }
  return value;
}

async function request<T>(
  raw: { server_time: string; data?: unknown },
  endpoint: string,
  requiresAuth: boolean = true,
  timeoutMs: number = DEFAULT_TIMEOUT_MS
): Promise<ApiResponse<T>> {
  console.log(`[API] [Request] GET /${endpoint}`);

  if (getSimulatedOffline()) {
    console.warn(`[API] [Offline] Perangkat offline, request dibatalkan.`);
    throw new ApiError(
      'OFFLINE',
      'Tidak ada koneksi internet.',
      undefined,
      'Tidak ada koneksi internet. Periksa koneksi Anda dan coba lagi.'
    );
  }

  const executeRequest = async (): Promise<ApiResponse<T>> => {
    await wait(NETWORK_DELAY_MS);

    if (activeSimulation === 'timeout') {
      await wait(timeoutMs + 500);
    }

    if (activeSimulation === '500') {
      console.warn(`[API] [Error 500] Simulasi 500 Internal Server Error`);
      throw new ApiError(
        'SERVER_ERROR',
        'HTTP 500 Internal Server Error',
        500,
        'Terjadi kesalahan pada server (500 Internal Server Error). Silakan coba lagi.'
      );
    }

    if (activeSimulation === '404') {
      console.warn(`[API] [Error 404] Simulasi 404 Not Found`);
      throw new ApiError(
        'CLIENT_ERROR',
        'HTTP 404 Not Found',
        404,
        'Data yang dicari tidak ditemukan (404 Not Found).'
      );
    }

    if (activeSimulation === 'empty') {
      console.log(`[API] [Empty] Simulasi data kosong`);
      return {
        status: 'success',
        server_time: new Date().toISOString(),
        data: [] as unknown as T,
      };
    }

    if (requiresAuth) {
      const token = await authStorage.getAccessToken();

      if (token) {
        console.log(`[API] [Headers] Authorization: Bearer ${token.substring(0, 20)}...`);
        console.log(`[API] [200 OK] Data berhasil dimuat untuk /${endpoint}`);
      } else {
        console.warn(`[API] [401 Unauthorized] Request ditolak karena token tidak ada`);
        throw new ApiError(
          'CLIENT_ERROR',
          'HTTP 401 Unauthorized',
          401,
          'Sesi Anda telah berakhir atau belum login (401 Unauthorized).'
        );
      }
    }

    const offset = Date.now() - Date.parse(raw.server_time);
    const shifted = shiftDates(raw, offset) as ApiResponse<T>;
    return { ...shifted, server_time: new Date().toISOString() };
  };

  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
      console.warn(`[API] [Timeout] Request /${endpoint} melebihi batas waktu ${timeoutMs}ms`);
      reject(
        new ApiError(
          'TIMEOUT',
          'Request timed out',
          408,
          'Waktu habis (timeout). Server terlalu lama merespons. Silakan coba lagi.'
        )
      );
    }, timeoutMs);
  });

  try {
    const result = await Promise.race([executeRequest(), timeoutPromise]);
    return result;
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

export const api = {
  login: async (credentials: LoginCredentials): Promise<LoginResponseDTO> => {
    if (getSimulatedOffline()) {
      throw new ApiError(
        'OFFLINE',
        'Tidak ada koneksi internet.',
        undefined,
        'Tidak ada koneksi internet. Periksa koneksi Anda dan coba lagi.'
      );
    }

    await wait(NETWORK_DELAY_MS);

    const email = credentials.email.trim().toLowerCase();
    const password = credentials.password;

    console.log('[API] [2] POST /login -> Validasi kredensial pengguna');

    if (!email || !password) {
      throw new ApiError('CLIENT_ERROR', 'Input tidak lengkap', 400, 'Email dan kata sandi wajib diisi.');
    }

    if (password.length < 6) {
      throw new ApiError('CLIENT_ERROR', 'Password terlalu pendek', 400, 'Kata sandi minimal 6 karakter.');
    }

    if (email === 'sari.rahmawati@email.com') {
      const storedState = await securityStorage.load();
      if (password !== storedState.mockPassword) {
        throw new ApiError(
          'CLIENT_ERROR',
          'Kredensial salah',
          401,
          `Kata sandi salah. Gunakan: ${storedState.mockPassword}`
        );
      }
    }

    const userId = getUserIdForEmail(email);
    const userData: UserProfileDTO = {
      ...userProfileResponse.data,
      id: userId,
      member_code: `FG-${userId}`,
      email: email,
      full_name: email === 'sari.rahmawati@email.com' ? userProfileResponse.data.full_name : email.split('@')[0],
    };

    console.log('[API] [3] 200 OK -> access_token (JWT) diterbitkan');

    return {
      access_token: SAMPLE_JWT_TOKEN,
      token_type: 'Bearer',
      expires_in: 86400,
      user: userData,
    };
  },

  getIngredients: () => request<IngredientDTO[]>(ingredientsResponse, 'ingredients', true),
  getRecipes:     () => request<RecipeDTO[]>(recipesResponse, 'recipes', true),
  getGuides:      () => request<GuideDTO[]>(guidesResponse, 'guides', true),
  getUserProfile: () => request<UserProfileDTO>(userProfileResponse, 'user/profile', true),

  changePassword: async (payload: {
    currentPassword: string;
    newPassword: string;
  }): Promise<{ status: 'success'; message: string }> => {
    if (getSimulatedOffline()) {
      throw new ApiError(
        'OFFLINE',
        'Tidak ada koneksi internet.',
        undefined,
        'Tidak ada koneksi internet. Periksa koneksi Anda dan coba lagi.'
      );
    }

    await wait(600);

    const storedState = await securityStorage.load();
    if (payload.currentPassword !== storedState.mockPassword) {
      throw new ApiError(
        'CLIENT_ERROR',
        'Password lama tidak sesuai',
        401,
        'Password lama yang Anda masukkan salah.'
      );
    }

    await securityStorage.save({
      ...storedState,
      mockPassword: payload.newPassword,
    });

    return {
      status: 'success',
      message: 'Password berhasil diperbarui.',
    };
  },

  deleteAccount: async (): Promise<{ status: 'success' }> => {
    if (getSimulatedOffline()) {
      throw new ApiError(
        'OFFLINE',
        'Tidak ada koneksi internet.',
        undefined,
        'Tidak ada koneksi internet. Tidak dapat menghapus akun saat offline.'
      );
    }

    await wait(700);
    await securityStorage.clear();
    return { status: 'success' };
  },

  quickLogin: async (emailInput: string): Promise<LoginResponseDTO> => {
    if (getSimulatedOffline()) {
      throw new ApiError(
        'OFFLINE',
        'Tidak ada koneksi internet.',
        undefined,
        'Tidak ada koneksi internet. Periksa koneksi Anda dan coba lagi.'
      );
    }

    await wait(350);
    const email = emailInput.trim().toLowerCase() || 'sari.rahmawati@email.com';
    const userId = getUserIdForEmail(email);
    const userData: UserProfileDTO = {
      ...userProfileResponse.data,
      id: userId,
      member_code: `FG-${userId}`,
      email,
      full_name:
        email === 'sari.rahmawati@email.com'
          ? userProfileResponse.data.full_name
          : email.split('@')[0],
    };

    return {
      access_token: SAMPLE_JWT_TOKEN,
      token_type: 'Bearer',
      expires_in: 86400,
      user: userData,
    };
  },

  setSimulatedError,
  getSimulatedError,
};
