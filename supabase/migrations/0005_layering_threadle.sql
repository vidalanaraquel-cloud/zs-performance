-- Z's Performance – Ajustes da Ana (2026-12-04)
-- Técnica ganha "Layering"; "Thredle" passa a "Threadle" (os registos mantêm-se).

update public.competencias set nome = 'Threadle' where nome = 'Thredle';
insert into public.competencias (dono, pai_id, nome, ordem)
select t.dono, t.id, 'Layering', 8 from public.competencias t
where t.nome = 'Técnica' and t.pai_id is null and t.ativa
  and not exists (select 1 from public.competencias l where l.pai_id = t.id and l.nome = 'Layering');

-- Contas novas
create or replace function public.criar_arvore_treino(p_dono uuid)
returns void language plpgsql security invoker set search_path = public as $$
declare tecnica uuid; el uuid; saida uuid; nome_el text; i int;
begin
  tecnica := public.criar_opcao(p_dono, null, 'Técnica', 1);
  perform public.criar_opcao(p_dono, null, 'Grids', 2);
  perform public.criar_opcao(p_dono, null, 'Discriminação', 3, true);
  perform public.criar_opcao(p_dono, null, 'Mini Sequência', 4);
  perform public.criar_opcao(p_dono, null, 'Pista completa', 5);
  perform public.criar_opcao(p_dono, null, 'Motivação', 6);

  el := public.criar_opcao(p_dono, tecnica, 'Salto', 1);
  perform public.criar_opcao(p_dono, el, x.n, x.o::int) from unnest(array['Direcionais','Recortes','Backsides','Threadle']) with ordinality x(n, o);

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
  perform public.criar_opcao(p_dono, tecnica, 'Layering', 8);
end $$;
