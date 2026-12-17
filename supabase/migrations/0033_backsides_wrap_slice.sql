-- Z's Performance – Salto › Backsides com 2 balões: Wrap · Slice (2026-12-17, pedido da Ana)
-- Treinos antigos com "Backsides" continuam a contar no Salto. Só insere (não apaga nada).
-- Cão jovem (menos de 18 meses) não recebe "Slice" nas sugestões (regra no código).
insert into competencias (dono, nome, ordem, pai_id)
select c.dono, x.nome, x.ordem, c.id
from competencias c
join competencias s on s.id = c.pai_id and s.nome = 'Salto' and s.ativa
cross join (values ('Wrap', 1), ('Slice', 2)) as x(nome, ordem)
where c.nome = 'Backsides' and c.ativa
  and not exists (select 1 from competencias f where f.pai_id = c.id and f.nome = x.nome);
