-- Z's Performance – Provas com vários dias (2026-12-04, pedido da Ana)
-- Um fim de semana de provas (mesmo nome, organização e local) tem 2 ou 3 dias.
-- Cada dia continua a ser uma prova (com as suas mangas e o seu estado); "evento_id" junta os dias.
alter table public.competicoes add column if not exists evento_id uuid;
create index if not exists competicoes_evento_idx on public.competicoes(evento_id);
