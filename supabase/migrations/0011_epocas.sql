-- Z's Performance – Épocas (2026-12-04, pedido da Ana)
-- Uma época (ex.: "Época 2026/2027") é um intervalo de datas; junta as provas e os treinos desse período.
-- Cada utilizador tem as suas épocas (dono + RLS), como no resto da app.
create table if not exists public.epocas (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome text not null check (length(trim(nome)) > 0),
  inicio date not null,
  fim date not null,
  criado_em timestamptz not null default now(),
  constraint epocas_datas check (fim >= inicio)
);
create index if not exists epocas_dono_idx on public.epocas(dono, inicio desc);

alter table public.epocas enable row level security;
create policy "dono_ver" on public.epocas for select to authenticated using (dono = (select auth.uid()));
create policy "dono_criar" on public.epocas for insert to authenticated with check (dono = (select auth.uid()));
create policy "dono_editar" on public.epocas for update to authenticated using (dono = (select auth.uid())) with check (dono = (select auth.uid()));
create policy "dono_apagar" on public.epocas for delete to authenticated using (dono = (select auth.uid()));

grant select, insert, update, delete on public.epocas to authenticated;
