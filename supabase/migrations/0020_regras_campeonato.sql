-- Z's Performance – Regras do campeonato (2026-12-10, pedido da Ana)
-- Os números das regras (subida de grau, critérios do Mundial, provas CN) mudam de ano para ano.
-- Ficam aqui, uma linha por utilizador, para se mudarem na app sem mexer no programa.
-- "dados" só guarda o que a Ana mudou; o resto vem dos valores do regulamento (Normas de Agility 2024).
create table if not exists public.regras_campeonato (
  dono uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  dados jsonb not null default '{}'::jsonb,
  atualizado_em timestamptz not null default now()
);

alter table public.regras_campeonato enable row level security;
create policy "dono_ver" on public.regras_campeonato for select to authenticated using (dono = (select auth.uid()));
create policy "dono_criar" on public.regras_campeonato for insert to authenticated with check (dono = (select auth.uid()));
create policy "dono_editar" on public.regras_campeonato for update to authenticated using (dono = (select auth.uid())) with check (dono = (select auth.uid()));
create policy "dono_apagar" on public.regras_campeonato for delete to authenticated using (dono = (select auth.uid()));
grant select, insert, update, delete on public.regras_campeonato to authenticated;
