-- Z's Performance – Treino focado depois da prova (2026-12-14, pedido da Ana)
--
-- focos_treino   depois de uma prova (ou fim de semana de provas), o que a Ana quer treinar
--                com base nos pontos fracos. Durante a semana seguinte (inicio..fim) substitui
--                as sugestões automáticas "Para o próximo treino" do Agility.
--                competencia_ids vazio e nota vazia = "Agora não" (ficam as sugestões automáticas).
--                prova_chave = evento_id (fim de semana) ou id da prova, para não perguntar duas vezes.

create table if not exists public.focos_treino (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references auth.users(id) on delete cascade,
  cao_id uuid not null references public.caes(id) on delete cascade,
  prova_chave uuid not null,
  inicio date not null,
  fim date not null,
  competencia_ids uuid[] not null default '{}',
  nota text,
  criado_em timestamptz not null default now(),
  unique (cao_id, prova_chave)
);
create index if not exists focos_treino_cao_idx on public.focos_treino(cao_id, fim);

create or replace function public.validar_focos_treino()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  if not exists (select 1 from public.caes c where c.id = new.cao_id and c.dono = new.dono) then
    raise exception 'Cão inválido para este utilizador';
  end if;
  return new;
end $$;
create trigger validar_ligacoes before insert or update on public.focos_treino for each row execute function public.validar_focos_treino();

alter table public.focos_treino enable row level security;
create policy "dono_ver" on public.focos_treino for select to authenticated using (dono = (select auth.uid()));
create policy "dono_criar" on public.focos_treino for insert to authenticated with check (dono = (select auth.uid()));
create policy "dono_editar" on public.focos_treino for update to authenticated using (dono = (select auth.uid())) with check (dono = (select auth.uid()));
create policy "dono_apagar" on public.focos_treino for delete to authenticated using (dono = (select auth.uid()));
grant select, insert, update, delete on public.focos_treino to authenticated;
