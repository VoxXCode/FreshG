import type { UserProfileDTO } from '@/data/dto/user.dto';
import type { UpdateUserProfileInput, UserProfile } from '@/types/user';

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface LoginResponseDTO {
  access_token: string;
  token_type: 'Bearer';
  expires_in: number;
  user: UserProfileDTO;
}

export interface SignUpCredentials {
  name?: string;
  email: string;
  password: string;
}

export interface LoginResult {
  success: boolean;
  error?: string;
  cancelled?: boolean;
  needsEmailConfirmation?: boolean;
  message?: string;
}

export interface AuthContextValue {
  user: UserProfile | null;
  rawUser: UserProfileDTO | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isSupabaseEnabled: boolean;
  login: (credentials: LoginCredentials) => Promise<LoginResult>;
  register: (credentials: SignUpCredentials) => Promise<LoginResult>;
  loginWithGoogle: () => Promise<LoginResult>;
  loginWithQuickAccess: () => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  updateProfile: (updates: UpdateUserProfileInput) => Promise<void>;
}

