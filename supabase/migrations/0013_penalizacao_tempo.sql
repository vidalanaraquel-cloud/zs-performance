-- Z's Performance – Penalização por excesso de tempo (2026-12-04, pedido da Ana)
-- Campo opcional em cada manga, escrito à mão; soma às faltas e recusas na penalização total.
alter table public.competicao_mangas add column if not exists penalizacao_tempo numeric(6,2) check (penalizacao_tempo is null or (penalizacao_tempo >= 0 and penalizacao_tempo < 1000));
