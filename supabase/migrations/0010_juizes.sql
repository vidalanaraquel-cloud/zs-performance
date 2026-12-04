-- Z's Performance – Juiz ou juízes da prova (2026-12-04, pedido da Ana)
-- Guardados em cada data da prova; nas mangas escolhe-se o juiz a partir desta lista.
alter table public.competicoes add column if not exists juizes text[];
