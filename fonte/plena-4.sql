-- Planos: tipo, meta de renda e link nos projetos; lançamentos ligados ao projeto que gerou o dinheiro
alter table public.projetos add column if not exists tipo text check (char_length(tipo) <= 20000), add column if not exists meta_mes numeric(14,2), add column if not exists link text check (char_length(link) <= 20000);
alter table public.lancamentos add column if not exists projeto_id uuid;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'lancamentos_user_id_projeto_id_fkey') then
  alter table public.lancamentos add constraint lancamentos_user_id_projeto_id_fkey foreign key (user_id, projeto_id) references public.projetos(user_id, id) on delete set null (projeto_id);
end if; end $$;
create index if not exists lancamentos_projeto on public.lancamentos (user_id, projeto_id);
