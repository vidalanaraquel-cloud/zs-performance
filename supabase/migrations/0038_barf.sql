-- Z's Performance – BARF: compras, o que há no congelador e aviso para comprar (2026-12-29, pedido da Ana)
--
-- barf_compras  uma linha por compra (kg e euros da compra toda; sabores é texto livre)
-- barf_config   uma linha por utilizador: quem come e quantos gramas por dia, e o último "acerto" do congelador (kg contados num dia).
--               O resto é conta feita na app.
-- comem é uma lista à parte dos cães da app: há cães que comem BARF e não treinam.
create table public.barf_compras (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references auth.users(id) on delete cascade,
  data date not null,
  loja text not null default '',
  kg numeric(6,2) not null check (kg > 0 and kg < 1000),
  valor numeric(8,2) check (valor is null or valor >= 0),
  sabores text,
  criado_em timestamptz not null default now()
);
create index barf_compras_data_idx on public.barf_compras(dono, data);

create table public.barf_config (
  dono uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  comem jsonb not null default '[]'::jsonb,
  acerto_kg numeric(6,2) check (acerto_kg is null or acerto_kg >= 0),
  acerto_data date
);

alter table public.barf_compras enable row level security;
alter table public.barf_config enable row level security;
create policy "dono_ver" on public.barf_compras for select to authenticated using (dono = (select auth.uid()));
create policy "dono_criar" on public.barf_compras for insert to authenticated with check (dono = (select auth.uid()));
create policy "dono_mudar" on public.barf_compras for update to authenticated using (dono = (select auth.uid())) with check (dono = (select auth.uid()));
create policy "dono_apagar" on public.barf_compras for delete to authenticated using (dono = (select auth.uid()));
create policy "dono_ver" on public.barf_config for select to authenticated using (dono = (select auth.uid()));
create policy "dono_criar" on public.barf_config for insert to authenticated with check (dono = (select auth.uid()));
create policy "dono_mudar" on public.barf_config for update to authenticated using (dono = (select auth.uid())) with check (dono = (select auth.uid()));
grant select, insert, update, delete on public.barf_compras to authenticated;
grant select, insert, update on public.barf_config to authenticated;
