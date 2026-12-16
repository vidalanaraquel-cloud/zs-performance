-- Código de cada ficha de Fitness (F1, T1, P1, M1…): grupo pelo que fica quieto + número
alter table public.fitness_exercicios add column if not exists codigo text;
