-- Grids (pedido da Ana, 4/12): um exercício por PDF/unidade, com os passos lá dentro
-- passos = [{"nome":"Passo 1","sequencia":[…]|"desenho":{…},"medidas":[…],"notas":"…"}]
-- As linhas com "unidade" preenchida são do formato antigo e a app não as mostra.
alter table public.grids_exercicios add column if not exists passos jsonb;
