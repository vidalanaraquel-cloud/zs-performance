-- Z's Performance – Saúde: despesa enviada para o seguro (2026-12-28, pedido da Ana)
--
-- seguro = true  a despesa desta ida à clínica/veterinário foi enviada para o seguro.
--                Só um quadradinho no registo; a contagem aparece no PDF, em Saúde.
alter table public.saude_registos add column if not exists seguro boolean not null default false;
