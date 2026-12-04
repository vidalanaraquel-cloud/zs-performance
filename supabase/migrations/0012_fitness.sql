-- Z's Performance – Etapa 4: Fitness dos cães (preparação física canina, por cão)
-- Só a ESTRUTURA. O conteúdo dos programas e as fichas de cada utilizador são dados da sua conta
-- (nunca ficam no código, que é público).
--
-- fitness_exercicios      fichas dos exercícios (descrição, equipamento, duração, o que procurar, o que trabalha)
-- fitness_programas       um programa de várias semanas (ex.: um curso)
-- fitness_modelos         cada treino do programa (semana, número, tipo: Circuito total, Core…)
-- fitness_modelo_linhas   os exercícios de cada treino do programa (aquecimento ou exercício)
-- sessoes_fitness         o dia de fitness de um cão: Treino / Técnica (5 min) / Descanso
-- sessao_fitness_linhas   os exercícios feitos nessa sessão, com as repetições

create table if not exists public.fitness_exercicios (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome text not null check (length(trim(nome)) > 0),
  descricao text,
  equipamento text,
  duracao text,
  o_que_procurar text,
  o_que_trabalha text,
  ordem int not null default 0,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);
create index if not exists fitness_exercicios_dono_idx on public.fitness_exercicios(dono, ordem);

create table if not exists public.fitness_programas (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome text not null check (length(trim(nome)) > 0),
  ordem int not null default 0,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);
create index if not exists fitness_programas_dono_idx on public.fitness_programas(dono);

create table if not exists public.fitness_modelos (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references auth.users(id) on delete cascade,
  programa_id uuid not null references public.fitness_programas(id) on delete cascade,
  semana int not null check (semana between 1 and 99),
  numero int not null check (numero between 1 and 20),
  tipo text,
  criado_em timestamptz not null default now(),
  unique (programa_id, semana, numero)
);
create index if not exists fitness_modelos_dono_idx on public.fitness_modelos(dono);

create table if not exists public.fitness_modelo_linhas (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references auth.users(id) on delete cascade,
  modelo_id uuid not null references public.fitness_modelos(id) on delete cascade,
  exercicio_id uuid references public.fitness_exercicios(id) on delete set null,
  nome text not null,
  aquecimento boolean not null default false,
  ordem int not null default 0
);
create index if not exists fitness_modelo_linhas_modelo_idx on public.fitness_modelo_linhas(modelo_id);
create index if not exists fitness_modelo_linhas_dono_idx on public.fitness_modelo_linhas(dono);

