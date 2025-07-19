
-- Create matter_participants table to support multiple lawyers per matter
CREATE TABLE matter_participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  matter_id UUID REFERENCES matters(id) ON DELETE CASCADE,
  lawyer_profile_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  role TEXT DEFAULT 'contributing_lawyer', -- 'lead_lawyer', 'contributing_lawyer'
  joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  joined_via_job_id UUID REFERENCES jobs(id), -- Track how they joined
  status TEXT DEFAULT 'active', -- 'active', 'inactive'
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(matter_id, lawyer_profile_id)
);

-- Create matter_documents table for shared document repository
CREATE TABLE matter_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  matter_id UUID REFERENCES matters(id) ON DELETE CASCADE,
  uploaded_by_profile_id UUID REFERENCES profiles(id),
  file_name TEXT NOT NULL,
  file_url TEXT NOT NULL, -- Supabase Storage URL
  file_type TEXT, -- MIME type
  file_size INTEGER,
  description TEXT,
  uploaded_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  access_level TEXT DEFAULT 'all_participants', -- 'all_participants', 'poster_only', etc.
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enhance matters table with additional fields
ALTER TABLE matters 
ADD COLUMN IF NOT EXISTS title TEXT,
ADD COLUMN IF NOT EXISTS description TEXT,
ADD COLUMN IF NOT EXISTS poster_profile_id UUID REFERENCES profiles(id),
ADD COLUMN IF NOT EXISTS last_activity_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();

-- Update existing matters to have poster_profile_id based on instructing_lawyer_id
UPDATE matters 
SET poster_profile_id = instructing_lawyer_id,
    title = 'Matter #' || SUBSTRING(id::text, 1, 8),
    description = 'Converted from job acceptance'
WHERE poster_profile_id IS NULL;

-- Add matter reference to jobs table
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS matter_id UUID REFERENCES matters(id);

-- Create RLS policies for matter_participants
ALTER TABLE matter_participants ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view participants for their matters" 
  ON matter_participants FOR SELECT 
  USING (
    matter_id IN (
      SELECT id FROM matters 
      WHERE poster_profile_id IN (
        SELECT id FROM profiles WHERE user_id = auth.uid()
      )
    ) 
    OR 
    lawyer_profile_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Matter posters can add participants" 
  ON matter_participants FOR INSERT 
  WITH CHECK (
    matter_id IN (
      SELECT id FROM matters 
      WHERE poster_profile_id IN (
        SELECT id FROM profiles WHERE user_id = auth.uid()
      )
    )
  );

CREATE POLICY "Users can update participant status for their matters" 
  ON matter_participants FOR UPDATE 
  USING (
    matter_id IN (
      SELECT id FROM matters 
      WHERE poster_profile_id IN (
        SELECT id FROM profiles WHERE user_id = auth.uid()
      )
    )
  );

-- Create RLS policies for matter_documents
ALTER TABLE matter_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Matter participants can view documents" 
  ON matter_documents FOR SELECT 
  USING (
    matter_id IN (
      SELECT mp.matter_id FROM matter_participants mp
      JOIN profiles p ON mp.lawyer_profile_id = p.id
      WHERE p.user_id = auth.uid()
    )
    OR
    matter_id IN (
      SELECT id FROM matters 
      WHERE poster_profile_id IN (
        SELECT id FROM profiles WHERE user_id = auth.uid()
      )
    )
  );

CREATE POLICY "Matter participants can upload documents" 
  ON matter_documents FOR INSERT 
  WITH CHECK (
    matter_id IN (
      SELECT mp.matter_id FROM matter_participants mp
      JOIN profiles p ON mp.lawyer_profile_id = p.id
      WHERE p.user_id = auth.uid()
    )
    OR
    matter_id IN (
      SELECT id FROM matters 
      WHERE poster_profile_id IN (
        SELECT id FROM profiles WHERE user_id = auth.uid()
      )
    )
  );

-- Update existing matters to populate matter_participants with responding lawyers
INSERT INTO matter_participants (matter_id, lawyer_profile_id, role, joined_via_job_id)
SELECT 
  m.id as matter_id,
  m.responding_lawyer_id as lawyer_profile_id,
  'lead_lawyer' as role,
  m.job_id as joined_via_job_id
FROM matters m
WHERE m.responding_lawyer_id IS NOT NULL
ON CONFLICT (matter_id, lawyer_profile_id) DO NOTHING;

-- Update jobs table to link accepted jobs to their matters
UPDATE jobs 
SET matter_id = m.id
FROM matters m 
WHERE jobs.id = m.job_id AND jobs.matter_id IS NULL;
