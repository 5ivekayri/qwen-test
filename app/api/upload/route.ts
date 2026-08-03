import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin, AUDIO_BUCKETS, type AudioMetadata } from '@/lib/supabase';
import { analyzeAudioMetadata, extractWaveformAnalysis } from '@/lib/ai-metadata';

/**
 * Upload endpoint with AI metadata enrichment
 * Handles multi-format uploads and auto-generates producer metadata
 */
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    
    const audioFile = formData.get('audio') as File;
    const title = formData.get('title') as string;
    const artist = formData.get('artist') as string;
    const albumId = formData.get('albumId') as string | null;
    const userId = formData.get('userId') as string;

    if (!audioFile || !title || !artist || !userId) {
      return NextResponse.json(
        { error: 'Missing required fields: audio, title, artist, userId' },
        { status: 400 }
      );
    }

    // Validate file type
    const validTypes = ['audio/flac', 'audio/wav', 'audio/x-wav'];
    const fileExtension = audioFile.name.split('.').pop()?.toLowerCase();
    
    let format: 'FLAC' | 'WAV' | 'ALAC' | 'AAC' = 'FLAC';
    if (fileExtension === 'wav') format = 'WAV';
    else if (fileExtension === 'flac') format = 'FLAC';
    else if (fileExtension === 'm4a') format = 'ALAC';
    else if (fileExtension === 'aac') format = 'AAC';

    // Determine bucket based on format
    const bucket = format === 'WAV' ? AUDIO_BUCKETS.WAV : AUDIO_BUCKETS.FLAC;

    // Upload to Supabase Storage
    const arrayBuffer = await audioFile.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    
    const fileName = `${Date.now()}-${audioFile.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`;
    
    const { data: uploadData, error: uploadError } = await supabaseAdmin.storage
      .from(bucket)
      .upload(fileName, buffer, {
        contentType: audioFile.type,
        upsert: false,
      });

    if (uploadError) {
      console.error('Upload error:', uploadError);
      return NextResponse.json(
        { error: 'Failed to upload audio file' },
        { status: 500 }
      );
    }

    // Extract basic audio metadata (in production, use ffprobe or similar)
    const basicMetadata: Partial<AudioMetadata> = {
      duration: 0, // Would extract from actual audio analysis
      sampleRate: 44100, // Default, would extract from file
      bitDepth: 16, // Default, would extract from file
      codec: format,
    };

    // For demo purposes, create a mock waveform analysis
    // In production, decode the audio buffer and analyze
    const mockWaveform = {
      peakLevel: -3.5,
      rmsLevel: -18.2,
      dynamicRange: 14.7,
      silenceRatio: 0.05,
      frequencyProfile: { low: 0.3, mid: 0.5, high: 0.2 },
    };

    // AI Metadata Enrichment (server-side only, never during playback)
    const aiMetadata = await analyzeAudioMetadata(
      { ...basicMetadata, title, artist },
      mockWaveform
    );

    const fullMetadata: AudioMetadata = {
      bpm: aiMetadata.bpm || null,
      key: aiMetadata.key || null,
      dynamicRange: aiMetadata.dynamicRange || mockWaveform.dynamicRange,
      duration: basicMetadata.duration || 0,
      sampleRate: basicMetadata.sampleRate || 44100,
      bitDepth: basicMetadata.bitDepth || 16,
      channels: 2,
      codec: format,
      instrumentStems: aiMetadata.instrumentStems,
      genre: aiMetadata.genre,
      mood: aiMetadata.mood,
    };

    // Create track record in database
    const { data: track, error: trackError } = await supabaseAdmin
      .from('tracks')
      .insert({
        title,
        artist,
        album_id: albumId || null,
        format,
        sample_rate: fullMetadata.sampleRate,
        bit_depth: fullMetadata.bitDepth,
        file_path: uploadData.path,
        duration: fullMetadata.duration,
        metadata_json: fullMetadata,
        is_published: false, // Require admin approval
      })
      .select()
      .single();

    if (trackError) {
      console.error('Track creation error:', trackError);
      // Clean up uploaded file
      await supabaseAdmin.storage.from(bucket).remove([fileName]);
      
      return NextResponse.json(
        { error: 'Failed to create track record' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      track: {
        id: track.id,
        title: track.title,
        artist: track.artist,
        format: track.format,
        metadata: track.metadata_json,
        isPublished: track.is_published,
      },
      message: 'Track uploaded successfully. Awaiting admin approval.',
    });
  } catch (error) {
    console.error('Upload endpoint error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
