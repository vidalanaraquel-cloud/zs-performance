-- Z's Performance – Ajustes da Ana às competições (2026-12-04)
-- 1) Novo estado da prova: "Não fui" (nao_foi), além de Inscrita, Realizada e Cancelada.
-- 2) Manga "Outra": dizer se é de Agility ou de Jumping (coluna outra_de).
-- Os tipos de prova são texto livre, por isso a nova lista não mexe na base de dados.

alter table public.competicoes drop constraint if exists competicoes_estado_check;
alter table public.competicoes add constraint competicoes_estado_check check (estado in ('inscrita','realizada','cancelada','nao_foi'));

alter table public.competicao_mangas add column if not exists outra_de text check (outra_de is null or outra_de in ('agility','jumping'));
