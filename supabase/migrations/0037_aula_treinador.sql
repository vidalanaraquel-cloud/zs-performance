-- Z's Performance – Aulas com treinador: duração e quanto se pagou (2026-12-29, pedido da Ana)
--
-- A Ana paga à aula: um valor só, pelos dois cães. Cada cão tem o seu registo, por isso os dois guardam o MESMO valor
-- e a app conta uma vez por aula (mesmo dia + mesmo treinador). Assim, apagar o treino de um cão não perde o pagamento.
-- aula_min    minutos da aula toda (duracao_min continua a ser o tempo de cada cão)
-- aula_valor  euros pagos pela aula toda; vazio = não apontado
alter table public.treinos_agility
  add column if not exists aula_min integer check (aula_min is null or aula_min between 1 and 1440),
  add column if not exists aula_valor numeric(8,2) check (aula_valor is null or aula_valor >= 0);
