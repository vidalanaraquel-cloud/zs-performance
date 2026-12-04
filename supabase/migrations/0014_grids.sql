-- Z's Performance – Biblioteca de exercícios de Grids (2026-12-04, pedido da Ana)
-- Só a ESTRUTURA. Os exercícios de cada curso são dados da conta de cada utilizador
-- (material de curso: nunca fica no código, que é público).
--
-- grids_exercicios  um exercício (curso, unidade, nome), com o esquema e as medidas por categoria
--   sequencia  esquema em linha reta, do cão para o alvo:
--              [{"t":"reg"|"salto"|"alvo", "d":{"S":"40","M":"50","L":"60"}, "h":{"S":"10","M":"20","L":"30"}}]
--              d = distância desde o elemento anterior; h = altura do salto ("10→30" = ir subindo)
--   medidas    lista de medidas para esquemas que não são em linha: [{"rotulo":"…","S":"…","M":"…","L":"…"}]
--   imagem     esquema em imagem pequena (data URL), quando não é em linha
-- treino_grids      os exercícios de grids feitos (ou planeados) num treino de Agility

create table if not exists public.grids_exercicios (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references auth.users(id) on delete cascade,
  curso text not null default 'Grids',
  unidade text,
  nome text not null check (length(trim(nome)) > 0),
  ordem int not null default 0,
  sequencia jsonb,
  medidas jsonb,
  imagem text,
  notas text,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);
create index if not exists grids_exercicios_dono_idx on public.grids_exercicios(dono, ordem);

create table if not exists public.treino_grids (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references auth.users(id) on delete cascade,
  treino_id uuid not null references public.treinos_agility(id) on delete cascade,
  exercicio_id uuid not null references public.grids_exercicios(id) on delete cascade,
  ordem int not null default 0,
  unique (treino_id, exercicio_id)
);
create index if not exists treino_grids_treino_idx on public.treino_grids(treino_id);
create index if not exists treino_grids_exercicio_idx on public.treino_grids(exercicio_id);
create index if not exists treino_grids_dono_idx on public.treino_grids(dono);

-- Ligações só entre dados do mesmo dono
create or replace function public.validar_treino_grids()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  if not exists (select 1 from public.treinos_agility t where t.id = new.treino_id and t.dono = new.dono) then
    raise exception 'Treino inválido para este utilizador';
  end if;
  if not exists (select 1 from public.grids_exercicios e where e.id = new.exercicio_id and e.dono = new.dono) then
    raise exception 'Exercício de grids inválido para este utilizador';
  end if;
  return new;
end $$;
create trigger validar_ligacoes before insert or update on public.treino_grids for each row execute function public.validar_treino_grids();

-- Segurança (RLS): cada um só vê o que é seu
do $$
declare t text;
begin
  foreach t in array array['grids_exercicios','treino_grids'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "dono_ver" on public.%I for select to authenticated using (dono = (select auth.uid()))', t);
    execute format('create policy "dono_criar" on public.%I for insert to authenticated with check (dono = (select auth.uid()))', t);
    execute format('create policy "dono_editar" on public.%I for update to authenticated using (dono = (select auth.uid())) with check (dono = (select auth.uid()))', t);
    execute format('create policy "dono_apagar" on public.%I for delete to authenticated using (dono = (select auth.uid()))', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
