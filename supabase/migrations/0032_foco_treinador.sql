-- Z's Performance – "O que preciso de treinar mais" depois de um treino com treinador (2026-12-16, pedido da Ana)
-- Usa a mesma tabela do foco pós-prova: prova_chave = id do treino, origem = nome do treinador
-- (origem vazia = depois da prova). Só acrescenta uma coluna.
alter table public.focos_treino add column if not exists origem text;
