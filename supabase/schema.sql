-- =====================================================================
-- Sistema de Orçamento — esquema do banco (Supabase / Postgres)
-- Rode este arquivo inteiro no Supabase: SQL Editor → New query → Run.
-- Pode rodar de novo sem perder dados (é idempotente).
-- =====================================================================

-- ---------- Configuração ----------
create table if not exists public.config (
  chave text primary key,
  valor text not null
);
-- Domínio de e-mail autorizado a entrar e e-mails que nascem como admin.
-- AJUSTE AQUI antes de rodar, se necessário.
insert into public.config (chave, valor) values
  ('dominio_permitido', 'meliuz.com.br'),
  ('admins_iniciais',  'seu.email@meliuz.com.br')
on conflict (chave) do nothing;

-- ---------- Áreas ----------
create table if not exists public.areas (
  id    text primary key,          -- slug: 'design', 'dados-engenharia-cyber'…
  nome  text not null unique,
  ativa boolean not null default true
);
insert into public.areas (id, nome) values
  ('folks','FOLKS'),
  ('juridico-grc','JURIDICO/GRC'),
  ('dados-engenharia-cyber','DADOS/ENGENHARIA/CYBER'),
  ('mission-control-pf-cs','MISSION CONTROL/PF/CS'),
  ('produto','PRODUTO'),
  ('performance-pm-crm','PERFORMANCE/PM/CRM'),
  ('design','DESIGN'),
  ('ri','RI'),
  ('comercial','COMERCIAL'),
  ('diretoria','DIRETORIA'),
  ('bitcoin','BITCOIN'),
  ('dir-financeira','DIR. FINANCEIRA'),
  ('estrategia','ESTRATEGIA'),
  ('operacoes','OPERAÇÕES')
on conflict (id) do nothing;

-- Centro de custo → área (aba PARAMETROS)
create table if not exists public.centros_custo (
  codigo  text primary key,
  nome    text,
  area_id text references public.areas(id) on update cascade
);

-- ---------- Perfis de usuário ----------
create table if not exists public.perfis (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  email      text not null unique,
  nome       text,
  papel      text not null default 'pendente' check (papel in ('pendente','area','admin')),
  area_id    text references public.areas(id) on update cascade,
  criado_em  timestamptz not null default now()
);

-- Pré-cadastro: o admin informa e-mail + área antes da pessoa entrar pela 1ª vez
create table if not exists public.convites (
  email     text primary key,
  papel     text not null default 'area' check (papel in ('area','admin')),
  area_id   text references public.areas(id) on update cascade,
  criado_em timestamptz not null default now()
);

-- Cria o perfil no primeiro login e bloqueia e-mails de fora do domínio.
create or replace function public.novo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
declare dom text; adms text; cv convites%rowtype;
begin
  select valor into dom  from config where chave = 'dominio_permitido';
  select valor into adms from config where chave = 'admins_iniciais';
  if dom is not null and dom <> '' and lower(new.email) not like '%@' || lower(dom) then
    raise exception 'E-mail fora do domínio permitido (%).', dom;
  end if;
  select * into cv from convites where email = lower(new.email);
  insert into perfis (user_id, email, nome, papel, area_id)
  values (new.id, lower(new.email),
          coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email,'@',1)),
          case when lower(new.email) = any(string_to_array(lower(replace(coalesce(adms,''),' ','')), ',')) then 'admin'
               when cv.email is not null then cv.papel else 'pendente' end,
          cv.area_id)
  on conflict (user_id) do nothing;
  return new;
end $$;
drop trigger if exists trg_novo_usuario on auth.users;
create trigger trg_novo_usuario after insert on auth.users
  for each row execute function public.novo_usuario();

-- Funções de apoio às permissões
create or replace function public.eh_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfis where user_id = auth.uid() and papel = 'admin');
$$;
create or replace function public.minha_area() returns text
language sql stable security definer set search_path = public as $$
  select area_id from perfis where user_id = auth.uid() and papel = 'area';
$$;