create table if not exists public.sessoes_fitness (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references auth.users(id) on delete cascade,
  cao_id uuid not null references public.caes(id) on delete cascade,
  data date not null,
  estado text not null default 'planeado' check (estado in ('planeado','realizado','cancelado')),
  categoria text not null default 'treino' check (categoria in ('treino','tecnica','descanso')),
  modelo_id uuid references public.fitness_modelos(id) on delete set null,
  titulo text,           -- nome do treino no momento (ex.: "Semana 2 · Treino 2.3 · Cardio"), fica mesmo que o programa mude
  material text,
  series int check (series is null or series between 0 and 10),
  estrelas int check (estrelas is null or estrelas between 1 and 5),
  como_correu text,
  nota text,             -- Técnica: o que treinou
  motivo text,           -- Cancelado: porquê
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists sessoes_fitness_dono_idx on public.sessoes_fitness(dono, data desc);
create index if not exists sessoes_fitness_cao_idx on public.sessoes_fitness(cao_id, data desc);
create index if not exists sessoes_fitness_modelo_idx on public.sessoes_fitness(modelo_id);

create table if not exists public.sessao_fitness_linhas (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references auth.users(id) on delete cascade,
  sessao_id uuid not null references public.sessoes_fitness(id) on delete cascade,
  exercicio_id uuid references public.fitness_exercicios(id) on delete set null,
  nome text not null,
  aquecimento boolean not null default false,
  ordem int not null default 0,
  repeticoes int check (repeticoes is null or repeticoes between 0 and 999)
);
create index if not exists sessao_fitness_linhas_sessao_idx on public.sessao_fitness_linhas(sessao_id);
create index if not exists sessao_fitness_linhas_exercicio_idx on public.sessao_fitness_linhas(exercicio_id);
create index if not exists sessao_fitness_linhas_dono_idx on public.sessao_fitness_linhas(dono);

drop trigger if exists sessoes_fitness_tocar on public.sessoes_fitness;
create trigger sessoes_fitness_tocar before update on public.sessoes_fitness for each row execute function public.tocar_atualizado_em();

-- ===================== LIGAÇÕES SÓ ENTRE DADOS DO MESMO DONO =====================
create or replace function public.validar_ligacoes_fitness()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  if tg_table_name = 'fitness_modelos' then
    if not exists (select 1 from public.fitness_programas p where p.id = new.programa_id and p.dono = new.dono) then
      raise exception 'Programa inválido para este utilizador';
    end if;
  elsif tg_table_name = 'fitness_modelo_linhas' then
    if new.exercicio_id is not null and not exists (select 1 from public.fitness_exercicios e where e.id = new.exercicio_id and e.dono = new.dono) then
      raise exception 'Exercício inválido para este utilizador';
    end if;
    if not exists (select 1 from public.fitness_modelos m where m.id = new.modelo_id and m.dono = new.dono) then
      raise exception 'Treino do programa inválido para este utilizador';
    end if;
  elsif tg_table_name = 'sessao_fitness_linhas' then
    if new.exercicio_id is not null and not exists (select 1 from public.fitness_exercicios e where e.id = new.exercicio_id and e.dono = new.dono) then
      raise exception 'Exercício inválido para este utilizador';
    end if;
    if not exists (select 1 from public.sessoes_fitness s where s.id = new.sessao_id and s.dono = new.dono) then
      raise exception 'Sessão inválida para este utilizador';
    end if;
  elsif tg_table_name = 'sessoes_fitness' then
    if not exists (select 1 from public.caes c where c.id = new.cao_id and c.dono = new.dono) then
      raise exception 'Cão inválido para este utilizador';
    end if;
    if new.modelo_id is not null and not exists (select 1 from public.fitness_modelos m where m.id = new.modelo_id and m.dono = new.dono) then
      raise exception 'Treino do programa inválido para este utilizador';
    end if;
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['fitness_modelos','fitness_modelo_linhas','sessoes_fitness','sessao_fitness_linhas'] loop
    execute format('drop trigger if exists validar_ligacoes on public.%I', t);
    execute format('create trigger validar_ligacoes before insert or update on public.%I for each row execute function public.validar_ligacoes_fitness()', t);
  end loop;
end $$;

-- ===================== SEGURANÇA (RLS): cada um só vê o que é seu =====================
do $$
declare t text;
begin
  foreach t in array array['fitness_exercicios','fitness_programas','fitness_modelos','fitness_modelo_linhas','sessoes_fitness','sessao_fitness_linhas'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "dono_ver" on public.%I', t);
    execute format('drop policy if exists "dono_criar" on public.%I', t);
    execute format('drop policy if exists "dono_editar" on public.%I', t);
    execute format('drop policy if exists "dono_apagar" on public.%I', t);
    execute format('create policy "dono_ver" on public.%I for select to authenticated using (dono = (select auth.uid()))', t);
    execute format('create policy "dono_criar" on public.%I for insert to authenticated with check (dono = (select auth.uid()))', t);
    execute format('create policy "dono_editar" on public.%I for update to authenticated using (dono = (select auth.uid())) with check (dono = (select auth.uid()))', t);
    execute format('create policy "dono_apagar" on public.%I for delete to authenticated using (dono = (select auth.uid()))', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
