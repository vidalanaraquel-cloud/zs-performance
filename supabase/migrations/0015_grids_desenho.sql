-- Grids: esquema desenhado (viragens, serpentina, IN…): elementos com posição/ângulo e o caminho do cão
alter table public.grids_exercicios add column if not exists desenho jsonb;
