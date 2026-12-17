-- Z's Performance – Fichas do Agility: uma linha da Ana em cada exercício com o seu critério
-- (ex.: "Passarela: 2 patas fora, espera o OK"). Pedido da Ana, 2026-12-17. Só acrescenta uma coluna.
alter table competencias add column if not exists criterio text;
