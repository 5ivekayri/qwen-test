-- SonicVault Pro Database Schema and RLS Policies
-- Run this in Supabase SQL Editor

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- TABLES
-- ============================================

-- Albums table
CREATE TABLE IF NOT EXISTS albums (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  artist TEXT,
  cover_art_url TEXT,
  release_date DATE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tracks table with audio metadata
CREATE TABLE IF NOT EXISTS tracks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  artist TEXT NOT NULL,
  album_id UUID REFERENCES albums(id) ON DELETE SET NULL,
  format TEXT NOT NULL CHECK (format IN ('FLAC', 'WAV', 'ALAC', 'AAC', 'STEMS')),
  sample_rate INTEGER NOT NULL,
  bit_depth INTEGER NOT NULL,
  file_path TEXT NOT NULL,
  duration FLOAT NOT NULL,
  metadata_json JSONB DEFAULT '{}',
  is_published BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- User subscriptions
CREATE TABLE IF NOT EXISTS subscriptions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  stripe_sub_id TEXT UNIQUE,
  tier TEXT NOT NULL CHECK (tier IN ('listener', 'producer', 'studio')),
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Stream logs for royalty reporting
CREATE TABLE IF NOT EXISTS stream_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  track_id UUID REFERENCES tracks(id) ON DELETE CASCADE NOT NULL,
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  format_served TEXT NOT NULL,
  ip_address INET,
  user_agent TEXT
);

-- Download history (for Producer+ tiers)
CREATE TABLE IF NOT EXISTS download_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  track_id UUID REFERENCES tracks(id) ON DELETE CASCADE NOT NULL,
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  format_downloaded TEXT NOT NULL,
  watermarked BOOLEAN DEFAULT FALSE
);

-- API keys for Studio tier
CREATE TABLE IF NOT EXISTS api_keys (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  key_hash TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  last_used_at TIMESTAMPTZ,
  is_active BOOLEAN DEFAULT TRUE
);

-- ============================================
-- INDEXES
-- ============================================

CREATE INDEX idx_tracks_format ON tracks(format);
CREATE INDEX idx_tracks_sample_rate ON tracks(sample_rate);
CREATE INDEX idx_tracks_bit_depth ON tracks(bit_depth);
CREATE INDEX idx_tracks_metadata ON tracks USING GIN(metadata_json);
CREATE INDEX idx_tracks_published ON tracks(is_published);
CREATE INDEX idx_subscriptions_user_id ON subscriptions(user_id);
CREATE INDEX idx_subscriptions_tier ON subscriptions(tier);
CREATE INDEX idx_stream_logs_timestamp ON stream_logs(timestamp);
CREATE INDEX idx_stream_logs_track_id ON stream_logs(track_id);
CREATE INDEX idx_download_history_user_id ON download_history(user_id);

-- ============================================
-- ROW LEVEL SECURITY POLICIES
-- ============================================

-- Enable RLS on all tables
ALTER TABLE albums ENABLE ROW LEVEL SECURITY;
ALTER TABLE tracks ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE stream_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE download_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_keys ENABLE ROW LEVEL SECURITY;

-- Albums: Public read access
CREATE POLICY "Albums are viewable by everyone"
  ON albums FOR SELECT
  USING (true);

-- Albums: Only authenticated users can insert/update/delete (admin)
CREATE POLICY "Albums manageable by authenticated users"
  ON albums FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Tracks: Users can only view published tracks matching their subscription tier
CREATE POLICY "Tracks viewable based on subscription tier"
  ON tracks FOR SELECT
  TO authenticated
  USING (
    is_published = true AND
    EXISTS (
      SELECT 1 FROM subscriptions s
      WHERE s.user_id = auth.uid()
      AND (
        -- Listener tier: FLAC only
        (s.tier = 'listener' AND format IN ('FLAC')) OR
        -- Producer tier: FLAC, WAV, STEMS
        (s.tier = 'producer' AND format IN ('FLAC', 'WAV', 'STEMS')) OR
        -- Studio tier: All formats
        (s.tier = 'studio')
      )
    )
  );

-- Tracks: Admin can manage all tracks
CREATE POLICY "Tracks manageable by admin"
  ON tracks FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Subscriptions: Users can only view their own subscription
CREATE POLICY "Users can view own subscription"
  ON subscriptions FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- Subscriptions: System can insert/update (via webhook)
CREATE POLICY "System can manage subscriptions"
  ON subscriptions FOR ALL
  USING (true)
  WITH CHECK (true);

-- Stream logs: Users can insert their own logs
CREATE POLICY "Users can create stream logs"
  ON stream_logs FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

-- Stream logs: Admin can view all for reporting
CREATE POLICY "Admin can view stream logs"
  ON stream_logs FOR SELECT
  TO authenticated
  USING (true);

-- Download history: Users can view their own history
CREATE POLICY "Users can view own download history"
  ON download_history FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- Download history: System can insert
CREATE POLICY "System can create download history"
  ON download_history FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- API keys: Users can manage their own keys
CREATE POLICY "Users can manage own API keys"
  ON api_keys FOR ALL
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- ============================================
-- FUNCTIONS
-- ============================================

-- Function to check user's subscription tier
CREATE OR REPLACE FUNCTION get_user_tier()
RETURNS TEXT AS $$
DECLARE
  user_tier TEXT;
BEGIN
  SELECT tier INTO user_tier
  FROM subscriptions
  WHERE user_id = auth.uid()
  AND (expires_at IS NULL OR expires_at > NOW());
  
  RETURN COALESCE(user_tier, 'free');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to verify subscription before generating signed URL
CREATE OR REPLACE FUNCTION verify_subscription_for_format(required_format TEXT)
RETURNS BOOLEAN AS $$
DECLARE
  user_tier TEXT;
BEGIN
  SELECT tier INTO user_tier
  FROM subscriptions
  WHERE user_id = auth.uid()
  AND (expires_at IS NULL OR expires_at > NOW());
  
  IF user_tier IS NULL THEN
    RETURN FALSE;
  END IF;
  
  IF required_format = 'FLAC' AND user_tier IN ('listener', 'producer', 'studio') THEN
    RETURN TRUE;
  END IF;
  
  IF required_format IN ('FLAC', 'WAV', 'STEMS') AND user_tier IN ('producer', 'studio') THEN
    RETURN TRUE;
  END IF;
  
  IF user_tier = 'studio' THEN
    RETURN TRUE;
  END IF;
  
  RETURN FALSE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to log stream for royalty reporting
CREATE OR REPLACE FUNCTION log_stream(track_id_param UUID, format_param TEXT)
RETURNS VOID AS $$
BEGIN
  INSERT INTO stream_logs (user_id, track_id, format_served, ip_address, user_agent)
  VALUES (
    auth.uid(),
    track_id_param,
    format_param,
    COALESCE(current_setting('request.headers', TRUE)::json->>'x-forwarded-for'::TEXT, '0.0.0.0')::INET,
    current_setting('request.headers', TRUE)::json->>'user-agent'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- TRIGGERS
-- ============================================

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_albums_updated_at
  BEFORE UPDATE ON albums
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_tracks_updated_at
  BEFORE UPDATE ON tracks
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_subscriptions_updated_at
  BEFORE UPDATE ON subscriptions
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
