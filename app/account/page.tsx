'use client';

import React, { useState } from 'react';

export default function AccountPage() {
  // Mock user data - in production, fetch from Supabase
  const [subscription] = useState({
    tier: 'producer',
    expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
  });

  const [downloadHistory] = useState([
    { id: 1, track: 'Midnight Jazz Session', artist: 'The Audiophile Collective', format: 'WAV', date: '2024-01-15' },
    { id: 2, track: 'Classical Piano Nocturne', artist: 'Maria Steinway', format: 'FLAC', date: '2024-01-14' },
  ]);

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-audiophile-900">SonicVault Pro</h1>
          <nav className="flex items-center gap-4">
            <a href="/dashboard" className="text-gray-600 hover:text-gray-900">Library</a>
            <a href="/upload" className="text-gray-600 hover:text-gray-900">Upload</a>
            <a href="/account" className="text-green-600 font-medium">Account</a>
          </nav>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold mb-8">Account Settings</h1>

        {/* Subscription Status */}
        <section className="bg-white rounded-lg shadow p-6 mb-8">
          <h2 className="text-xl font-semibold mb-4">Subscription</h2>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Current Plan</p>
              <p className="text-2xl font-bold capitalize">{subscription.tier}</p>
              <p className="text-sm text-gray-500">
                Renews on {new Date(subscription.expiresAt).toLocaleDateString()}
              </p>
            </div>
            <button className="px-4 py-2 border border-green-600 text-green-600 rounded-lg hover:bg-green-50 transition-colors">
              Manage Subscription
            </button>
          </div>

          <div className="mt-6 grid grid-cols-3 gap-4">
            <div className="text-center p-4 bg-gray-50 rounded-lg">
              <p className="text-2xl font-bold text-green-600">FLAC</p>
              <p className="text-xs text-gray-500">Streaming</p>
            </div>
            <div className="text-center p-4 bg-gray-50 rounded-lg">
              <p className="text-2xl font-bold text-green-600">WAV</p>
              <p className="text-xs text-gray-500">Downloads</p>
            </div>
            <div className="text-center p-4 bg-gray-50 rounded-lg">
              <p className="text-2xl font-bold text-green-600">✓</p>
              <p className="text-xs text-gray-500">Stems Access</p>
            </div>
          </div>
        </section>

        {/* Download History */}
        <section className="bg-white rounded-lg shadow p-6 mb-8">
          <h2 className="text-xl font-semibold mb-4">Download History</h2>
          <div className="space-y-3">
            {downloadHistory.map((download) => (
              <div key={download.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div>
                  <p className="font-medium">{download.track}</p>
                  <p className="text-sm text-gray-500">{download.artist}</p>
                </div>
                <div className="text-right">
                  <span className="px-2 py-1 bg-green-100 text-green-800 text-xs rounded-full">
                    {download.format}
                  </span>
                  <p className="text-xs text-gray-400 mt-1">{download.date}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* API Keys (Studio tier only) */}
        {subscription.tier === 'studio' && (
          <section className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-semibold mb-4">API Keys</h2>
            <p className="text-sm text-gray-600 mb-4">
              Generate API keys for programmatic access to the SonicVault library.
            </p>
            <button className="px-4 py-2 bg-audiophile-900 text-white rounded-lg hover:bg-audiophile-800 transition-colors">
              Generate New Key
            </button>
          </section>
        )}
      </main>
    </div>
  );
}
