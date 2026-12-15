-- Z's Performance – Saúde: marcar a próxima vez (2026-12-15, pedido da Ana)
--
-- planeado = true  é uma vez MARCADA (ex.: fisio na clínica dia 18), ainda não feita.
--                  Não conta nas contagens; dá aviso na A Team; "✓ Feito" passa-a a false.
alter table public.saude_registos add column if not exists planeado boolean not null default false;
