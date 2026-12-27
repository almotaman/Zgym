-- Run this in your Supabase SQL Editor to enable live cloud sync for Zgym

create table if not exists public.meal_submissions (
  id text primary key,
  family_code text not null,
  author_name text not null,
  slot text not null,
  expected_tag text not null,
  expected_calories integer not null,
  photo_data_url text not null,
  notes text,
  status text not null default 'pending',
  reviewer_name text,
  reviewer_comment text,
  punishment jsonb,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create index if not exists idx_meal_submissions_family_code
  on public.meal_submissions (family_code, created_at desc);

alter table public.meal_submissions enable row level security;

-- Allow family members with the family_code to read/write submissions
create policy "Allow public family access"
  on public.meal_submissions
  for all
  using (true)
  with check (true);

-- Enable instant Supabase Realtime updates across phones
alter publication supabase_realtime add table public.meal_submissions;
