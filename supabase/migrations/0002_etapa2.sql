-- Z's Performance – Etapa 2: planeamento semanal e diário de treinos de Agility
-- Tabelas: semanas_agility, treinos_agility, treino_competencias, anexos
-- Mesma regra de ouro da etapa 1: cada linha tem "dono" e só o dono a vê/altera (RLS).

-- ===================== PLANO DA SEMANA (por cão) =====================
create table if not exists public.semanas_agility (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references auth.users(id) on delete cascade,
  cao_id uuid not null references public.caes(id) on delete cascade,
  semana_inicio date not null check (extract(isodow from semana_inicio) = 1), -- sempre uma segunda-feira
  objetivos text,
  notas text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (cao_id, semana_inicio)
);
create index if not exists semanas_agility_dono_idx on public.semanas_agility(dono, semana_inicio);

-- ===================== TREINOS (planeados e realizados são a mesma linha) =====================
create table if not exists public.treinos_agility (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references auth.users(id) on delete cascade,
  cao_id uuid not null references public.caes(id) on delete cascade,
  data date not null,
  estado text not null default 'planeado' check (estado in ('planeado','realizado','cancelado')),
  tipo text,
  objetivo_sessao text,
  exercicios_planeados text,
  exercicios_realizados text,
  duracao_min int check (duracao_min is null or duracao_min between 1 and 600),
  estrelas int check (estrelas is null or estrelas between 1 and 5),
  correu_bem text,
  correu_menos_bem text,
  dificuldades text,
  observacoes text,
  proxima_sessao text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists treinos_agility_dono_idx on public.treinos_agility(dono, data desc);
create index if not exists treinos_agility_cao_idx on public.treinos_agility(cao_id, data desc);

-- ===================== COMPETÊNCIAS DE CADA TREINO (estrelas por competência) =====================
create table if not exists public.treino_competencias (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references auth.users(id) on delete cascade,
  treino_id uuid not null references public.treinos_agility(id) on delete cascade,
  competencia_id uuid not null references public.competencias(id) on delete cascade,
  estrelas int check (estrelas is null or estrelas between 1 and 5),
  nota text,
  criado_em timestamptz not null default now(),
  unique (treino_id, competencia_id)
);
create index if not exists treino_competencias_dono_idx on public.treino_competencias(dono);
create index if not exists treino_competencias_treino_idx on public.treino_competencias(treino_id);
create index if not exists treino_competencias_comp_idx on public.treino_competencias(competencia_id);

-- ===================== ANEXOS (fotografias) =====================
-- Nesta etapa só fotografias de treinos de Agility (a Ana não quer vídeos na app).
-- Nas próximas etapas ganham outras ligações (percurso, sessão de fitness…) e outros tipos (documento).
create table if not exists public.anexos (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tipo text not null default 'foto' check (tipo in ('foto')),
  caminho text not null,  -- fotografia no Storage privado: <dono>/treinos/<ficheiro>
  legenda text,
  treino_agility_id uuid references public.treinos_agility(id) on delete cascade,
  criado_em timestamptz not null default now()
);
create index if not exists anexos_dono_idx on public.anexos(dono);
create index if not exists anexos_treino_idx on public.anexos(treino_agility_id);

-- Gatilhos de "atualizado_em"
drop trigger if exists semanas_agility_tocar on public.semanas_agility;
create trigger semanas_agility_tocar before update on public.semanas_agility for each row execute function public.tocar_atualizado_em();
drop trigger if exists treinos_agility_tocar on public.treinos_agility;
create trigger treinos_agility_tocar before update on public.treinos_agility for each row execute function public.tocar_atualizado_em();

-- ===================== LIGAÇÕES SÓ ENTRE DADOS DO MESMO DONO =====================
create or replace function public.validar_ligacoes_etapa2()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  if tg_table_name in ('semanas_agility','treinos_agility') then
    if not exists (select 1 from public.caes c where c.id = new.cao_id and c.dono = new.dono) then
      raise exception 'Cão inválido para este utilizador';
    end if;
  elsif tg_table_name = 'treino_competencias' then
    if not exists (select 1 from public.treinos_agility t where t.id = new.treino_id and t.dono = new.dono) then
      raise exception 'Treino inválido para este utilizador';
    end if;
    if not exists (select 1 from public.competencias c where c.id = new.competencia_id and c.dono = new.dono) then
      raise exception 'Competência inválida para este utilizador';
    end if;
  elsif tg_table_name = 'anexos' then
    if new.treino_agility_id is not null and not exists (select 1 from public.treinos_agility t where t.id = new.treino_agility_id and t.dono = new.dono) then
      raise exception 'Treino inválido para este utilizador';
    end if;
    if split_part(new.caminho, '/', 1) <> new.dono::text then
      raise exception 'Fotografia inválida para este utilizador';
    end if;
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['semanas_agility','treinos_agility','treino_competencias','anexos'] loop
    execute format('drop trigger if exists validar_ligacoes on public.%I', t);
    execute format('create trigger validar_ligacoes before insert or update on public.%I for each row execute function public.validar_ligacoes_etapa2()', t);
  end loop;
end $$;

-- ===================== SEGURANÇA (RLS) =====================
alter table public.semanas_agility enable row level security;
alter table public.treinos_agility enable row level security;
alter table public.treino_competencias enable row level security;
alter table public.anexos enable row level security;

do $$
declare t text;
begin
  foreach t in array array['semanas_agility','treinos_agility','treino_competencias','anexos'] loop
    execute format('drop policy if exists "dono_ver" on public.%I', t);
    execute format('drop policy if exists "dono_criar" on public.%I', t);
    execute format('drop policy if exists "dono_editar" on public.%I', t);
    execute format('drop policy if exists "dono_apagar" on public.%I', t);
    execute format('create policy "dono_ver" on public.%I for select to authenticated using (dono = (select auth.uid()))', t);
    execute format('create policy "dono_criar" on public.%I for insert to authenticated with check (dono = (select auth.uid()))', t);
    execute format('create policy "dono_editar" on public.%I for update to authenticated using (dono = (select auth.uid())) with check (dono = (select auth.uid()))', t);
    execute format('create policy "dono_apagar" on public.%I for delete to authenticated using (dono = (select auth.uid()))', t);
  end loop;
end $$;

-- ===================== PERMISSÕES DA API =====================
grant select, insert, update, delete on public.semanas_agility, public.treinos_agility, public.treino_competencias, public.anexos to authenticated;
