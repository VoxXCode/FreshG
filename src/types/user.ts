export const DEFAULT_AVATAR_URL =
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&q=80';

export interface ImpactStats {
  savedAmount: number;
  rescuedItems: number;
  successPercent: number;
  co2PreventedKg: number;
  topPercentile: number;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  avatarUrl: string;
  memberId: string;
  membershipLabel: string;
  impact: ImpactStats;
}

export interface UpdateUserProfileInput {
  name?: string;
  email?: string;
  avatarUrl?: string;
}
