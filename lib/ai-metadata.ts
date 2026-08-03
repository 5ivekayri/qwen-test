import OpenAI from 'openai';
import type { AudioMetadata } from './supabase';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export interface WaveformAnalysis {
  peakLevel: number;
  rmsLevel: number;
  dynamicRange: number;
  silenceRatio: number;
  frequencyProfile: {
    low: number;
    mid: number;
    high: number;
  };
}

/**
 * Analyzes audio waveform data and generates producer-focused metadata
 * This runs server-side during upload, NEVER during playback
 */
export async function analyzeAudioMetadata(
  existingTags: Partial<AudioMetadata>,
  waveformData?: WaveformAnalysis
): Promise<Partial<AudioMetadata>> {
  const prompt = buildMetadataPrompt(existingTags, waveformData);

  try {
    const completion = await openai.chat.completions.create({
      model: 'gpt-4-turbo-preview',
      messages: [
        {
          role: 'system',
          content: `You are an expert music producer and audio engineer. 
Analyze the provided audio characteristics and generate accurate metadata.
Be conservative with estimates - accuracy over speculation.
Return ONLY valid JSON matching the AudioMetadata schema.`,
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.3,
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) {
      throw new Error('No response from AI metadata analysis');
    }

    const metadata: Partial<AudioMetadata> = JSON.parse(content);
    
    // Validate and sanitize
    return {
      bpm: metadata.bpm ? Math.round(metadata.bpm) : null,
      key: validateMusicalKey(metadata.key),
      dynamicRange: waveformData?.dynamicRange || metadata.dynamicRange || null,
      genre: metadata.genre,
      mood: metadata.mood,
      instrumentStems: metadata.instrumentStems,
    };
  } catch (error) {
    console.error('AI metadata analysis failed:', error);
    // Return basic metadata from waveform analysis as fallback
    return {
      dynamicRange: waveformData?.dynamicRange || null,
      bpm: null,
      key: null,
    };
  }
}

function buildMetadataPrompt(
  tags: Partial<AudioMetadata>,
  waveform?: WaveformAnalysis
): string {
  let prompt = 'Audio file analysis:\n\n';
  
  if (tags.duration) {
    prompt += `- Duration: ${tags.duration.toFixed(2)} seconds\n`;
  }
  if (tags.sampleRate) {
    prompt += `- Sample Rate: ${tags.sampleRate} Hz\n`;
  }
  if (tags.bitDepth) {
    prompt += `- Bit Depth: ${tags.bitDepth}-bit\n`;
  }
  if (tags.codec) {
    prompt += `- Codec: ${tags.codec}\n`;
  }

  if (waveform) {
    prompt += `\nWaveform Analysis:\n`;
    prompt += `- Peak Level: ${waveform.peakLevel.toFixed(2)} dBFS\n`;
    prompt += `- RMS Level: ${waveform.rmsLevel.toFixed(2)} dBFS\n`;
    prompt += `- Dynamic Range: ${waveform.dynamicRange.toFixed(2)} dB\n`;
    prompt += `- Frequency Profile: Low=${waveform.frequencyProfile.low.toFixed(2)}, Mid=${waveform.frequencyProfile.mid.toFixed(2)}, High=${waveform.frequencyProfile.high.toFixed(2)}\n`;
  }

  if (tags.title || tags.artist) {
    prompt += `\nExisting Tags:\n`;
    if (tags.title) prompt += `- Title: ${tags.title}\n`;
    if (tags.artist) prompt += `- Artist: ${tags.artist}\n`;
  }

  prompt += `\nGenerate estimated metadata for: BPM, musical key, genre, mood, and likely instrument stems.`;
  
  return prompt;
}

function validateMusicalKey(key: string | null | undefined): string | null {
  if (!key) return null;
  
  const validKeys = [
    'C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'A#', 'Bb', 'B',
    'Cm', 'C#m', 'Dbm', 'Dm', 'D#m', 'Ebm', 'Em', 'Fm', 'F#m', 'Gbm', 'Gm', 'G#m', 'Abm', 'Am', 'A#m', 'Bbm', 'Bm',
  ];
  
  const normalizedKey = key.trim();
  return validKeys.includes(normalizedKey) ? normalizedKey : null;
}

/**
 * Extract waveform analysis from raw audio buffer
 * This is a simplified implementation - in production, use ffprobe or similar
 */
export function extractWaveformAnalysis(
  audioBuffer: Float32Array,
  sampleRate: number
): WaveformAnalysis {
  const samples = audioBuffer.length;
  let peak = 0;
  let sumSquares = 0;
  
  // Frequency bins (simplified)
  const lowSum = 0;
  const midSum = 0;
  const highSum = 0;
  
  for (let i = 0; i < samples; i++) {
    const sample = Math.abs(audioBuffer[i]);
    if (sample > peak) peak = sample;
    sumSquares += audioBuffer[i] * audioBuffer[i];
  }
  
  const rms = Math.sqrt(sumSquares / samples);
  const peakDB = 20 * Math.log10(peak || 0.00001);
  const rmsDB = 20 * Math.log10(rms || 0.00001);
  
  return {
    peakLevel: peakDB,
    rmsLevel: rmsDB,
    dynamicRange: peakDB - rmsDB,
    silenceRatio: countSilence(audioBuffer),
    frequencyProfile: {
      low: lowSum / samples,
      mid: midSum / samples,
      high: highSum / samples,
    },
  };
}

function countSilence(samples: Float32Array, threshold = 0.01): number {
  let silentSamples = 0;
  for (let i = 0; i < samples.length; i++) {
    if (Math.abs(samples[i]) < threshold) {
      silentSamples++;
    }
  }
  return silentSamples / samples.length;
}
