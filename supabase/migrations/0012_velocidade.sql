-- Z's Performance – Velocidade da manga (2026-12-04, pedido da Ana)
-- No grau 3 o TSP não é dado pelo juiz (vem do cão mais rápido); a Ana regista a velocidade (m/s) em vez do TSP.
-- A coluna tsp fica (sem uso na app) para não perder dados antigos.
alter table public.competicao_mangas add column if not exists velocidade numeric(5,2) check (velocidade is null or (velocidade >= 0 and velocidade < 100));
