-- Z's Performance – Aulas com treinador de antes da app (2026-12-29, folha da Ana)
--
-- Só o dia, o treinador, a duração e o valor. Ficam fora dos treinos dos cães de propósito: como treinos, a app
-- passava a contar desde maio e os dias de descanso e os balanços da Evolução ficavam errados.
create table if not exists public.aulas_antigas (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references auth.users (id) on delete cascade,
  data date not null,
  treinador text not null check (length(trim(treinador)) between 1 and 120),
  aula_min integer check (aula_min is null or aula_min between 1 and 1440),
  aula_valor numeric(8,2) check (aula_valor is null or aula_valor >= 0),
  criado_em timestamptz not null default now(),
  unique (dono, data, treinador)
);
alter table public.aulas_antigas enable row level security;
drop policy if exists "aulas_antigas do dono" on public.aulas_antigas;
create policy "aulas_antigas do dono" on public.aulas_antigas for all to authenticated
  using (dono = (select auth.uid())) with check (dono = (select auth.uid()));
revoke all on public.aulas_antigas from anon;
grant select, insert, update, delete on public.aulas_antigas to authenticated;
