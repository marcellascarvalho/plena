do $gera$ declare l text; t text; c text; m text[]; ty text; cols text; fk text := ''; begin
  foreach l in array string_to_array($d$eventos|titulo* data:d*! hora:h categoria hora_fim:h local participantes recorrencia confirmado:b observacoes anexo
tarefas|titulo* vencimento:d! hora:h prioridade status primeiro_passo categoria projeto_id>projetos objetivo_id>objetivos recorrencia minutos_previstos:n minutos_usados:n descricao anexo concluida_em:d
subtarefas|titulo* tarefa_id>tarefas* feita:b
projetos|nome* objetivo prazo:d! status descricao responsabilidades orcamento:m documento
lancamentos|tipo* descricao* valor:m* data:d* categoria situacao conta_id>contas cartao_id>cartoes comprovante observacoes
contas_pagar|descricao* tipo* valor:m* vencimento:d*! status categoria recorrencia parcela:n parcelas:n conta_id>contas comprovante
contas|nome* tipo saldo:m* saldo_em:d* instituicao observacoes
orcamentos|categoria* limite:m*
cartoes|nome* limite:m fatura_atual:m fechamento:n vencimento:n proxima_fatura:m observacoes
dividas|credor* saldo:m* juros_mes:n parcela:m valor_original:m parcelas_restantes:n vencimento:d! negociacao situacao contrato
assinaturas|nome* valor:m* periodicidade proxima_cobranca:d! meio_pagamento status
patrimonio|nome* tipo valor:m* avaliado_em:d observacoes documento
consultas|especialidade* data:d*! hora:h profissional_id>profissionais local situacao perguntas anotacoes
exames|nome* data:d arquivo resultado profissional_id>profissionais observacoes
medicamentos|nome* dosagem horarios inicio:d termino:d! frequencia profissional_id>profissionais observacoes
habitos|nome* area ativo
registros_saude|tipo* valor* data:d* observacoes
ciclo|inicio:d* fim:d sintomas observacoes
historico_saude|tipo* descricao* data:d observacoes arquivo
profissionais|nome* especialidade telefone local observacoes
manutencoes|servico* data:d! status custo:m tipo prestador imovel_id>imoveis foto_antes foto_depois observacoes
estoque_casa|produto* quantidade:n minimo:n validade:d! categoria local
inventario|item* tipo garantia_ate:d! valor:m comprado_em:d estado nota_fiscal
imoveis|nome* endereco tipo situacao area:n quartos:n banheiros:n vagas:n valor:m foto documento
alugueis|imovel_id>imoveis papel* outra_parte* valor:m* dia_vencimento:n reajuste_em:d garantia fim:d! contrato
lista_compras|item* quantidade categoria comprado:b
despensa|produto* quantidade:n unidade validade:d! minimo:n local
receitas|nome* ingredientes preparo tempo:n rendimento dificuldade categoria custo:m nota:n link foto
cardapio|data:d* refeicao* prato* receita_id>receitas
livros|titulo* autor status tenho:b categoria inicio:d fim:d nota:n anotacoes
cursos|nome* instituicao prazo:d! status plataforma horas:n inicio:d certificado
idiomas|idioma* nivel objetivo vocabulario atividades
estudos|tema* meta prazo:d! anotacoes resumo arquivo
cultura|titulo* tipo status nota:n data:d observacoes
contatos|nome* relacao aniversario:d ultimo_contato:d falar_a_cada:n telefone email preferencias observacoes
encontros|titulo* data:d*! hora:h local participantes situacao observacoes
presentes|ideia* contato_id>contatos ocasiao data:d! valor:m status
viagens|destino* ida:d! volta:d orcamento:m status prioridade epoca participantes observacoes
roteiros|viagem_id>viagens* atividade* data:d hora:h endereco custo:m observacoes
reservas|viagem_id>viagens tipo* descricao* data:d codigo valor:m comprovante
gastos_viagem|viagem_id>viagens* descricao* valor:m* categoria data:d
roupas|peca* categoria cor foto marca tamanho estacao ocasiao comprada_em:d valor:m estado
looks|nome* pecas ocasiao foto favorita:b usada_em:d
desejos|produto* valor:m prioridade status link
produtos_pessoais|produto* tipo validade:d! rotina repor:b
documentos|nome* categoria arquivo validade:d! emissao:d versao tags observacoes
pets|nome* especie raca nascimento:d peso:n alergias caracteristicas foto
saude_pet|pet_id>pets* tipo* descricao* data:d! situacao clinica custo:m arquivo observacoes
cuidados_pet|pet_id>pets* tipo* detalhe proximo:d! horario:h custo:m
memorias|titulo* conteudo* tipo tags data:d projeto_id>projetos anexo
oportunidades|titulo* categoria prazo:d! link fonte publicada_em:d requisitos status favorita:b observacoes
objetivos|nome* categoria prazo:d! progresso:n status motivacao prioridade valor_meta:m valor_atual:m aporte_mensal:m indicador foto
marcos|marco* objetivo_id>objetivos* data:d alcancado:b$d$, E'\n') loop
    t := split_part(l, '|', 1); cols := '';
    foreach c in array string_to_array(split_part(l, '|', 2), ' ') loop
      m := regexp_match(c, '^([a-z_]+)(?::([mndhb]))?(?:>([a-z_]+))?([*]?)(!?)$');
      ty := case when m[3] is not null then 'uuid' else coalesce((jsonb_build_object('m','numeric(14,2)','n','numeric(12,2)','d','date','h','time','b','boolean not null default false'))->>m[2], format('text check (char_length(%I) <= 20000)', m[1])) end;
      cols := cols || format(', %I %s%s', m[1], ty, case when m[4] = '*' then ' not null' else '' end);
      if m[3] is not null then fk := fk || format('alter table public.%I add foreign key (user_id, %I) references public.%I(user_id, id) on delete %s; create index on public.%I (user_id, %I);', t, m[1], m[3], case when m[4] = '*' then 'cascade' else format('set null (%I)', m[1]) end, t, m[1]); end if;
      if m[5] = '!' then fk := fk || format('create index on public.%I (user_id, %I);', t, m[1]); end if;
    end loop;
    execute format('create table public.%I (id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users(id) on delete cascade%s, criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now(), unique (user_id, id))', t, cols);
  end loop;
  execute fk;
