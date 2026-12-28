-- Saúde do iPhone: um resumo por dia (passos, sono, coração, atenção plena...)
create table if not exists public.saude_dias (id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users(id) on delete cascade, data date not null, m jsonb not null default '{}' check (pg_column_size(m) <= 8000), criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now(), unique (user_id, data));
alter table public.saude_dias enable row level security;
create policy dono on public.saude_dias for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.saude_dias from anon, authenticated; grant select, insert, update, delete on public.saude_dias to authenticated; grant all on public.saude_dias to service_role;
create trigger tocar before update on public.saude_dias for each row execute function interno.tocar();
