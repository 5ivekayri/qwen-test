'use client';

import React, { useState } from 'react';
import { UploadPortal } from '@/components/dashboard/UploadPortal';

export default function UploadPage() {
  // Mock user ID - in production, get from auth context
  const [userId] = useState('user-123');

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-audiophile-900">SonicVault Pro</h1>
          <nav className="flex items-center gap-4">
            <a href="/dashboard" className="text-gray-600 hover:text-gray-900">Library</a>
            <a href="/upload" className="text-green-600 font-medium">Upload</a>
            <a href="/account" className="text-gray-600 hover:text-gray-900">Account</a>
          </nav>
        </div>
      </header>

      <main>
        <UploadPortal userId={userId} />
      </main>
    </div>
  );
}
