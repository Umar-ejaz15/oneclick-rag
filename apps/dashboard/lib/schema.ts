export const SCHEMA = `
create extension if not exists vector;

create table if not exists users (
  id text primary key,
  email text unique not null,
  name text not null default '',
  password_hash text not null,
  created_at timestamptz not null default now()
);

create table if not exists projects (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  name text not null,
  public_key text unique not null,
  secret_key text unique not null,
  settings jsonb not null default '{}',
  appearance jsonb not null default '{}',
  embedding_key text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists conversations (
  id text primary key,
  project_id text not null references projects(id) on delete cascade,
  visitor_id text,
  origin text,
  title text,
  metadata jsonb not null default '{}',
  message_count int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists conversations_project on conversations(project_id, updated_at desc);

create table if not exists messages (
  id text primary key,
  conversation_id text not null references conversations(id) on delete cascade,
  project_id text not null,
  role text not null,
  content text not null,
  sources jsonb not null default '[]',
  retrieval jsonb,
  rating int not null default 0,
  latency_ms int,
  answered boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists messages_conv on messages(conversation_id, created_at);
create index if not exists messages_project on messages(project_id, created_at);

create table if not exists sources (
  id text primary key,
  project_id text not null references projects(id) on delete cascade,
  conversation_id text references conversations(id) on delete cascade,
  type text not null,
  name text not null,
  config jsonb not null default '{}',
  status text not null default 'queued',
  error text,
  progress text,
  doc_count int not null default 0,
  section_count int not null default 0,
  chunk_count int not null default 0,
  token_count int not null default 0,
  sync_interval_minutes int not null default 0,
  file_b64 text,
  last_synced_at timestamptz,
  next_sync_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists sources_project on sources(project_id);

create table if not exists documents (
  id text primary key,
  project_id text not null,
  source_id text not null references sources(id) on delete cascade,
  external_id text not null,
  title text not null,
  url text,
  content_hash text not null,
  token_count int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists documents_source on documents(source_id, external_id);

-- The vectorless tree: every document becomes a table of contents
create table if not exists sections (
  id text primary key,
  project_id text not null,
  source_id text not null references sources(id) on delete cascade,
  document_id text not null references documents(id) on delete cascade,
  conversation_id text,
  parent_id text,
  path text not null,
  title text not null,
  summary text not null default '',
  content text not null default '',
  depth int not null default 0,
  position int not null default 0,
  token_count int not null default 0
);
create index if not exists sections_project on sections(project_id, document_id, position);

create table if not exists chunks (
  id text primary key,
  project_id text not null,
  source_id text not null references sources(id) on delete cascade,
  document_id text not null references documents(id) on delete cascade,
  section_id text,
  conversation_id text,
  title text not null,
  section text,
  url text,
  content text not null,
  position int not null default 0,
  embedding vector,
  tsv tsvector generated always as (to_tsvector('english', coalesce(title, '') || ' ' || coalesce(section, '') || ' ' || content)) stored
);
create index if not exists chunks_project on chunks(project_id);
create index if not exists chunks_tsv on chunks using gin(tsv);

-- Added in 1.2: keep uploaded files in the database so they survive hosts without a disk
alter table sources add column if not exists file_b64 text;

-- Added in 1.3: human handoff, leads, Q&A answers, webhooks, evaluation lab, grounding scores
alter table conversations add column if not exists status text not null default 'bot';
alter table conversations add column if not exists lead jsonb;
alter table conversations add column if not exists handoff_at timestamptz;
alter table messages add column if not exists grounding real;
alter table messages add column if not exists author text;

create table if not exists qa_pairs (
  id text primary key,
  project_id text not null references projects(id) on delete cascade,
  question text not null,
  answer text not null,
  variants jsonb not null default '[]',
  embedding vector,
  hits int not null default 0,
  from_message_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists qa_project on qa_pairs(project_id);

create table if not exists leads (
  id text primary key,
  project_id text not null references projects(id) on delete cascade,
  conversation_id text,
  name text,
  email text,
  phone text,
  note text,
  trigger text,
  created_at timestamptz not null default now()
);
create index if not exists leads_project on leads(project_id, created_at desc);

create table if not exists webhook_deliveries (
  id text primary key,
  project_id text not null references projects(id) on delete cascade,
  event text not null,
  url text not null,
  status int,
  ok boolean not null default false,
  error text,
  ms int,
  created_at timestamptz not null default now()
);
create index if not exists webhook_project on webhook_deliveries(project_id, created_at desc);

create table if not exists eval_sets (
  id text primary key,
  project_id text not null references projects(id) on delete cascade,
  name text not null,
  cases jsonb not null default '[]',
  last_run jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists eval_project on eval_sets(project_id);
`;
