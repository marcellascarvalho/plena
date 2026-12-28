-- Open Finance: identificação externa, para não repetir contas, lançamentos e dívidas
do $$ declare t text; begin foreach t in array array['contas','cartoes','lancamentos','dividas'] loop
  execute format('alter table public.%I add column if not exists externo text', t);
  execute format('create unique index if not exists %I on public.%I (user_id, externo) where externo is not null', t || '_externo', t);
end loop; end $$;