end $gera$;
create table public.perfis (user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade, nome text not null default '' check (char_length(nome) <= 60), prefs jsonb not null default '{}', criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now());
create table public.registros_habitos (id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users(id) on delete cascade, habito_id uuid not null, data date not null, unique (user_id, habito_id, data), foreign key (user_id, habito_id) references public.habitos(user_id, id) on delete cascade);
create table public.cuidados (id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users(id) on delete cascade, data date not null, area text not null check (char_length(area) <= 20), unique (user_id, data, area));
create table public.automacoes_execucoes (id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users(id) on delete cascade, automacao text not null, resultado text not null, criado_em timestamptz not null default now());
create index on public.automacoes_execucoes (user_id, criado_em desc);
create table public.score_historico (id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users(id) on delete cascade, mes text not null, valores jsonb not null, unique (user_id, mes));
create table public.conversas_ia (id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users(id) on delete cascade, papel text not null check (papel in ('pessoa','plena')), texto text not null check (char_length(texto) <= 20000), criado_em timestamptz not null default now());
create index on public.conversas_ia (user_id, criado_em desc);
create table public.auditoria (id bigint generated always as identity primary key, user_id uuid not null references auth.users(id) on delete cascade, tabela text not null, registro uuid, acao text not null, em timestamptz not null default now());
create index on public.auditoria (user_id, em desc);

create schema if not exists interno;
revoke all on schema interno from public, anon, authenticated;
create function interno.tocar() returns trigger language plpgsql set search_path = '' as $$ begin new.atualizado_em := now(); return new; end $$;
create function interno.auditar() returns trigger language plpgsql security definer set search_path = '' as $$
declare u uuid; r uuid; begin
  if tg_op = 'DELETE' then u := old.user_id; r := old.id; else u := new.user_id; r := new.id; end if;
  if exists (select 1 from auth.users where id = u) then insert into public.auditoria (user_id, tabela, registro, acao) values (u, tg_table_name, r, tg_op); end if;
  return null; end $$;
-- Uso individual: depois da primeira conta confirmada, novos cadastros ficam fechados. Para abrir, aumente o limite em config.
insert into public.config values ('max_contas', '1') on conflict do nothing;
create function interno.limite_contas() returns trigger language plpgsql security definer set search_path = '' as $$ begin
  if (select count(*) from auth.users where email_confirmed_at is not null) >= (select v::int from public.config where k = 'max_contas') then raise exception 'cadastro_fechado'; end if;
  return new; end $$;
create trigger plena_limite before insert on auth.users for each row execute function interno.limite_contas();
do $$ declare t text; begin
  for t in select table_name from information_schema.tables where table_schema = 'public' and table_name not in ('config','devices','sent','auditoria') loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy dono on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
  for t in select table_name from information_schema.columns where table_schema = 'public' and column_name = 'atualizado_em' loop execute format('create trigger tocar before update on public.%I for each row execute function interno.tocar()', t); end loop;
  for t in select table_name from information_schema.columns where table_schema = 'public' and column_name = 'atualizado_em' and table_name <> 'perfis' loop execute format('create trigger auditar after insert or update or delete on public.%I for each row execute function interno.auditar()', t); end loop;
end $$;
alter table public.auditoria enable row level security;
create policy ler on public.auditoria for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.auditoria from anon, authenticated; grant select on public.auditoria to authenticated; grant all on public.auditoria to service_role;
create function public.tudo() returns jsonb language plpgsql stable security invoker set search_path = '' as $$ declare t text; v jsonb; r jsonb := '{}'; begin
  for t in select c.relname from pg_catalog.pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relname not in ('config','devices','sent','auditoria','conversas_ia') loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x) - ''user_id''), ''[]'') from public.%I x', t) into v; r := r || jsonb_build_object(t, v);
  end loop; return r; end $$;
create function public.apagar_conta() returns void language sql security definer set search_path = '' as $$ delete from auth.users where id = (select auth.uid()) $$;
revoke all on function public.tudo(), public.apagar_conta() from public, anon; grant execute on function public.tudo(), public.apagar_conta() to authenticated;
insert into storage.buckets (id, name, public, file_size_limit) values ('cofre', 'cofre', false, 26214400) on conflict do nothing;
create policy cofre_dono on storage.objects for all to authenticated using (bucket_id = 'cofre' and (storage.foldername(name))[1] = (select auth.uid())::text) with check (bucket_id = 'cofre' and (storage.foldername(name))[1] = (select auth.uid())::text);