-- ---------- Anos / períodos ----------
create table if not exists public.anos (
  ano    int primary key,
  aberto boolean not null default true   -- false = áreas só leem, não editam
);
insert into public.anos (ano, aberto) values (2026, true), (2027, true)
on conflict (ano) do nothing;

-- ---------- Orçamento (substitui a aba ORCADO) ----------
create table if not exists public.orcamento (
  id             bigint generated always as identity primary key,
  ano            int  not null references public.anos(ano),
  area_id        text not null references public.areas(id) on update cascade,
  departamento   text,
  bloco          text not null default 'META' check (bloco in ('META','NÃO META')),
  classificacao  text not null default 'Outros',
  conta          text,
  descricao_conta text,
  fornecedor     text,
  item           text,
  m1 numeric(14,2) not null default 0, m2 numeric(14,2) not null default 0,
  m3 numeric(14,2) not null default 0, m4 numeric(14,2) not null default 0,
  m5 numeric(14,2) not null default 0, m6 numeric(14,2) not null default 0,
  m7 numeric(14,2) not null default 0, m8 numeric(14,2) not null default 0,
  m9 numeric(14,2) not null default 0, m10 numeric(14,2) not null default 0,
  m11 numeric(14,2) not null default 0, m12 numeric(14,2) not null default 0,
  observacao     text,
  atualizado_por uuid default auth.uid(),
  atualizado_em  timestamptz not null default now()
);
create index if not exists orcamento_area_ano on public.orcamento (area_id, ano);

create or replace function public.carimbo() returns trigger language plpgsql as $$
begin new.atualizado_em := now(); new.atualizado_por := auth.uid(); return new; end $$;
drop trigger if exists trg_orc_carimbo on public.orcamento;
create trigger trg_orc_carimbo before insert or update on public.orcamento
  for each row execute function public.carimbo();

-- ---------- Lançamentos do razão (substitui a aba BASE) ----------
create table if not exists public.lancamentos (
  id              bigint generated always as identity primary key,
  ano             int  not null,
  mes             int  not null check (mes between 1 and 12),
  data            date,
  numero          text,
  lote            text,
  conta           text,          -- conta contábil
  nome_conta      text,
  valor           numeric(16,2) not null default 0,
  historico       text,
  fornecedor      text,          -- fornecedor ajustado
  centro_custo    text,
  nome_centro     text,
  tipo            text,          -- B/DRE
  classificacao_gerencial text,
  -- classificação usada no acompanhamento (editável pelo admin = "ajuste manual")
  area_id         text references public.areas(id) on update cascade,  -- null = excluído / não alocado
  area_original   text,
  bloco           text,
  classificacao   text,
  conta_final     text,
  ajustado        boolean not null default false,
  ajustado_por    uuid,
  ajustado_em     timestamptz
);
create index if not exists lanc_area_ano_mes on public.lancamentos (area_id, ano, mes);

-- Realizado agregado (respeita as permissões de quem consulta)
create or replace view public.realizado_mensal with (security_invoker = true) as
select ano, mes, area_id, coalesce(bloco,'META') as bloco,
       coalesce(nullif(trim(classificacao),''),'Outros') as classificacao,
       conta_final as conta, coalesce(fornecedor,'(sem fornecedor)') as fornecedor,
       sum(valor)::numeric(16,2) as valor
from public.lancamentos
where area_id is not null and tipo = 'DRE'
group by 1,2,3,4,5,6,7;

-- ---------- Comentários / justificativas ----------
create table if not exists public.comentarios (
  id            bigint generated always as identity primary key,
  area_id       text not null references public.areas(id) on update cascade,
  ano           int  not null,
  mes           int  check (mes between 1 and 12),
  classificacao text,
  texto         text not null check (length(texto) between 1 and 4000),
  autor         uuid not null default auth.uid(),
  criado_em     timestamptz not null default now()
);

