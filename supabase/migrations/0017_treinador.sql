-- Z's Performance – Seminário / treino com treinador (2026-12-04, pedido da Ana)
-- Nome de quem orientou o treino; vazio = treino normal. Permite filtrar no Diário.
alter table public.treinos_agility add column if not exists treinador text check (treinador is null or length(trim(treinador)) between 1 and 120);
