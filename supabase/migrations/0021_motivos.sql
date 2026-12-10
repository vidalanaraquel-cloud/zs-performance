-- Z's Performance – Motivos de um toque (2026-12-10, pedido da Ana)
-- motivo_tipo: porque é que não se treinou ('tempo', 'cansado', 'sem_tempo', 'sem_local', 'outro').
--  - num treino/Grids/Fitness CANCELADO: o motivo do cancelamento;
--  - num DESCANSO (treinos_agility categoria 'descanso'): preenchido = descanso forçado; vazio = descanso planeado.
-- O texto livre (quando é "Outro" ou se quiser explicar) continua em observacoes / motivo / nota.
alter table public.treinos_agility add column if not exists motivo_tipo text;
alter table public.sessoes_fitness add column if not exists motivo_tipo text;
alter table public.treinos_grids add column if not exists motivo_tipo text;
