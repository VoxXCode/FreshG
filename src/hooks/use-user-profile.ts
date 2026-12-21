import { api } from '@/data/services/api';
import { toUserProfile } from '@/data/mappers/user.mapper';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { supabaseService } from '@/data/services/supabase-service';
import { useAsyncData } from './use-async-data';

async function fetchUserProfile() {
  if (isSupabaseConfigured && supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const metaName =
        typeof user.user_metadata?.full_name === 'string'
          ? user.user_metadata.full_name
          : null;
      return supabaseService.getOrCreateProfile(user.id, user.email, metaName);
    }
  }

  const response = await api.getUserProfile();
  return toUserProfile(response.data);
}

export function useUserProfile() {
  return useAsyncData(fetchUserProfile);
}
