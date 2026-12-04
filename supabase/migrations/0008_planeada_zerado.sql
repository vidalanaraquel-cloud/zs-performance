-- Z's Performance – Mais ajustes da Ana às competições (2026-12-04)
-- 1) Novo estado "Planeada" (provas que pretende fazer, ex.: calendário do ano), antes de "Inscrita".
-- 2) Nova qualificação "Excelente Zerado".

alter table public.competicoes drop constraint if exists competicoes_estado_check;
alter table public.competicoes add constraint competicoes_estado_check check (estado in ('planeada','inscrita','realizada','cancelada','nao_foi'));
alter table public.competicoes alter column estado set default 'planeada';

alter table public.competicao_mangas drop constraint if exists competicao_mangas_qualificacao_check;
alter table public.competicao_mangas add constraint competicao_mangas_qualificacao_check check (qualificacao is null or qualificacao in ('excelente_zerado','excelente','muito_bom','bom','nao_classificado'));
