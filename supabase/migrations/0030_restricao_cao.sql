-- "Não treinar" no Fitness (indicação do veterinário): partes do corpo a evitar e até quando.
-- Até essa data as sugestões e o aviso "Precisa de treinar" saltam essas partes.
alter table public.caes add column if not exists restricao_zonas text[];
alter table public.caes add column if not exists restricao_ate date;
alter table public.caes add column if not exists restricao_motivo text;
