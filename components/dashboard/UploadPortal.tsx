'use client';

import React, { useState } from 'react';

interface UploadPortalProps {
  userId: string;
}

export function UploadPortal({ userId }: UploadPortalProps) {
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<{
    title: string;
    artist: string;
    format: string;
    metadata?: any;
  } | null>(null);
  const [files, setFiles] = useState<File[]>([]);

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const droppedFiles = Array.from(e.dataTransfer.files).filter(
      file => file.type.startsWith('audio/')
    );
    setFiles(prev => [...prev, ...droppedFiles]);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const selectedFiles = Array.from(e.target.files);
      setFiles(prev => [...prev, ...selectedFiles]);
    }
  };

  const analyzeFile = async (file: File) => {
    // In production, this would call an API to analyze the file
    // For now, we'll create mock preview data
    const format = file.name.endsWith('.wav') ? 'WAV' : 
                   file.name.endsWith('.flac') ? 'FLAC' : 'ALAC';
    
    setPreview({
      title: file.name.replace(/\.[^/.]+$/, ''),
      artist: 'Unknown Artist',
      format,
      metadata: {
        sampleRate: 44100,
        bitDepth: format === 'WAV' ? 24 : 16,
        duration: 0,
        bpm: null,
        key: null,
      },
    });
  };

  const handleSubmit = async () => {
    if (!preview || files.length === 0) return;

    setUploading(true);

    try {
      const formData = new FormData();
      formData.append('audio', files[0]);
      formData.append('title', preview.title);
      formData.append('artist', preview.artist);
      formData.append('userId', userId);

      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      const result = await response.json();

      if (response.ok) {
        alert('Upload successful! Awaiting admin approval.');
        setFiles([]);
        setPreview(null);
      } else {
        alert(`Upload failed: ${result.error}`);
      }
    } catch (error) {
      console.error('Upload error:', error);
      alert('Upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-6">
      <h1 className="text-3xl font-bold mb-8">Upload Portal</h1>

      {/* Drop Zone */}
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleFileDrop}
        className="border-2 border-dashed border-gray-300 rounded-lg p-12 text-center hover:border-green-500 transition-colors cursor-pointer"
      >
        <input
          type="file"
          accept="audio/*"
          onChange={handleFileSelect}
          className="hidden"
          id="file-input"
        />
        <label htmlFor="file-input" className="cursor-pointer">
          <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
          </svg>
          <p className="mt-2 text-sm text-gray-600">
            Drag and drop audio files here, or click to select
          </p>
          <p className="mt-1 text-xs text-gray-500">
            FLAC, WAV up to 500MB
          </p>
        </label>
      </div>

      {/* File List */}
      {files.length > 0 && (
        <div className="mt-6 space-y-4">
          <h2 className="text-xl font-semibold">Selected Files</h2>
          {files.map((file, index) => (
            <div
              key={index}
              className="flex items-center justify-between bg-gray-50 p-4 rounded-lg"
            >
              <div>
                <p className="font-medium">{file.name}</p>
                <p className="text-sm text-gray-500">
                  {(file.size / 1024 / 1024).toFixed(2)} MB
                </p>
              </div>
              <button
                onClick={() => {
                  setFiles(files.filter((_, i) => i !== index));
                  setPreview(null);
                }}
                className="text-red-500 hover:text-red-700"
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      )}

      {/* AI Metadata Preview */}
      {preview && (
        <div className="mt-6 bg-white border rounded-lg p-6">
          <h2 className="text-xl font-semibold mb-4">AI Metadata Preview</h2>
          
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">Title</label>
              <input
                type="text"
                value={preview.title}
                onChange={(e) => setPreview({ ...preview, title: e.target.value })}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-green-500 focus:ring-green-500 sm:text-sm"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700">Artist</label>
              <input
                type="text"
                value={preview.artist}
                onChange={(e) => setPreview({ ...preview, artist: e.target.value })}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-green-500 focus:ring-green-500 sm:text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">Format</label>
              <p className="mt-1 text-sm text-gray-900">{preview.format}</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">Sample Rate</label>
              <p className="mt-1 text-sm text-gray-900">{preview.metadata?.sampleRate} Hz</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">Bit Depth</label>
              <p className="mt-1 text-sm text-gray-900">{preview.metadata?.bitDepth}-bit</p>
            </div>
          </div>

          <div className="mt-4 p-4 bg-blue-50 rounded-lg">
            <p className="text-sm text-blue-800">
              <strong>Note:</strong> AI will analyze the audio after upload to generate BPM, musical key, 
              dynamic range, and instrument stem information. This may take 30-60 seconds.
            </p>
          </div>
        </div>
      )}

      {/* Submit Button */}
      {preview && (
        <div className="mt-6">
          <button
            onClick={handleSubmit}
            disabled={uploading}
            className="w-full py-3 px-6 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {uploading ? 'Uploading...' : 'Upload & Analyze'}
          </button>
        </div>
      )}
    </div>
  );
}
