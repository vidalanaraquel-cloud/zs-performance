-- Estrela nas provas planeadas: as que a Ana vai mesmo fazer ou são muito importantes (15/12)
alter table public.competicoes add column if not exists importante boolean not null default false;
