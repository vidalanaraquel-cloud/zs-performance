-- Z's Performance – Porquê da eliminação (2026-12-15, pedido da Ana)
--
-- Em cada manga eliminada, o motivo (um toque, pode ser mais de um):
--   eliminacao_motivos  Discriminação, Layering, Condução, Contacto, Corrigir algo, Outro
--   eliminacao_onde     para Contacto / Corrigir algo: em que obstáculo (Passarela, Balancé, Paliçada, Slalom, Varas)
--   eliminacao_outro    linha de texto quando é "Outro"
-- "Corrigir algo" = eliminação de propósito para melhorar algo; na contagem fica à parte.

alter table public.competicao_mangas
  add column if not exists eliminacao_motivos text[] not null default '{}',
  add column if not exists eliminacao_onde text[] not null default '{}',
  add column if not exists eliminacao_outro text;

grant select, insert, update, delete on public.competicao_mangas to authenticated;
