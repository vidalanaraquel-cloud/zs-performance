-- Z's Performance – Balancé › Confiança com 3 balões (2026-12-16, pedido da Ana)
-- Só subida · Só descida · Meio / meio. Treinos antigos com "Confiança" continuam a contar no Balancé.
-- Só insere (não apaga nada).
insert into competencias (dono, nome, ordem, pai_id)
select c.dono, x.nome, x.ordem, c.id
from competencias c
join competencias b on b.id = c.pai_id and b.nome = 'Balancé' and b.ativa
cross join (values ('Só subida', 1), ('Só descida', 2), ('Meio / meio', 3)) as x(nome, ordem)
where c.nome = 'Confiança' and c.ativa
  and not exists (select 1 from competencias f where f.pai_id = c.id and f.nome = x.nome);
