-- Z's Performance – X no aviso "sem Fitness" da A Team (2026-12-14, pedido da Ana)
-- Guarda a data do último Fitness do cão (ou 'nunca') quando a Ana fecha o aviso.
-- O aviso volta à A Team quando o cão fizer Fitness e voltar a ficar 5 dias sem treinar.
alter table public.caes add column if not exists aviso_fitness_visto text;
