-- Z's Performance – Aviso de descanso depois de uma prova (2026-12-09, pedido da Ana)
-- Fica "true" quando a Ana já respondeu ao aviso (marcou descanso ou disse que não), para não voltar a aparecer.
alter table public.competicoes add column if not exists descanso_decidido boolean not null default false;
