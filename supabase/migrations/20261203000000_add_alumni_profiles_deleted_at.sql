-- Add soft-delete support for alumni_profiles Trash Bin (30-day retention)
alter table if exists public.alumni_profiles
  add column if not exists deleted_at timestamptz;

create index if not exists idx_alumni_profiles_deleted_at
  on public.alumni_profiles (deleted_at);
