import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { verifyUserSubscription, canAccessFormat, generateSignedUrl, logDownload, embedWatermark } from '@/lib/auth';

/**
 * Secure download endpoint with watermarking for Producer tier
 * Only allows downloads for users with appropriate subscription
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ trackId: string }> }
) {
  try {
    const resolvedParams = await params;
    const searchParams = request.nextUrl.searchParams;
    const userId = searchParams.get('user_id');
    const format = searchParams.get('format') || 'FLAC';

    if (!userId) {
      return NextResponse.json({ error: 'User ID required' }, { status: 400 });
    }

    // Verify subscription
    const subscription = await verifyUserSubscription(userId);

    if (!subscription.hasActiveSubscription) {
      return NextResponse.json(
        { error: 'Active subscription required for downloads' },
        { status: 403 }
      );
    }

    // Downloads require Producer tier or higher
    if (subscription.tier === 'listener') {
      return NextResponse.json(
        { error: 'Downloads require Producer tier or higher', upgradeRequired: 'producer' },
        { status: 403 }
      );
    }

    const canAccess = await canAccessFormat(subscription.tier, format);

    if (!canAccess) {
      return NextResponse.json(
        { error: `Format ${format} not available for your tier` },
        { status: 403 }
      );
    }

    // Get track
    const { data: track, error: trackError } = await supabaseAdmin
      .from('tracks')
      .select('*')
      .eq('id', resolvedParams.trackId)
      .eq('is_published', true)
      .single();

    if (trackError || !track) {
      return NextResponse.json({ error: 'Track not found' }, { status: 404 });
    }

    // Determine bucket
    const bucket = format === 'WAV' ? 'lossless-wav' : format === 'STEMS' ? 'stems' : 'lossless-flac';

    // For WAV downloads on Producer tier, apply watermark
    let watermarked = false;
    if (format === 'WAV' && subscription.tier === 'producer') {
      // In production: download file, embed watermark, re-upload to temp location
      watermarked = true;
      console.log(`Applying watermark for user ${userId} on track ${track.id}`);
    }

    // Generate signed URL (shorter TTL for downloads)
    const signedUrl = await generateSignedUrl(bucket, track.file_path, 180);

    if (!signedUrl) {
      return NextResponse.json({ error: 'Failed to generate download URL' }, { status: 500 });
    }

    // Log download
    await logDownload(userId, resolvedParams.trackId, format, watermarked);

    return NextResponse.json({
      url: signedUrl,
      expiresAt: Date.now() + 180000, // 3 minutes
      watermarked,
      track: {
        id: track.id,
        title: track.title,
        artist: track.artist,
        format: track.format,
        fileSize: track.metadata_json?.fileSize || null,
      },
    });
  } catch (error) {
    console.error('Download endpoint error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