-- ---------- Histórico de alterações (auditoria) ----------
create table if not exists public.historico (
  id        bigint generated always as identity primary key,
  tabela    text not null,
  registro  bigint,
  acao      text not null,
  area_id   text,
  antes     jsonb,
  depois    jsonb,
  usuario   uuid default auth.uid(),
  quando    timestamptz not null default now()
);
create or replace function public.auditar() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('app.importando', true), '') = 'sim' then
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;
  if tg_op = 'INSERT' then
    insert into historico (tabela, registro, acao, area_id, antes, depois) values (tg_table_name, new.id, tg_op, new.area_id, null, to_jsonb(new));
    return new;
  elsif tg_op = 'UPDATE' then
    insert into historico (tabela, registro, acao, area_id, antes, depois) values (tg_table_name, new.id, tg_op, new.area_id, to_jsonb(old), to_jsonb(new));
    return new;
  else
    insert into historico (tabela, registro, acao, area_id, antes, depois) values (tg_table_name, old.id, tg_op, old.area_id, to_jsonb(old), null);
    return old;
  end if;
end $$;
drop trigger if exists trg_orc_hist on public.orcamento;
create trigger trg_orc_hist after insert or update or delete on public.orcamento
  for each row execute function public.auditar();
drop trigger if exists trg_lanc_hist on public.lancamentos;
create trigger trg_lanc_hist after update on public.lancamentos
  for each row execute function public.auditar();

-- =====================================================================
-- PERMISSÕES (Row Level Security)
--   admin: lê e edita tudo
--   area : lê só a própria área; edita orçamento da própria área se o ano estiver aberto
--   pendente: não lê nada
-- =====================================================================
alter table public.config        enable row level security;
alter table public.areas         enable row level security;
alter table public.centros_custo enable row level security;
alter table public.perfis        enable row level security;
alter table public.convites      enable row level security;
alter table public.anos          enable row level security;
alter table public.orcamento     enable row level security;
alter table public.lancamentos   enable row level security;
alter table public.comentarios   enable row level security;
alter table public.historico     enable row level security;

do $$ declare r record; begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public' loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

create policy cfg_admin on public.config for all using (eh_admin()) with check (eh_admin());

create policy areas_ler on public.areas for select using (eh_admin() or id = minha_area());
create policy areas_admin on public.areas for all using (eh_admin()) with check (eh_admin());

create policy cc_admin on public.centros_custo for all using (eh_admin()) with check (eh_admin());

create policy perfis_eu on public.perfis for select using (user_id = auth.uid() or eh_admin());
create policy perfis_admin on public.perfis for update using (eh_admin()) with check (eh_admin());
create policy perfis_admin_del on public.perfis for delete using (eh_admin());
create policy convites_admin on public.convites for all using (eh_admin()) with check (eh_admin());

create policy anos_ler on public.anos for select using (auth.uid() is not null);
create policy anos_admin on public.anos for all using (eh_admin()) with check (eh_admin());

create policy orc_ler on public.orcamento for select using (eh_admin() or area_id = minha_area());
create policy orc_inserir on public.orcamento for insert with check (
  eh_admin() or (area_id = minha_area() and exists (select 1 from anos a where a.ano = orcamento.ano and a.aberto)));
create policy orc_editar on public.orcamento for update
  using (eh_admin() or (area_id = minha_area() and exists (select 1 from anos a where a.ano = orcamento.ano and a.aberto)))
  with check (eh_admin() or (area_id = minha_area() and exists (select 1 from anos a where a.ano = orcamento.ano and a.aberto)));
create policy orc_apagar on public.orcamento for delete
  using (eh_admin() or (area_id = minha_area() and exists (select 1 from anos a where a.ano = orcamento.ano and a.aberto)));

create policy lanc_ler on public.lancamentos for select using (eh_admin() or area_id = minha_area());
create policy lanc_admin on public.lancamentos for all using (eh_admin()) with check (eh_admin());

create policy com_ler on public.comentarios for select using (eh_admin() or area_id = minha_area());
create policy com_criar on public.comentarios for insert with check (autor = auth.uid() and (eh_admin() or area_id = minha_area()));
create policy com_apagar on public.comentarios for delete using (autor = auth.uid() or eh_admin());

create policy hist_ler on public.historico for select using (eh_admin() or area_id = minha_area());

