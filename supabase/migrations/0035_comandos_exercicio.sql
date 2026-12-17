-- Z's Performance – Fichas do Agility: comando verbal de cada exercício (pedido da Ana, 2026-12-17).
-- {"todos": "Tátá"} = igual para os dois cães; {"<id do cão>": "…"} = um comando por cão. Só acrescenta a coluna.
alter table competencias add column if not exists comandos jsonb;
