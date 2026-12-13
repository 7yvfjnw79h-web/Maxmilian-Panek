-- PetPocket initial schema
create extension if not exists pgcrypto;

create table users (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  name text not null check (char_length(name) between 1 and 80),
  password_hash text not null,
  onboarded boolean not null default false,
  notify_email boolean not null default true,
  notify_in_app boolean not null default true,
  notify_digest boolean not null default false,
  privacy_activity_visible_to_shared boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index users_email_lower_idx on users (lower(email));

create table sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  token_hash text not null unique,
  user_agent text,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index sessions_user_idx on sessions(user_id);

create table password_resets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create table pets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  species text not null check (species in ('dog','cat','other')),
  breed text,
  birth_date date,
  birth_date_approximate boolean not null default false,
  gender text check (gender in ('male','female','unknown')),
  weight_kg numeric(6,2) check (weight_kg is null or (weight_kg > 0 and weight_kg < 1000)),
  description text,
  dietary_notes text,
  allergies text,
  care_instructions text,
  emergency_contact_name text,
  emergency_contact_phone text,
  vet_name text,
  vet_clinic text,
  vet_phone text,
  vet_address text,
  photo_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index pets_owner_idx on pets(owner_id);

create table reminders (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null references pets(id) on delete cascade,
  owner_id uuid not null references users(id) on delete cascade,
  created_by uuid references users(id) on delete set null,
  title text not null check (char_length(title) between 1 and 120),
  category text not null check (category in ('vet','vaccination','grooming','medication','feeding','general')),
  description text,
  scheduled_at timestamptz not null,
  repeat_frequency text not null default 'none' check (repeat_frequency in ('none','daily','weekly','monthly','yearly')),
  notification text not null default 'in_app' check (notification in ('none','in_app','email')),
  completed boolean not null default false,
  completed_at timestamptz,
  notified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index reminders_owner_sched_idx on reminders(owner_id, scheduled_at);
create index reminders_pet_sched_idx on reminders(pet_id, scheduled_at);
create index reminders_notify_idx on reminders(scheduled_at) where completed = false and notified_at is null;

create table documents (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null references pets(id) on delete cascade,
  owner_id uuid not null references users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  category text not null check (category in ('vaccination','vet_invoice','insurance','adoption','other')),
  file_path text not null,
  original_name text not null,
  mime_type text not null,
  size_bytes integer not null,
  expiration_date date,
  created_at timestamptz not null default now()
);
create index documents_owner_idx on documents(owner_id, created_at desc);
create index documents_pet_idx on documents(pet_id);

create table invitations (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references users(id) on delete cascade,
  recipient_email text not null,
  pet_id uuid not null references pets(id) on delete cascade,
  permission text not null check (permission in ('viewer','editor')),
  status text not null default 'pending' check (status in ('pending','accepted','declined','canceled')),
  created_at timestamptz not null default now(),
  responded_at timestamptz
);
create index invitations_recipient_idx on invitations(lower(recipient_email), status);
create index invitations_sender_idx on invitations(sender_id);
create unique index invitations_one_pending_idx on invitations(pet_id, lower(recipient_email)) where status = 'pending';

create table shared_access (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  pet_id uuid not null references pets(id) on delete cascade,
  permission text not null check (permission in ('viewer','editor')),
  granted_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (user_id, pet_id)
);
create index shared_access_pet_idx on shared_access(pet_id);

create table subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references users(id) on delete cascade,
  plan text not null default 'free' check (plan in ('free','plus')),
  status text not null default 'active' check (status in ('active','canceled','past_due','incomplete')),
  provider text not null default 'none' check (provider in ('none','demo','stripe')),
  billing_provider_id text,
  billing_customer_id text,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table billing_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  description text not null,
  amount_cents integer not null default 0,
  currency text not null default 'eur',
  status text not null,
  provider text not null,
  provider_ref text,
  created_at timestamptz not null default now()
);
create index billing_events_user_idx on billing_events(user_id, created_at desc);
create unique index billing_events_ref_idx on billing_events(provider, provider_ref) where provider_ref is not null;

create table activity (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  owner_id uuid not null references users(id) on delete cascade,
  pet_id uuid references pets(id) on delete set null,
  activity_type text not null,
  description text not null,
  created_at timestamptz not null default now()
);
create index activity_owner_idx on activity(owner_id, created_at desc);
create index activity_pet_idx on activity(pet_id, created_at desc);

create table sitter_shares (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references users(id) on delete cascade,
  token_hash text not null unique,
  label text not null,
  pet_ids uuid[] not null,
  notes text,
  appointments_days integer not null default 14 check (appointments_days between 0 and 90),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  last_viewed_at timestamptz,
  view_count integer not null default 0,
  created_at timestamptz not null default now()
);
create index sitter_shares_owner_idx on sitter_shares(owner_id);
