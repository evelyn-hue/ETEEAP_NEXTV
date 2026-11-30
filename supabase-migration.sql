-- Run this in Supabase Dashboard > SQL Editor
-- https://supabase.com/dashboard/project/vtrwzdvgrffoazqgblox/sql/new

ALTER TABLE auth ADD COLUMN IF NOT EXISTS otp_code text;
ALTER TABLE auth ADD COLUMN IF NOT EXISTS otp_expires_at timestamptz;
ALTER TABLE auth ADD COLUMN IF NOT EXISTS email_verified boolean DEFAULT false;
ALTER TABLE auth ADD COLUMN IF NOT EXISTS reset_token text;
ALTER TABLE auth ADD COLUMN IF NOT EXISTS reset_token_expires_at timestamptz;
ALTER TABLE auth ADD COLUMN IF NOT EXISTS google_id text;

-- Verify
SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'auth' AND column_name IN ('otp_code', 'otp_expires_at', 'email_verified', 'reset_token', 'reset_token_expires_at', 'google_id');

-- Content (blogs / videos / events)
CREATE TABLE IF NOT EXISTS posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL CHECK (type IN ('blog', 'video', 'event')),
  title text NOT NULL,
  body text,
  cover_image text,
  video_url text,
  event_date date,
  event_location text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Storage bucket for content cover images (create manually in Supabase Dashboard > Storage)
-- Bucket name: posts_media (public)

-- Alumni graduate marking (run in Supabase Dashboard > SQL Editor)
ALTER TABLE alumni_profiles ADD COLUMN IF NOT EXISTS is_graduate boolean DEFAULT false;
ALTER TABLE alumni_profiles ADD COLUMN IF NOT EXISTS profile_picture text;

-- Auth role & profile columns
ALTER TABLE auth ADD COLUMN IF NOT EXISTS role text DEFAULT 'applicant';
ALTER TABLE auth ADD COLUMN IF NOT EXISTS "profilePicture" text;
ALTER TABLE auth ADD COLUMN IF NOT EXISTS user_type text DEFAULT 'applicant';
ALTER TABLE auth ADD COLUMN IF NOT EXISTS industry text;
ALTER TABLE auth ADD COLUMN IF NOT EXISTS company_name text;
ALTER TABLE auth ADD COLUMN IF NOT EXISTS sex text;
ALTER TABLE auth ADD COLUMN IF NOT EXISTS is_business_owner text DEFAULT 'No';

-- Form industry category column
ALTER TABLE form ADD COLUMN IF NOT EXISTS industry_category text;

-- Alumni LinkedIn-style profile fields, per-field privacy, & 4-state verification
ALTER TABLE alumni_profiles ADD COLUMN IF NOT EXISTS username text;
ALTER TABLE alumni_profiles ADD COLUMN IF NOT EXISTS contact_number text;
ALTER TABLE alumni_profiles ADD COLUMN IF NOT EXISTS first_name text;
ALTER TABLE alumni_profiles ADD COLUMN IF NOT EXISTS middle_name text;
ALTER TABLE alumni_profiles ADD COLUMN IF NOT EXISTS last_name text;
ALTER TABLE alumni_profiles ADD COLUMN IF NOT EXISTS date_of_birth text;
ALTER TABLE alumni_profiles ADD COLUMN IF NOT EXISTS sex text;
ALTER TABLE alumni_profiles ADD COLUMN IF NOT EXISTS location text;
ALTER TABLE alumni_profiles ADD COLUMN IF NOT EXISTS academic_awards text;
ALTER TABLE alumni_profiles ADD COLUMN IF NOT EXISTS current_position text;
ALTER TABLE alumni_profiles ADD COLUMN IF NOT EXISTS company_name text;
ALTER TABLE alumni_profiles ADD COLUMN IF NOT EXISTS industry_category text;
ALTER TABLE alumni_profiles ADD COLUMN IF NOT EXISTS skills text[] DEFAULT '{}';
ALTER TABLE alumni_profiles ADD COLUMN IF NOT EXISTS about_me text;
ALTER TABLE alumni_profiles ADD COLUMN IF NOT EXISTS linkedin_url text;
ALTER TABLE alumni_profiles ADD COLUMN IF NOT EXISTS privacy_settings jsonb DEFAULT '{}'::jsonb;
ALTER TABLE alumni_profiles ADD COLUMN IF NOT EXISTS admin_remarks text;
ALTER TABLE alumni_profiles ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();

DROP INDEX IF EXISTS alumni_profiles_username_unique_idx;
CREATE UNIQUE INDEX IF NOT EXISTS alumni_profiles_username_unique_idx
  ON alumni_profiles (lower(username))
  WHERE username IS NOT NULL AND username <> '' AND verification_status <> 'rejected';

-- Migrate legacy status values to 4-state workflow
UPDATE alumni_profiles SET verification_status = 'verified' WHERE lower(verification_status) = 'approved';
UPDATE alumni_profiles SET verification_status = 'pending_verification' WHERE lower(verification_status) = 'pending';

-- Verify
SELECT column_name, data_type FROM information_schema.columns
WHERE table_name = 'alumni_profiles'
  AND column_name IN (
    'is_graduate', 'profile_picture', 'username', 'contact_number',
    'first_name', 'middle_name', 'last_name', 'date_of_birth', 'sex',
    'location', 'academic_awards', 'current_position', 'company_name',
    'industry_category', 'skills', 'about_me', 'linkedin_url',
    'privacy_settings', 'admin_remarks', 'updated_at'
  );
