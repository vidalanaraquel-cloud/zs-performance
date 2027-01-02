-- Z's Performance – Kit de prova: o que levar, por tipo, com vistos (2027-01-02, pedido da Ana)
--
-- Uma só lista para todas as provas. pronto_para = a prova (evento_id, ou id) para a qual a coisa já está pronta:
-- quando a próxima prova passa a ser outra, os vistos ficam vazios sozinhos, sem apagar nada.
create table public.kit_itens (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tipo text not null check (tipo in ('comida', 'cao', 'documentos', 'eu')),
  nome text not null check (length(trim(nome)) > 0),
  pronto_para text,
  ordem integer not null default 0,
  criado_em timestamptz not null default now()
);
create index kit_itens_dono_idx on public.kit_itens(dono, ordem);

alter table public.kit_itens enable row level security;
create policy "dono_ver" on public.kit_itens for select to authenticated using (dono = (select auth.uid()));
create policy "dono_criar" on public.kit_itens for insert to authenticated with check (dono = (select auth.uid()));
create policy "dono_mudar" on public.kit_itens for update to authenticated using (dono = (select auth.uid())) with check (dono = (select auth.uid()));
create policy "dono_apagar" on public.kit_itens for delete to authenticated using (dono = (select auth.uid()));
grant select, insert, update, delete on public.kit_itens to authenticated;

-- Lista para começar, para quem já usa a app
insert into public.kit_itens (dono, tipo, nome, ordem)
select d.dono, x.tipo, x.nome, x.ordem
from (select distinct dono from public.caes) d
cross join (values
  ('comida', 'Biscoitos', 1), ('comida', 'Água', 2), ('comida', 'Água com eletrólitos', 3), ('comida', 'Taça', 4),
  ('cao', 'Brinquedo', 1), ('cao', 'Trela', 2), ('cao', 'Capa Back on Track', 3), ('cao', 'Transportadora', 4), ('cao', 'Toalha', 5),
  ('documentos', 'Caderneta de trabalho', 1), ('documentos', 'Passaporte do cão', 2),
  ('eu', 'Ténis de Agility', 1), ('eu', 'Impermeável', 2)
) as x(tipo, nome, ordem);
