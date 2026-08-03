import { AudioPlayer } from '@/components/audio/AudioPlayer';
import { PricingCards } from '@/components/ui/PricingCards';

export default function DashboardPage() {
  // Mock tracks data - in production, fetch from Supabase
  const mockTracks = [
    {
      id: '1',
      title: 'Midnight Jazz Session',
      artist: 'The Audiophile Collective',
      format: 'FLAC',
      sample_rate: 96000,
      bit_depth: 24,
      duration: 325.5,
      metadata_json: {
        bpm: 92,
        key: 'Bb',
        dynamicRange: 14.2,
        genre: ['Jazz', 'Contemporary'],
      },
    },
    {
      id: '2',
      title: 'Classical Piano Nocturne',
      artist: 'Maria Steinway',
      format: 'WAV',
      sample_rate: 192000,
      bit_depth: 32,
      duration: 412.3,
      metadata_json: {
        bpm: 68,
        key: 'Em',
        dynamicRange: 18.5,
        genre: ['Classical', 'Romantic'],
      },
    },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-audiophile-900">SonicVault Pro</h1>
          <nav className="flex items-center gap-4">
            <a href="/dashboard" className="text-gray-600 hover:text-gray-900">Library</a>
            <a href="/upload" className="text-gray-600 hover:text-gray-900">Upload</a>
            <a href="/account" className="text-gray-600 hover:text-gray-900">Account</a>
          </nav>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        {/* Featured Player */}
        <section className="mb-12">
          <h2 className="text-2xl font-bold mb-4">Now Playing</h2>
          <AudioPlayer
            trackUrl="https://example.com/track.flac"
            format="flac"
            sampleRate={96000}
            bitDepth={24}
          />
        </section>

        {/* Filterable Library */}
        <section className="mb-12">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-2xl font-bold">Your Library</h2>
            <div className="flex gap-2">
              <select className="px-4 py-2 border rounded-lg bg-white">
                <option value="">All Formats</option>
                <option value="FLAC">FLAC</option>
                <option value="WAV">WAV</option>
                <option value="STEMS">Stems</option>
              </select>
              <select className="px-4 py-2 border rounded-lg bg-white">
                <option value="">Any Sample Rate</option>
                <option value="44100">44.1 kHz</option>
                <option value="48000">48 kHz</option>
                <option value="96000">96 kHz</option>
                <option value="192000">192 kHz</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {mockTracks.map((track) => (
              <div key={track.id} className="bg-white rounded-lg shadow p-4">
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <h3 className="font-semibold">{track.title}</h3>
                    <p className="text-sm text-gray-600">{track.artist}</p>
                  </div>
                  <span className="px-2 py-1 bg-green-100 text-green-800 text-xs rounded-full">
                    {track.format}
                  </span>
                </div>
                <div className="text-xs text-gray-500 space-y-1">
                  <p>{track.sample_rate / 1000}kHz / {track.bit_depth}-bit</p>
                  <p>BPM: {track.metadata_json.bpm} • Key: {track.metadata_json.key}</p>
                  <p>DR: {track.metadata_json.dynamicRange}dB</p>
                </div>
                <button className="mt-3 w-full py-2 bg-audiophile-900 text-white rounded-lg hover:bg-audiophile-800 transition-colors text-sm">
                  Play Lossless
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Upgrade Section */}
        <section className="mb-12">
          <h2 className="text-2xl font-bold mb-6 text-center">Choose Your Tier</h2>
          <PricingCards />
        </section>
      </main>
    </div>
  );
}
