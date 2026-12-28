create table if not exists writings (
  id uuid primary key default gen_random_uuid(),
  title text not null default '',
  subject text not null default '',
  body text not null default '',
  slug text unique,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  published_at timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists projects (
  id uuid primary key default gen_random_uuid(),
  title text not null default '',
  status text not null default 'idea' check (status in ('idea', 'active', 'paused', 'done')),
  summary text not null default '',
  url text not null default '',
  body text not null default '',
  share_token text unique,
  updated_at timestamptz not null default now()
);

create table if not exists images (
  id uuid primary key,
  type text not null
);

create table if not exists library_items (
  id text primary key,
  shelf text not null,
  title text not null,
  by text not null,
  url text,
  added_at date not null,
  minutes integer,
  summary text not null,
  points text[] not null default '{}',
  note text,
  tags text[] not null default '{}',
  sample boolean not null default false
);
