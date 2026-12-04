-- Z's Performance – Nova estrutura da sessão (2026-12-04, pedido da Ana)
-- 1) Cada sessão é Treino, Descanso ou Trilho (km + se nadou).
-- 2) As escolhas passam a ser uma árvore de qualquer profundidade:
--    tipo de treino › elemento › trabalho › competência (ex.: Técnica › Passarela › Trabalho de saída › Muro).
--    "com_texto" mostra uma linha para escrever (guardada na nota da escolha).
-- 3) A lista antiga é substituída pela nova (fica desativada, não apagada); o único treino existente foi passado para a nova lista.

alter table public.treinos_agility add column if not exists categoria text not null default 'treino' check (categoria in ('treino','descanso','trilho'));
alter table public.treinos_agility add column if not exists km numeric(5,1) check (km is null or (km >= 0 and km <= 200));
alter table public.treinos_agility add column if not exists nadou boolean;
alter table public.competencias add column if not exists com_texto boolean not null default false;

-- A opção "mãe" pode estar a qualquer nível, mas tem de ser do mesmo dono
create or replace function public.validar_competencia_pai()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  if new.pai_id is not null then
    if new.pai_id = new.id or not exists (select 1 from public.competencias p where p.id = new.pai_id and p.dono = new.dono) then
      raise exception 'Opção principal inválida';
    end if;
  end if;
  return new;
end $$;

-- Cria uma opção e devolve o seu id (uso interno)
create or replace function public.criar_opcao(p_dono uuid, p_pai uuid, p_nome text, p_ordem int, p_texto boolean default false)
returns uuid language plpgsql security definer set search_path = public as $$
declare novo uuid;
begin
  insert into public.competencias (dono, pai_id, nome, ordem, com_texto) values (p_dono, p_pai, p_nome, p_ordem, p_texto) returning id into novo;
  return novo;
end $$;
alter function public.criar_opcao(uuid, uuid, text, int, boolean) security invoker; -- só corre com as permissões de quem chama

-- A estrutura da Ana
create or replace function public.criar_arvore_treino(p_dono uuid)
returns void language plpgsql security definer set search_path = public as $$
declare tecnica uuid; el uuid; saida uuid; nome_el text; i int;
begin
  tecnica := public.criar_opcao(p_dono, null, 'Técnica', 1);
  perform public.criar_opcao(p_dono, null, 'Grids', 2);
  perform public.criar_opcao(p_dono, null, 'Discriminação', 3, true);
  perform public.criar_opcao(p_dono, null, 'Mini Sequência', 4);
  perform public.criar_opcao(p_dono, null, 'Pista completa', 5);
  perform public.criar_opcao(p_dono, null, 'Motivação', 6);

  el := public.criar_opcao(p_dono, tecnica, 'Salto', 1);
  perform public.criar_opcao(p_dono, el, x.n, x.o::int) from unnest(array['Direcionais','Recortes','Backsides','Thredle']) with ordinality x(n, o);

  i := 2;
  foreach nome_el in array array['Passarela','Paliçada'] loop
    el := public.criar_opcao(p_dono, tecnica, nome_el, i);
    perform public.criar_opcao(p_dono, el, 'Trabalho de entrada', 1);
    saida := public.criar_opcao(p_dono, el, 'Trabalho de saída', 2, true);
    perform public.criar_opcao(p_dono, saida, x.n, x.o::int) from unnest(array[
      'Direcionais','Slalom','Túnel','Saltos em diversas abordagens','Muro','Pneu','Comprimento','Discriminações'
    ]) with ordinality x(n, o);
    i := i + 1;
  end loop;

  el := public.criar_opcao(p_dono, tecnica, 'Balancé', 4);
  perform public.criar_opcao(p_dono, el, x.n, x.o::int) from unnest(array['Independência','Confiança']) with ordinality x(n, o);
  el := public.criar_opcao(p_dono, tecnica, 'Slalom', 5);
  perform public.criar_opcao(p_dono, el, x.n, x.o::int) from unnest(array['Saídas','Entradas']) with ordinality x(n, o);
  el := public.criar_opcao(p_dono, tecnica, 'Túnel', 6);
  perform public.criar_opcao(p_dono, el, 'Direcionais', 1);
  el := public.criar_opcao(p_dono, tecnica, 'Softs', 7);
  perform public.criar_opcao(p_dono, el, x.n, x.o::int) from unnest(array['Muro','Comprimento','Pneu']) with ordinality x(n, o);
end $$;
alter function public.criar_arvore_treino(uuid) security invoker;

-- Contas novas recebem a estrutura nova
create or replace function public.criar_competencias_iniciais(p_dono uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.competencias where dono = p_dono) then
    return;
  end if;
  perform public.criar_arvore_treino(p_dono);
end $$;

-- Trocar a lista antiga pela nova nas contas existentes
do $$
declare u uuid; antigas uuid[]; tecnica uuid; slalom_novo uuid; motivacao uuid;
begin
  for u in select distinct dono from public.competencias where not exists (
      select 1 from public.competencias t where t.dono = competencias.dono and t.nome = 'Técnica' and t.pai_id is null) loop
    select array_agg(id) into antigas from public.competencias where dono = u;
    perform public.criar_arvore_treino(u);
    select id into tecnica from public.competencias where dono = u and nome = 'Técnica' and pai_id is null;
    select id into slalom_novo from public.competencias where dono = u and nome = 'Slalom' and pai_id = tecnica;
    select id into motivacao from public.competencias where dono = u and nome = 'Motivação' and pai_id is null;
    -- Slalom antigo → Técnica › Slalom
    insert into public.treino_competencias (dono, treino_id, competencia_id)
      select distinct tc.dono, tc.treino_id, tecnica from public.treino_competencias tc join public.competencias c on c.id = tc.competencia_id
      where c.id = any(antigas) and c.nome = 'Slalom'
      on conflict (treino_id, competencia_id) do nothing;
    update public.treino_competencias tc set competencia_id = slalom_novo from public.competencias c
      where c.id = tc.competencia_id and c.id = any(antigas) and c.nome = 'Slalom';
    -- Motivação e foco → Motivação
    update public.treino_competencias tc set competencia_id = motivacao from public.competencias c
      where c.id = tc.competencia_id and c.id = any(antigas) and c.nome = 'Motivação e foco';
    -- A lista antiga fica desativada (escondida dos formulários, não apagada)
    update public.competencias set ativa = false where id = any(antigas);
  end loop;
end $$;
