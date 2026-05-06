-- Bhavik AI Cold Caller — Database Schema
-- Run this SQL in your Supabase SQL Editor (https://supabase.com/dashboard → SQL Editor)

-- 1. Call Logs Table
CREATE TABLE IF NOT EXISTS call_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  company_url TEXT NOT NULL,
  company_name TEXT,
  industry TEXT,
  language TEXT DEFAULT 'EN — India',
  voice TEXT DEFAULT 'Male',
  persona TEXT DEFAULT 'PRO',
  pitch_angle TEXT,
  provider TEXT DEFAULT 'ultravox',       -- 'ultravox' or 'sarvam'
  duration_seconds INTEGER DEFAULT 0,
  status TEXT DEFAULT 'completed',        -- 'completed', 'failed', 'missed'
  sentiment TEXT DEFAULT 'Neutral',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Transcripts Table (linked to each call)
CREATE TABLE IF NOT EXISTS transcripts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  call_id UUID REFERENCES call_logs(id) ON DELETE CASCADE,
  speaker TEXT NOT NULL,                  -- 'bhavik' or 'user'
  message TEXT NOT NULL,
  timestamp_ms INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 3. Scraped Companies Table (Lead Capture)
CREATE TABLE IF NOT EXISTS scraped_companies (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  url TEXT NOT NULL UNIQUE,
  company_name TEXT,
  industry TEXT,
  summary TEXT,
  pitch_angle TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 4. Indexes for fast querying
CREATE INDEX IF NOT EXISTS idx_call_logs_created ON call_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transcripts_call ON transcripts(call_id);
CREATE INDEX IF NOT EXISTS idx_scraped_companies_url ON scraped_companies(url);

-- 5. Enable Row Level Security
ALTER TABLE call_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE transcripts ENABLE ROW LEVEL SECURITY;
ALTER TABLE scraped_companies ENABLE ROW LEVEL SECURITY;

-- 6. Allow all operations for now
CREATE POLICY "Allow all on call_logs" ON call_logs FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all on transcripts" ON transcripts FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all on scraped_companies" ON scraped_companies FOR ALL USING (true) WITH CHECK (true);
