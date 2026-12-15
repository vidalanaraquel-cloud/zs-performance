-- Z's Performance – Saúde: exames clínicos e peso na clínica (2026-12-15, pedido da Ana)
--
-- tipo 'exame'  Raio X, Ecografia, Análises… (uma linha por exame feito)
-- peso          opcional, em kg: pesa-se o cão na clínica; a app só mostra o último no perfil do cão

alter table public.saude_registos drop constraint if exists saude_registos_tipo_check;
alter table public.saude_registos add constraint saude_registos_tipo_check
  check (tipo in ('vacina','desparasitacao','exame','fisioterapia','outro'));

alter table public.saude_registos add column if not exists peso numeric(5,2)
  check (peso is null or (peso > 0 and peso < 150));
