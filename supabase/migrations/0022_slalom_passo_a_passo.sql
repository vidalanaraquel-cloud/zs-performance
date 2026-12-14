-- Z's Performance – Slalom passo a passo (2026-12-14, pedido da Ana)
-- Método da Susan Garrett: 2 varas → 4 varas → 6 varas → 6 + 2 varas (saídas) → 6 + 6 varas → 12 varas.
-- Antes as etapas estavam dentro de Slalom › Entradas; passam para Slalom › Passo a passo
-- e Entradas / Saídas voltam a ser escolhas diretas. Os treinos antigos ficam com a etapa certa.
do $$
declare r record; v_passo uuid;
begin
  for r in
    select s.id as slalom_id, s.dono, e.id as entradas_id
    from competencias s join competencias e on e.pai_id = s.id and e.nome = 'Entradas' and e.ativa
    where s.nome = 'Slalom' and s.ativa
  loop
    if exists (select 1 from competencias where pai_id = r.slalom_id and nome = 'Passo a passo') then continue; end if;
    insert into competencias (dono, nome, ordem, pai_id) values (r.dono, 'Passo a passo', 0, r.slalom_id) returning id into v_passo;
    -- Treinos que tinham Entradas + uma etapa: a linha "Entradas" passa a "Passo a passo"
    update treino_competencias tc set competencia_id = v_passo
    where tc.competencia_id = r.entradas_id
      and exists (select 1 from treino_competencias t2 join competencias c on c.id = t2.competencia_id
                  where t2.treino_id = tc.treino_id and c.pai_id = r.entradas_id);
    update competencias set
      pai_id = v_passo,
      nome = case nome when '2x2' then '2 varas' when '2x2 + 2x2' then '4 varas' when '4 + 2' then '6 varas' when '6 + 6' then '6 + 6 varas' else nome end,
      ordem = case nome when '2x2' then 1 when '2x2 + 2x2' then 2 when '4 + 2' then 3 when '6 + 6' then 5 else ordem end,
      atualizado_em = now()
    where pai_id = r.entradas_id;
    insert into competencias (dono, nome, ordem, pai_id) values (r.dono, '6 + 2 varas', 4, v_passo), (r.dono, '12 varas', 6, v_passo);
  end loop;
end $$;
