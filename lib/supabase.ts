import { createClient } from '@supabase/supabase-js';

export type SubscriptionTier = 'listener' | 'producer' | 'studio';

export interface AudioMetadata {
  bpm: number | null;
  key: string | null;
  dynamicRange: number | null;
  duration: number;
  sampleRate: number;
  bitDepth: number;
  channels: number;
  codec: 'FLAC' | 'WAV' | 'ALAC' | 'AAC';
  instrumentStems?: string[];
  genre?: string[];
  mood?: string[];
}

export interface Track {
  id: string;
  title: string;
  artist: string;
  album_id?: string;
  format: string;
  sample_rate: number;
  bit_depth: number;
  file_path: string;
  metadata_json: AudioMetadata;
  created_at: string;
  updated_at: string;
}

export interface Album {
  id: string;
  title: string;
  artist?: string;
  cover_art_url?: string;
  release_date: string;
  created_at: string;
}

export interface Subscription {
  user_id: string;
  stripe_sub_id?: string;
  tier: SubscriptionTier;
  expires_at: string | null;
  created_at: string;
}

export interface StreamLog {
  id: string;
  user_id: string;
  track_id: string;
  timestamp: string;
  format_served: string;
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

// Client-side client (with RLS)
export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Server-side client (bypasses RLS - use with caution)
export const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

export const AUDIO_BUCKETS = {
  FLAC: 'lossless-flac',
  WAV: 'lossless-wav',
  STEMS: 'stems',
};

export const SUBSCRIPTION_TIERS: Record<SubscriptionTier, { formats: string[]; maxQuality: number }> = {
  listener: { formats: ['FLAC'], maxQuality: 24 },
  producer: { formats: ['FLAC', 'WAV', 'STEMS'], maxQuality: 32 },
  studio: { formats: ['FLAC', 'WAV', 'STEMS', 'API'], maxQuality: 32 },
};
