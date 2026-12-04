-- Pedidos de acesso: quem entra pela 1ª vez escolhe a área e pede; um admin aprova ou recusa.
-- Pode rodar de novo sem problema (idempotente). Também está incluído no fim do schema.sql.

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