-- Nomes dos autores para quem é da mesma área (sem expor a tabela perfis inteira)
create or replace function public.nomes_usuarios(ids uuid[]) returns table(user_id uuid, nome text)
language sql stable security definer set search_path = public as $$
  select p.user_id, p.nome from perfis p
  where p.user_id = any(ids) and (eh_admin() or minha_area() is not null);
$$;

-- ---------- Importação em lote (só admin) ----------
-- Substitui os lançamentos de um ano inteiro de uma vez, sem gerar histórico linha a linha.
create or replace function public.importar_lancamentos(p_ano int, p_linhas jsonb, p_limpar boolean)
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not eh_admin() then raise exception 'Apenas administradores podem importar.'; end if;
  perform set_config('app.importando', 'sim', true);
  if p_limpar then delete from lancamentos where ano = p_ano; end if;
  insert into lancamentos (ano, mes, data, numero, lote, conta, nome_conta, valor, historico, fornecedor,
                           centro_custo, nome_centro, tipo, classificacao_gerencial,
                           area_id, area_original, bloco, classificacao, conta_final)
  select p_ano, (x->>'mes')::int, nullif(x->>'data','')::date, x->>'numero', x->>'lote', x->>'conta', x->>'nome_conta',
         coalesce((x->>'valor')::numeric,0), x->>'historico', x->>'fornecedor', x->>'centro_custo', x->>'nome_centro',
         x->>'tipo', x->>'classificacao_gerencial',
         (select id from areas where upper(nome) = upper(x->>'area') or id = x->>'area' limit 1),
         x->>'area', x->>'bloco', x->>'classificacao', x->>'conta_final'
  from jsonb_array_elements(p_linhas) x;
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function public.importar_orcamento(p_ano int, p_linhas jsonb, p_limpar boolean)
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not eh_admin() then raise exception 'Apenas administradores podem importar.'; end if;
  perform set_config('app.importando', 'sim', true);
  insert into anos (ano) values (p_ano) on conflict do nothing;
  if p_limpar then delete from orcamento where ano = p_ano; end if;
  insert into orcamento (ano, area_id, departamento, bloco, classificacao, conta, descricao_conta, fornecedor, item,
                         m1,m2,m3,m4,m5,m6,m7,m8,m9,m10,m11,m12)
  select p_ano, a.id, x->>'departamento',
         case when upper(coalesce(x->>'bloco','')) like 'N%' then 'NÃO META' else 'META' end,
         coalesce(nullif(trim(x->>'classificacao'),''),'Outros'), x->>'conta', x->>'descricao_conta', x->>'fornecedor', x->>'item',
         coalesce((x->'m'->>0)::numeric,0), coalesce((x->'m'->>1)::numeric,0), coalesce((x->'m'->>2)::numeric,0),
         coalesce((x->'m'->>3)::numeric,0), coalesce((x->'m'->>4)::numeric,0), coalesce((x->'m'->>5)::numeric,0),
         coalesce((x->'m'->>6)::numeric,0), coalesce((x->'m'->>7)::numeric,0), coalesce((x->'m'->>8)::numeric,0),
         coalesce((x->'m'->>9)::numeric,0), coalesce((x->'m'->>10)::numeric,0), coalesce((x->'m'->>11)::numeric,0)
  from jsonb_array_elements(p_linhas) x
  join areas a on upper(a.nome) = upper(x->>'area') or a.id = x->>'area';
  get diagnostics n = row_count;
  return n;
end $$;

-- Acesso explícito à API (funciona mesmo com "Conceder acesso automaticamente" desligado).
-- Quem pode ver/editar o quê continua decidido pelas regras (RLS) acima.
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
revoke all on all tables in schema public from anon;

grant execute on function public.importar_lancamentos(int, jsonb, boolean) to authenticated;
grant execute on function public.importar_orcamento(int, jsonb, boolean) to authenticated;
grant execute on function public.nomes_usuarios(uuid[]) to authenticated;
grant select on public.realizado_mensal to authenticated;

-- =====================================================================

