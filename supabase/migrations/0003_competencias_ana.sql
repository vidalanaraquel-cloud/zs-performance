-- Z's Performance – Competências à medida da Ana (2026-12-03)
-- 1) Sub-escolhas: uma competência pode pertencer a outra (ex.: Saltos → Out, Ininin…), cada uma com estrelas próprias.
-- 2) Nova lista inicial de competências.
-- 3) A lista da conta da Ana foi atualizada (sem treinos afetados).

alter table public.competencias add column if not exists pai_id uuid references public.competencias(id) on delete cascade;
create index if not exists competencias_pai_idx on public.competencias(pai_id);

-- A competência principal tem de ser do mesmo dono e não pode ser ela própria uma sub-escolha
create or replace function public.validar_competencia_pai()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  if new.pai_id is not null then
    if new.pai_id = new.id or not exists (select 1 from public.competencias p where p.id = new.pai_id and p.dono = new.dono and p.pai_id is null) then
      raise exception 'Competência principal inválida';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists competencias_validar_pai on public.competencias;
create trigger competencias_validar_pai before insert or update on public.competencias for each row execute function public.validar_competencia_pai();

create or replace function public.criar_competencias_iniciais(p_dono uuid)
returns void language plpgsql security definer set search_path = public as $$
declare saltos uuid;
begin
  if exists (select 1 from public.competencias where dono = p_dono) then
    return;
  end if;
  insert into public.competencias (dono, nome, ordem)
  select p_dono, n, o from unnest(array[
    'Slalom','Saídas/Entradas slalom','Saltos','Túneis','SeeSaw','Passarela','Paliçada','Handling','Direcionais',
    'Manter distância e independência','Velocidade','Motivação e foco','Outros'
  ]) with ordinality as x(n, o);
  select id into saltos from public.competencias where dono = p_dono and nome = 'Saltos';
  insert into public.competencias (dono, nome, ordem, pai_id)
  select p_dono, n, o, saltos from unnest(array[
    'Out','Ininin','Gira','Direcionais – Away/Close','Passapassa','Recortes – Tátá/CheckCheck','Frente – Hophop'
  ]) with ordinality as x(n, o);
end $$;
revoke all on function public.criar_competencias_iniciais(uuid) from public, anon, authenticated;

-- Atualizar contas existentes
do $$
declare u uuid; saltos uuid;
begin
  for u in select distinct dono from public.competencias loop
    delete from public.competencias where dono = u and pai_id is null
      and nome in ('Zonas de contacto','Mudanças de direção','Sequências completas')
      and not exists (select 1 from public.treino_competencias tc where tc.competencia_id = competencias.id);
    update public.competencias set nome = 'Manter distância e independência' where dono = u and nome = 'Distância e independência';
    insert into public.competencias (dono, nome)
    select u, n from unnest(array['Saídas/Entradas slalom','SeeSaw','Passarela','Paliçada','Direcionais']) n
    where not exists (select 1 from public.competencias c where c.dono = u and c.nome = n and c.pai_id is null);
    update public.competencias c set ordem = x.o from unnest(array[
      'Slalom','Saídas/Entradas slalom','Saltos','Túneis','SeeSaw','Passarela','Paliçada','Handling','Direcionais',
      'Manter distância e independência','Velocidade','Motivação e foco','Outros']) with ordinality as x(n, o)
    where c.dono = u and c.pai_id is null and c.nome = x.n;
    select id into saltos from public.competencias where dono = u and nome = 'Saltos' and pai_id is null;
    if saltos is not null then
      insert into public.competencias (dono, nome, ordem, pai_id)
      select u, x.n, x.o, saltos from unnest(array['Out','Ininin','Gira','Direcionais – Away/Close','Passapassa','Recortes – Tátá/CheckCheck','Frente – Hophop']) with ordinality as x(n, o)
      where not exists (select 1 from public.competencias c where c.pai_id = saltos and c.nome = x.n);
    end if;
  end loop;
end $$;
