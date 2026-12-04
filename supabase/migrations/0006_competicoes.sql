-- Z's Performance – Etapa 3: competições e resultados (por cão)
-- Tabelas: competicoes (a prova num dia) e competicao_mangas (cada manga dessa prova).
-- As fotografias usam a tabela "anexos" (nova ligação competicao_id). Sem vídeos.
-- Mesma regra de ouro: cada linha tem "dono" e só o dono a vê/altera (RLS).

-- ===================== PERFIL DO CÃO =====================
-- A altura e a categoria (e o grau, que já existia) ficam no perfil e preenchem cada prova nova.
alter table public.caes add column if not exists altura_cm numeric(4,1) check (altura_cm is null or (altura_cm > 0 and altura_cm < 150));
alter table public.caes add column if not exists categoria_competicao text;

-- ===================== PROVAS =====================
create table if not exists public.competicoes (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references auth.users(id) on delete cascade,
  cao_id uuid not null references public.caes(id) on delete cascade,
  data date not null,
  estado text not null default 'inscrita' check (estado in ('inscrita','realizada','cancelada')),
  nome text,                 -- ex.: "Prova Oficial do Clube X"
  local text,
  organizador text,
  tipo_prova text,           -- Oficial, Campeonato, Seleção, Open… (texto livre, para poder crescer)
  grau text,                 -- 1, 2, 3
  categoria text,            -- XS, S, M, I, L
  estrelas int check (estrelas is null or estrelas between 1 and 5),
  correu_bem text,
  correu_menos_bem text,
  notas text,                -- quando cancelada, guarda o motivo
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists competicoes_dono_idx on public.competicoes(dono, data desc);
create index if not exists competicoes_cao_idx on public.competicoes(cao_id, data desc);

-- ===================== MANGAS =====================
create table if not exists public.competicao_mangas (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references auth.users(id) on delete cascade,
  competicao_id uuid not null references public.competicoes(id) on delete cascade,
  ordem int not null default 0,
  tipo text not null default 'agility' check (tipo in ('agility','jumping','outra')),
  nome text,                 -- para "outra" (ou um nome próprio da manga)
  juiz text,
  faltas int check (faltas is null or faltas between 0 and 99),
  faltas_obstaculos text[] not null default '{}',  -- um elemento por falta: Vara, Muro, Comprimento, Pneu, Passarela, Balancé, Paliçada
  recusas int check (recusas is null or recusas between 0 and 99),
  eliminado boolean not null default false,
  tempo numeric(6,2) check (tempo is null or (tempo >= 0 and tempo < 1000)),
  tsp numeric(6,2) check (tsp is null or (tsp >= 0 and tsp < 1000)),       -- tempo standard da pista
  lugar int check (lugar is null or lugar between 1 and 999),
  participantes int check (participantes is null or participantes between 1 and 999),
  qualificacao text check (qualificacao is null or qualificacao in ('excelente','muito_bom','bom','nao_classificado')),
  estrelas int check (estrelas is null or estrelas between 1 and 5),
  nota text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists competicao_mangas_dono_idx on public.competicao_mangas(dono);
create index if not exists competicao_mangas_comp_idx on public.competicao_mangas(competicao_id, ordem);

-- ===================== FOTOGRAFIAS =====================
alter table public.anexos add column if not exists competicao_id uuid references public.competicoes(id) on delete cascade;
create index if not exists anexos_competicao_idx on public.anexos(competicao_id);

-- Gatilhos de "atualizado_em"
drop trigger if exists competicoes_tocar on public.competicoes;
create trigger competicoes_tocar before update on public.competicoes for each row execute function public.tocar_atualizado_em();
drop trigger if exists competicao_mangas_tocar on public.competicao_mangas;
create trigger competicao_mangas_tocar before update on public.competicao_mangas for each row execute function public.tocar_atualizado_em();

-- ===================== LIGAÇÕES SÓ ENTRE DADOS DO MESMO DONO =====================
create or replace function public.validar_ligacoes_etapa3()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  if tg_table_name = 'competicoes' then
    if not exists (select 1 from public.caes c where c.id = new.cao_id and c.dono = new.dono) then
      raise exception 'Cão inválido para este utilizador';
    end if;
  elsif tg_table_name = 'competicao_mangas' then
    if not exists (select 1 from public.competicoes p where p.id = new.competicao_id and p.dono = new.dono) then
      raise exception 'Prova inválida para este utilizador';
    end if;
  elsif tg_table_name = 'anexos' then
    if new.competicao_id is not null and not exists (select 1 from public.competicoes p where p.id = new.competicao_id and p.dono = new.dono) then
      raise exception 'Prova inválida para este utilizador';
    end if;
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['competicoes','competicao_mangas','anexos'] loop
    execute format('drop trigger if exists validar_ligacoes_etapa3 on public.%I', t);
    execute format('create trigger validar_ligacoes_etapa3 before insert or update on public.%I for each row execute function public.validar_ligacoes_etapa3()', t);
  end loop;
end $$;

-- ===================== SEGURANÇA (RLS) =====================
alter table public.competicoes enable row level security;
alter table public.competicao_mangas enable row level security;

do $$
declare t text;
begin
  foreach t in array array['competicoes','competicao_mangas'] loop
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
grant select, insert, update, delete on public.competicoes, public.competicao_mangas to authenticated;