create table if not exists public.solicitacoes (
  id           bigint generated always as identity primary key,
  user_id      uuid not null references public.perfis(user_id) on delete cascade,
  email        text not null,
  nome         text,
  area_id      text not null references public.areas(id) on update cascade,
  motivo       text check (length(motivo) <= 1000),
  status       text not null default 'pendente' check (status in ('pendente','aprovada','recusada')),
  criado_em    timestamptz not null default now(),
  decidido_por uuid,
  decidido_em  timestamptz,
  observacao   text check (length(observacao) <= 1000)
);
create unique index if not exists solic_uma_pendente on public.solicitacoes (user_id) where status = 'pendente';
alter table public.solicitacoes enable row level security;
drop policy if exists solic_ler on public.solicitacoes;
create policy solic_ler on public.solicitacoes for select using (user_id = auth.uid() or eh_admin());
-- Ninguém grava direto na tabela: só pelas funções abaixo.
revoke all on public.solicitacoes from anon, authenticated;
grant select on public.solicitacoes to authenticated;

-- Lista de áreas para quem ainda não tem acesso escolher (só id e nome)
create or replace function public.areas_disponiveis() returns table(id text, nome text)
language sql stable security definer set search_path = public as $$
  select a.id, a.nome from areas a where a.ativa and auth.uid() is not null order by a.nome;
$$;

-- A pessoa pede acesso a uma área (se já tem pedido aberto, ele é atualizado)
create or replace function public.pedir_acesso(p_area text, p_motivo text) returns bigint
language plpgsql security definer set search_path = public as $$
declare eu perfis%rowtype; v_id bigint;
begin
  select * into eu from perfis where user_id = auth.uid();
  if eu.user_id is null then raise exception 'Faça login para pedir acesso.'; end if;
  if eu.papel <> 'pendente' then raise exception 'Você já tem acesso liberado.'; end if;
  if not exists (select 1 from areas where id = p_area and ativa) then raise exception 'Área inválida.'; end if;
  update solicitacoes set area_id = p_area, motivo = nullif(trim(p_motivo), ''), criado_em = now()
   where user_id = eu.user_id and status = 'pendente' returning id into v_id;
  if v_id is null then
    insert into solicitacoes (user_id, email, nome, area_id, motivo)
    values (eu.user_id, eu.email, eu.nome, p_area, nullif(trim(p_motivo), '')) returning id into v_id;
  end if;
  return v_id;
end $$;

-- O admin aprova (podendo trocar a área) ou recusa um pedido
create or replace function public.decidir_solicitacao(p_id bigint, p_aprovar boolean, p_area text default null, p_obs text default null)
returns void language plpgsql security definer set search_path = public as $$
declare s solicitacoes%rowtype; v_area text;
begin
  if not eh_admin() then raise exception 'Apenas administradores podem aprovar pedidos.'; end if;
  select * into s from solicitacoes where id = p_id for update;
  if s.id is null then raise exception 'Pedido não encontrado.'; end if;
  if s.status <> 'pendente' then raise exception 'Esse pedido já foi decidido.'; end if;
  v_area := coalesce(nullif(p_area, ''), s.area_id);
  if p_aprovar then
    if not exists (select 1 from areas where id = v_area) then raise exception 'Área inválida.'; end if;
    update perfis set papel = 'area', area_id = v_area where user_id = s.user_id and papel = 'pendente';
  end if;
  update solicitacoes
     set status = case when p_aprovar then 'aprovada' else 'recusada' end,
         area_id = v_area, decidido_por = auth.uid(), decidido_em = now(), observacao = nullif(trim(p_obs), '')
   where id = p_id;
end $$;

revoke execute on function public.areas_disponiveis() from public, anon;
revoke execute on function public.pedir_acesso(text, text) from public, anon;
revoke execute on function public.decidir_solicitacao(bigint, boolean, text, text) from public, anon;
grant execute on function public.areas_disponiveis() to authenticated;
grant execute on function public.pedir_acesso(text, text) to authenticated;
grant execute on function public.decidir_solicitacao(bigint, boolean, text, text) to authenticated;
