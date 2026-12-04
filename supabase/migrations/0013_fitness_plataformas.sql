-- Z's Performance – Fitness: plataformas usadas em cada exercício (2026-12-04, pedido da Ana)
-- Cada utilizador tem a sua lista de plataformas (editável na app). Em cada exercício de uma sessão
-- guarda-se quais foram usadas (para análise futura). A lista da Ana é posta só na conta dela.
create table if not exists public.fitness_plataformas (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome text not null check (length(trim(nome)) > 0),
  ordem int not null default 0,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);
create index if not exists fitness_plataformas_dono_idx on public.fitness_plataformas(dono, ordem);

alter table public.fitness_plataformas enable row level security;
create policy "dono_ver" on public.fitness_plataformas for select to authenticated using (dono = (select auth.uid()));
create policy "dono_criar" on public.fitness_plataformas for insert to authenticated with check (dono = (select auth.uid()));
create policy "dono_editar" on public.fitness_plataformas for update to authenticated using (dono = (select auth.uid())) with check (dono = (select auth.uid()));
create policy "dono_apagar" on public.fitness_plataformas for delete to authenticated using (dono = (select auth.uid()));
grant select, insert, update, delete on public.fitness_plataformas to authenticated;

alter table public.sessao_fitness_linhas add column if not exists plataforma_ids uuid[] not null default '{}';
