-- Run this once in the Supabase SQL editor for your project.
-- Enables pgvector and creates the tables + similarity-search function
-- the backend depends on.

create extension if not exists vector;

-- Resume / job-description chunks, embedded for retrieval (RAG source)
create table if not exists documents (
    id          uuid primary key default gen_random_uuid(),
    session_id  text not null,
    source      text not null check (source in ('resume', 'job_description')),
    content     text not null,
    embedding   vector(384) not null,
    created_at  timestamptz not null default now()
);

create index if not exists documents_session_id_idx on documents (session_id);
-- IVFFlat index for fast approximate nearest-neighbour search once you have
-- enough rows (fine to leave out entirely for small hobby-scale usage).
create index if not exists documents_embedding_idx
    on documents using ivfflat (embedding vector_cosine_ops)
    with (lists = 100);

create table if not exists interview_sessions (
    id          uuid primary key default gen_random_uuid(),
    session_id  text not null unique,
    role_title  text not null,
    created_at  timestamptz not null default now()
);

create table if not exists interview_turns (
    id                uuid primary key default gen_random_uuid(),
    session_id        text not null references interview_sessions(session_id),
    question          text not null,
    answer_transcript text not null,
    score             int not null check (score between 1 and 10),
    feedback          text not null,
    strengths         text[] not null default '{}',
    improvements      text[] not null default '{}',
    focus_area        text not null default 'general',
    created_at        timestamptz not null default now()
);

create index if not exists interview_turns_session_id_idx on interview_turns (session_id);

-- Cosine-similarity nearest-neighbour search, scoped to one session and
-- optionally one source (resume vs job_description). Called via
-- supabase.rpc('match_documents', ...) from the backend.
create or replace function match_documents(
    query_embedding vector(384),
    match_session_id text,
    match_source text default null,
    match_count int default 4
)
returns table (
    id uuid,
    source text,
    content text,
    similarity float
)
language sql stable
as $$
    select
        documents.id,
        documents.source,
        documents.content,
        1 - (documents.embedding <=> query_embedding) as similarity
    from documents
    where documents.session_id = match_session_id
      and (match_source is null or documents.source = match_source)
    order by documents.embedding <=> query_embedding
    limit match_count;
$$;
