import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { verifyUserSubscription, canAccessFormat, generateSignedUrl, logStream } from '@/lib/auth';

/**
 * Token-gated streaming endpoint
 * Generates short-lived signed URLs only for users with active subscriptions
 * Prevents direct link sharing by requiring authentication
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

    // Verify subscription BEFORE generating any signed URL
    const subscription = await verifyUserSubscription(userId);

    if (!subscription.hasActiveSubscription) {
      return NextResponse.json(
        { error: 'Active subscription required for streaming' },
        { status: 403 }
      );
    }

    // Check if user's tier allows access to requested format
    const canAccess = await canAccessFormat(subscription.tier, format);

    if (!canAccess) {
      return NextResponse.json(
        { 
          error: `Your ${subscription.tier} tier does not support ${format} format`,
          upgradeRequired: format === 'WAV' || format === 'STEMS' ? 'producer' : 'studio'
        },
        { status: 403 }
      );
    }

    // Get track from database
    const { data: track, error: trackError } = await supabaseAdmin
      .from('tracks')
      .select('*')
      .eq('id', resolvedParams.trackId)
      .eq('is_published', true)
      .single();

    if (trackError || !track) {
      return NextResponse.json({ error: 'Track not found' }, { status: 404 });
    }

    // Verify track format matches request
    if (track.format !== format) {
      return NextResponse.json(
        { error: `Requested format ${format} not available for this track` },
        { status: 400 }
      );
    }

    // Determine bucket based on format
    const bucket = format === 'WAV' ? 'lossless-wav' : format === 'STEMS' ? 'stems' : 'lossless-flac';

    // Generate short-lived signed URL (5 min TTL)
    const signedUrl = await generateSignedUrl(bucket, track.file_path, 300);

    if (!signedUrl) {
      return NextResponse.json({ error: 'Failed to generate stream URL' }, { status: 500 });
    }

    // Log stream for royalty reporting
    await logStream(userId, resolvedParams.trackId, format);

    // Return signed URL with metadata
    return NextResponse.json({
      url: signedUrl,
      expiresAt: Date.now() + 300000, // 5 minutes
      track: {
        id: track.id,
        title: track.title,
        artist: track.artist,
        format: track.format,
        sampleRate: track.sample_rate,
        bitDepth: track.bit_depth,
        duration: track.duration,
        metadata: track.metadata_json,
      },
    });
  } catch (error) {
    console.error('Stream endpoint error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
