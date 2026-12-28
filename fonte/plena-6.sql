-- Carreira: posts do LinkedIn com aprovação e ligação oficial da conta
create table if not exists public.posts (id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users(id) on delete cascade, titulo text not null check (char_length(titulo) <= 20000), texto text not null check (char_length(texto) <= 3000), publicar_em date, hora time, situacao text check (char_length(situacao) <= 20000), link text check (char_length(link) <= 20000), resultado text check (char_length(resultado) <= 20000), criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now(), unique (user_id, id));
alter table public.posts enable row level security;
create policy dono on public.posts for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.posts from anon, authenticated; grant select, insert, update, delete on public.posts to authenticated; grant all on public.posts to service_role;
create trigger tocar before update on public.posts for each row execute function interno.tocar();
create trigger auditar after insert or update or delete on public.posts for each row execute function interno.auditar();
alter table public.pontes add column if not exists li_token text, add column if not exists li_autor text, add column if not exists li_nome text, add column if not exists li_ate timestamptz, add column if not exists li_estado text, add column if not exists li_estado_em timestamptz;
-- config.lugares: lista JSON de municípios de outros estados (IBGE), usada no filtro de notícias.
-- Agendar a função linkedin a cada 5 minutos, com o mesmo cabeçalho x-cron da função avisos.
