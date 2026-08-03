'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { BitPerfectPlayer, type PlaybackState } from '@/lib/audio-player';

interface AudioPlayerProps {
  trackUrl: string;
  format?: 'flac' | 'wav' | 'alac' | 'aac';
  sampleRate?: number;
  bitDepth?: number;
  onTrackEnd?: () => void;
}

export function AudioPlayer({ 
  trackUrl, 
  format = 'flac',
  sampleRate = 44100,
  bitDepth = 16,
  onTrackEnd 
}: AudioPlayerProps) {
  const playerRef = useRef<BitPerfectPlayer | null>(null);
  const animationFrameRef = useRef<number>();
  
  const [playbackState, setPlaybackState] = useState<PlaybackState>({
    isPlaying: false,
    currentTime: 0,
    duration: 0,
    volume: 1,
    bitrate: 0,
    sampleRate,
    bitDepth,
    format: format.toUpperCase(),
    isBuffering: true,
  });

  const [waveformData, setWaveformData] = useState<Uint8Array>(new Uint8Array(0));

  const handleStateChange = useCallback((state: PlaybackState) => {
    setPlaybackState(state);
    
    if (!state.isPlaying && state.currentTime >= state.duration && state.duration > 0) {
      onTrackEnd?.();
    }
  }, [onTrackEnd]);

  useEffect(() => {
    // Initialize player
    playerRef.current = new BitPerfectPlayer(
      {
        src: trackUrl,
        format,
        sampleRate,
        bitDepth,
        preload: true,
      },
      handleStateChange
    );

    playerRef.current.load();

    return () => {
      playerRef.current?.dispose();
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [trackUrl, format, sampleRate, bitDepth, handleStateChange]);

  // Update waveform visualization
  useEffect(() => {
    const updateWaveform = () => {
      if (playerRef.current && playbackState.isPlaying) {
        const data = playerRef.current.getWaveformData();
        setWaveformData(data);
      }
      animationFrameRef.current = requestAnimationFrame(updateWaveform);
    };

    animationFrameRef.current = requestAnimationFrame(updateWaveform);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [playbackState.isPlaying]);

  const togglePlay = () => {
    if (playbackState.isPlaying) {
      playerRef.current?.pause();
    } else {
      playerRef.current?.play();
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value);
    playerRef.current?.seek(time);
    setPlaybackState(prev => ({ ...prev, currentTime: time }));
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const volume = parseFloat(e.target.value);
    playerRef.current?.setVolume(volume);
    setPlaybackState(prev => ({ ...prev, volume }));
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="bg-audiophile-950 text-white rounded-lg p-6 shadow-xl">
      {/* Format Badge */}
      <div className="flex items-center justify-between mb-4">
        <span className={`px-3 py-1 rounded-full text-xs font-bold ${
          format === 'flac' || format === 'wav' 
            ? 'bg-green-600 text-white' 
            : 'bg-yellow-600 text-white'
        }`}>
          {playbackState.format} • {playbackState.sampleRate / 1000}kHz / {playbackState.bitDepth}-bit
        </span>
        <span className="text-sm text-gray-400">
          {playbackState.bitrate} kbps
        </span>
      </div>

      {/* Waveform Visualization */}
      <div className="h-24 bg-waveform-background rounded-lg mb-4 overflow-hidden">
        <WaveformDisplay data={waveformData} isPlaying={playbackState.isPlaying} />
      </div>

      {/* Progress Bar */}
      <div className="mb-4">
        <input
          type="range"
          min="0"
          max={playbackState.duration || 100}
          value={playbackState.currentTime}
          onChange={handleSeek}
          className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-green-500"
        />
        <div className="flex justify-between text-xs text-gray-400 mt-1">
          <span>{formatTime(playbackState.currentTime)}</span>
          <span>{formatTime(playbackState.duration)}</span>
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center justify-center gap-4">
        <button
          onClick={togglePlay}
          disabled={playbackState.isBuffering}
          className="w-14 h-14 bg-green-600 hover:bg-green-500 disabled:bg-gray-600 rounded-full flex items-center justify-center transition-colors"
        >
          {playbackState.isPlaying ? (
            <PauseIcon />
          ) : (
            <PlayIcon />
          )}
        </button>
        
        <input
          type="range"
          min="0"
          max="1"
          step="0.01"
          value={playbackState.volume}
          onChange={handleVolumeChange}
          className="w-24 h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-gray-400"
        />
      </div>

      {/* Status */}
      {playbackState.isBuffering && (
        <div className="text-center text-sm text-gray-400 mt-4">
          Loading lossless audio...
        </div>
      )}
      
      {playbackState.error && (
        <div className="text-center text-sm text-red-400 mt-4">
          {playbackState.error}
        </div>
      )}
    </div>
  );
}

interface WaveformDisplayProps {
  data: Uint8Array;
  isPlaying: boolean;
}

function WaveformDisplay({ data, isPlaying }: WaveformDisplayProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(0, 0, width, height);

    if (data.length === 0) return;

    // Draw waveform
    const barWidth = width / data.length;
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, '#22c55e');
    gradient.addColorStop(1, '#16a34a');

    ctx.fillStyle = gradient;

    for (let i = 0; i < data.length; i++) {
      const barHeight = (data[i] / 255) * height;
      const x = i * barWidth;
      const y = (height - barHeight) / 2;
      
      ctx.fillRect(x, y, barWidth - 1, barHeight);
    }

    // Playhead indicator
    if (isPlaying) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      const playheadX = (Date.now() / 1000) % width;
      ctx.beginPath();
      ctx.moveTo(playheadX, 0);
      ctx.lineTo(playheadX, height);
      ctx.stroke();
    }
  }, [data, isPlaying]);

  return (
    <canvas
      ref={canvasRef}
      width={800}
      height={96}
      className="w-full h-full"
    />
  );
}

function PlayIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
      <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
    </svg>
  );
}
