import { createClient } from '@supabase/supabase-js';

export async function getUser() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  const { data: { user } } = await supabase.auth.getUser();
  return user;
}

export async function getSubscription(userId: string) {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const { data: subscription } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('user_id', userId)
    .single();

  return subscription;
}

export async function getTracks(filters?: {
  format?: string;
  sampleRate?: number;
  bitDepth?: number;
  search?: string;
}) {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  let query = supabase
    .from('tracks')
    .select('*, albums(title, cover_art_url)')
    .eq('is_published', true);

  if (filters?.format) {
    query = query.eq('format', filters.format);
  }

  if (filters?.sampleRate) {
    query = query.eq('sample_rate', filters.sampleRate);
  }

  if (filters?.bitDepth) {
    query = query.eq('bit_depth', filters.bitDepth);
  }

  if (filters?.search) {
    query = query.or(`title.ilike.%${filters.search}%,artist.ilike.%${filters.search}%`);
  }

  const { data: tracks } = await query.order('created_at', { ascending: false });
  return tracks || [];
}

export async function getDownloadHistory(userId: string) {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const { data: downloads } = await supabase
    .from('download_history')
    .select('*, tracks(title, artist, format)')
    .eq('user_id', userId)
    .order('timestamp', { ascending: false })
    .limit(50);

  return downloads || [];
}

export async function generateApiKey(userId: string, name: string): Promise<string | null> {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  // Generate API key (in production, use a more secure method)
  const apiKey = `sk_${Date.now()}_${Math.random().toString(36).substring(2)}`;
  
  // Hash the key before storing (using simple hash for demo - use bcrypt in production)
  const keyHash = Buffer.from(apiKey).toString('base64');

  const { error } = await supabase
    .from('api_keys')
    .insert({
      user_id: userId,
      key_hash: keyHash,
      name,
    });

  if (error) {
    console.error('Failed to create API key:', error);
    return null;
  }

  return apiKey;
}

export async function getApiKeys(userId: string) {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const { data: keys } = await supabase
    .from('api_keys')
    .select('id, name, created_at, last_used_at, is_active')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  return keys || [];
}

export async function revokeApiKey(userId: string, keyId: string) {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const { error } = await supabase
    .from('api_keys')
    .update({ is_active: false })
    .eq('id', keyId)
    .eq('user_id', userId);

  return !error;
}
