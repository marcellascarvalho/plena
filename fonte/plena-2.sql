-- Alarmes, notícias, catálogo de livros e pontes. Rodar depois de plena.sql em bancos criados antes de 28/12/2026.
alter table public.livros add column if not exists tenho boolean not null default false;
alter table public.devices add column if not exists extras jsonb not null default '{}';
create table if not exists public.noticias_cache (chave text primary key, itens jsonb not null, em timestamptz not null default now());
create table if not exists public.pontes (user_id uuid primary key references auth.users(id) on delete cascade, google_url text, google_token text, webhook text, saude_hash text unique);
alter table public.noticias_cache enable row level security;
alter table public.pontes enable row level security;
revoke all on public.noticias_cache, public.pontes from anon, authenticated;
grant all on public.noticias_cache, public.pontes to service_role;
