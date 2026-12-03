-- Z's Performance – Etapa 1
-- Tabelas: caes, competencias, objetivos + Storage privado "fotos"
-- Regra de ouro: cada linha tem um "dono" e só o dono a pode ver/alterar (RLS).

-- Função que atualiza "atualizado_em" automaticamente
create or replace function public.tocar_atualizado_em()
returns trigger language plpgsql as $$
begin
  new.atualizado_em = now();
  return new;
end $$;

-- ===================== CÃES =====================
create table if not exists public.caes (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome text not null check (length(trim(nome)) > 0),
  foto_caminho text,
  raca text,
  data_nascimento date,
  grau_competicao text,
  cor_calendario text not null default '#0f766e',
  notas text,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists caes_dono_idx on public.caes(dono);

-- ===================== COMPETÊNCIAS =====================
create table if not exists public.competencias (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome text not null check (length(trim(nome)) > 0),
  ordem int not null default 0,
  ativa boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists competencias_dono_idx on public.competencias(dono, ordem);

-- ===================== OBJETIVOS =====================
create table if not exists public.objetivos (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references auth.users(id) on delete cascade,
  area text not null check (area in ('agility','fitness','global')),
  cao_id uuid references public.caes(id) on delete set null,
  titulo text not null check (length(trim(titulo)) > 0),
  descricao text,
  data_alvo date,
  estado text not null default 'ativo' check (estado in ('ativo','concluido','abandonado')),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists objetivos_dono_idx on public.objetivos(dono, estado);

-- Gatilhos de "atualizado_em"
drop trigger if exists caes_tocar on public.caes;
create trigger caes_tocar before update on public.caes for each row execute function public.tocar_atualizado_em();
drop trigger if exists competencias_tocar on public.competencias;
create trigger competencias_tocar before update on public.competencias for each row execute function public.tocar_atualizado_em();
drop trigger if exists objetivos_tocar on public.objetivos;
create trigger objetivos_tocar before update on public.objetivos for each row execute function public.tocar_atualizado_em();

-- ===================== SEGURANÇA (RLS) =====================
alter table public.caes enable row level security;
alter table public.competencias enable row level security;
alter table public.objetivos enable row level security;

do $$
declare t text;
begin
  foreach t in array array['caes','competencias','objetivos'] loop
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

-- Um objetivo só pode apontar para um cão do mesmo dono
create or replace function public.validar_objetivo_cao()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.cao_id is not null and not exists (
    select 1 from public.caes c where c.id = new.cao_id and c.dono = new.dono
  ) then
    raise exception 'Cão inválido para este utilizador';
  end if;
  return new;
end $$;
drop trigger if exists objetivos_validar_cao on public.objetivos;
create trigger objetivos_validar_cao before insert or update on public.objetivos
  for each row execute function public.validar_objetivo_cao();

-- ===================== COMPETÊNCIAS INICIAIS =====================
create or replace function public.criar_competencias_iniciais(p_dono uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.competencias where dono = p_dono) then
    return;
  end if;
  insert into public.competencias (dono, nome, ordem)
  select p_dono, n, o from unnest(array[
    'Slalom','Zonas de contacto','Saltos','Túneis','Handling','Mudanças de direção',
    'Distância e independência','Velocidade','Motivação e foco','Sequências completas','Outros'
  ]) with ordinality as x(n, o);
end $$;
revoke all on function public.criar_competencias_iniciais(uuid) from public, anon, authenticated;

create or replace function public.nova_conta()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.criar_competencias_iniciais(new.id);
  return new;
end $$;
drop trigger if exists ao_criar_conta on auth.users;
create trigger ao_criar_conta after insert on auth.users
  for each row execute function public.nova_conta();

-- Contas que já existam antes desta migração também recebem as competências
select public.criar_competencias_iniciais(id) from auth.users;

-- ===================== STORAGE PRIVADO =====================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', false, 10485760, array['image/jpeg','image/png','image/webp','image/heic','image/heif','image/gif'])
on conflict (id) do update set public = false;

-- Cada utilizador só mexe na sua pasta: fotos/<id do utilizador>/...
drop policy if exists "fotos_ver_dono" on storage.objects;
drop policy if exists "fotos_criar_dono" on storage.objects;
drop policy if exists "fotos_editar_dono" on storage.objects;
drop policy if exists "fotos_apagar_dono" on storage.objects;
create policy "fotos_ver_dono" on storage.objects for select to authenticated
  using (bucket_id = 'fotos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "fotos_criar_dono" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "fotos_editar_dono" on storage.objects for update to authenticated
  using (bucket_id = 'fotos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "fotos_apagar_dono" on storage.objects for delete to authenticated
  using (bucket_id = 'fotos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ===================== PERMISSÕES DA API =====================
-- Projetos Supabase novos não dão acesso automático às tabelas: é preciso dá-lo (as regras RLS continuam a proteger os dados).
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.caes, public.competencias, public.objetivos to authenticated;
