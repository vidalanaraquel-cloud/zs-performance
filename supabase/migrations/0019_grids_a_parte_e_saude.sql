-- Z's Performance – Grids como treino à parte e Saúde de cada cão (2026-12-09, pedido da Ana)
--
-- treinos_grids   um treino de Grids (à parte do treino de Agility, como o Fitness):
--                 cão, dia, estado, exercício da biblioteca, passo, estrelas e nota
-- saude_registos  vacinas, desparasitações, fisioterapia… Cada linha é uma vez que se fez.
--                 "repetir" diz de quanto em quanto tempo se repete; a app calcula a próxima data.

create table if not exists public.treinos_grids (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references auth.users(id) on delete cascade,
  cao_id uuid not null references public.caes(id) on delete cascade,
  data date not null,
  estado text not null default 'realizado' check (estado in ('planeado','realizado','cancelado')),
  exercicio_id uuid references public.grids_exercicios(id) on delete set null,
  passo text,
  estrelas int check (estrelas is null or estrelas between 1 and 5),
  nota text,
  criado_em timestamptz not null default now()
);
create index if not exists treinos_grids_dono_data_idx on public.treinos_grids(dono, data);
create index if not exists treinos_grids_cao_idx on public.treinos_grids(cao_id, data);
create index if not exists treinos_grids_exercicio_idx on public.treinos_grids(exercicio_id);

create table if not exists public.saude_registos (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references auth.users(id) on delete cascade,
  cao_id uuid not null references public.caes(id) on delete cascade,
  tipo text not null check (tipo in ('vacina','desparasitacao','fisioterapia','outro')),
  nome text not null check (length(trim(nome)) > 0),
  data date not null,
  -- '' = não repete; senão número + unidade: '1s','2s','4s' (semanas), '1m','3m','6m' (meses), '1a','3a' (anos)
  repetir text not null default '' check (repetir ~ '^([0-9]{1,2}[sma])?$'),
  nota text,
  criado_em timestamptz not null default now()
);
create index if not exists saude_registos_dono_idx on public.saude_registos(dono, data);
create index if not exists saude_registos_cao_idx on public.saude_registos(cao_id, tipo, nome, data);

-- Ligações só entre dados do mesmo dono
create or replace function public.validar_treinos_grids()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  if not exists (select 1 from public.caes c where c.id = new.cao_id and c.dono = new.dono) then
    raise exception 'Cão inválido para este utilizador';
  end if;
  if new.exercicio_id is not null and not exists (select 1 from public.grids_exercicios e where e.id = new.exercicio_id and e.dono = new.dono) then
    raise exception 'Exercício de grids inválido para este utilizador';
  end if;
  return new;
end $$;
create trigger validar_ligacoes before insert or update on public.treinos_grids for each row execute function public.validar_treinos_grids();

create or replace function public.validar_saude_registos()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  if not exists (select 1 from public.caes c where c.id = new.cao_id and c.dono = new.dono) then
    raise exception 'Cão inválido para este utilizador';
  end if;
  return new;
end $$;
create trigger validar_ligacoes before insert or update on public.saude_registos for each row execute function public.validar_saude_registos();

-- Segurança (RLS): cada um só vê o que é seu
do $$
declare t text;
begin
  foreach t in array array['treinos_grids','saude_registos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "dono_ver" on public.%I for select to authenticated using (dono = (select auth.uid()))', t);
    execute format('create policy "dono_criar" on public.%I for insert to authenticated with check (dono = (select auth.uid()))', t);
    execute format('create policy "dono_editar" on public.%I for update to authenticated using (dono = (select auth.uid())) with check (dono = (select auth.uid()))', t);
    execute format('create policy "dono_apagar" on public.%I for delete to authenticated using (dono = (select auth.uid()))', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
