import { supabaseAdmin } from './supabase';

export async function generateSignedUrl(
  bucket: string,
  filePath: string,
  expiresInSeconds: number = 300 // 5 minutes default
): Promise<string | null> {
  try {
    const { data, error } = await supabaseAdmin.storage
      .from(bucket)
      .createSignedUrl(filePath, expiresInSeconds);

    if (error) {
      console.error('Error generating signed URL:', error);
      return null;
    }

    return data.signedUrl;
  } catch (error) {
    console.error('Exception generating signed URL:', error);
    return null;
  }
}

export async function verifyUserSubscription(userId: string): Promise<{
  hasActiveSubscription: boolean;
  tier: 'free' | 'listener' | 'producer' | 'studio';
  expiresAt: string | null;
}> {
  try {
    const { data: subscription, error } = await supabaseAdmin
      .from('subscriptions')
      .select('tier, expires_at')
      .eq('user_id', userId)
      .single();

    if (error || !subscription) {
      return {
        hasActiveSubscription: false,
        tier: 'free',
        expiresAt: null,
      };
    }

    const isExpired = subscription.expires_at && new Date(subscription.expires_at) < new Date();

    if (isExpired) {
      return {
        hasActiveSubscription: false,
        tier: 'free',
        expiresAt: subscription.expires_at,
      };
    }

    return {
      hasActiveSubscription: true,
      tier: subscription.tier as 'listener' | 'producer' | 'studio',
      expiresAt: subscription.expires_at,
    };
  } catch (error) {
    console.error('Error verifying subscription:', error);
    return {
      hasActiveSubscription: false,
      tier: 'free',
      expiresAt: null,
    };
  }
}

export async function canAccessFormat(tier: string, format: string): Promise<boolean> {
  const accessMatrix: Record<string, string[]> = {
    free: [],
    listener: ['FLAC'],
    producer: ['FLAC', 'WAV', 'STEMS'],
    studio: ['FLAC', 'WAV', 'STEMS', 'API'],
  };

  return accessMatrix[tier]?.includes(format) || false;
}

export async function logStream(userId: string, trackId: string, format: string): Promise<void> {
  try {
    await supabaseAdmin.from('stream_logs').insert({
      user_id: userId,
      track_id: trackId,
      format_served: format,
    });
  } catch (error) {
    console.error('Error logging stream:', error);
  }
}

export async function logDownload(
  userId: string,
  trackId: string,
  format: string,
  watermarked: boolean = false
): Promise<void> {
  try {
    await supabaseAdmin.from('download_history').insert({
      user_id: userId,
      track_id: trackId,
      format_downloaded: format,
      watermarked,
    });
  } catch (error) {
    console.error('Error logging download:', error);
  }
}

/**
 * Embed watermark in WAV file metadata (Producer tier downloads)
 * This is a simplified implementation - in production use proper audio watermarking
 */
export async function embedWatermark(
  audioBuffer: Buffer,
  userId: string
): Promise<Buffer> {
  // For WAV files, we can embed user ID in the INFO chunk
  // This is a placeholder - implement proper watermarking based on your requirements
  console.log(`Embedding watermark for user ${userId}`);
  
  // In production:
  // 1. Parse WAV header
  // 2. Add/modify INFO chunk with encoded user ID
  // 3. Return modified buffer
  
  return audioBuffer;
}
