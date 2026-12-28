-- Seu dia: sintomas do ciclo, fluxo, onde assistir e notificações com horário livre
alter table public.ciclo add column if not exists fluxo text check (char_length(fluxo) <= 20000);
alter table public.cultura add column if not exists servico text check (char_length(servico) <= 20000), add column if not exists momento text check (char_length(momento) <= 20000);
alter table public.devices add column if not exists agenda jsonb not null default '[]';
create table if not exists public.sintomas_ciclo (id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users(id) on delete cascade, sintoma text not null check (char_length(sintoma) <= 20000), intensidade text check (char_length(intensidade) <= 20000), data date not null, observacoes text check (char_length(observacoes) <= 20000), criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now(), unique (user_id, id));
alter table public.sintomas_ciclo enable row level security;
create policy dono on public.sintomas_ciclo for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.sintomas_ciclo from anon, authenticated; grant select, insert, update, delete on public.sintomas_ciclo to authenticated; grant all on public.sintomas_ciclo to service_role;
create trigger tocar before update on public.sintomas_ciclo for each row execute function interno.tocar();
create trigger auditar after insert or update or delete on public.sintomas_ciclo for each row execute function interno.auditar();
