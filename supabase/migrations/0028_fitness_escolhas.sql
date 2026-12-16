-- Fichas de Fitness: escolher a plataforma das patas da frente / de trás no treino,
-- e juntar fichas que só mudavam a plataforma (a ficha antiga fica guardada, aponta para a nova).

-- Que escolhas aparecem no treino: [{"chave":"frente","rotulo":"Patas da frente em","opcoes":["Fixa","Cubo"]}, …]
alter table public.fitness_exercicios add column if not exists escolhas jsonb;
-- Ficha que foi juntada a outra (deixa de aparecer nas listas)
alter table public.fitness_exercicios add column if not exists juntado_a uuid references public.fitness_exercicios(id) on delete set null;

-- O que foi escolhido: {"frente":"Inclinada","tras":"Fixa"}
alter table public.sessao_fitness_linhas add column if not exists superficies jsonb;
-- Nos treinos do programa já vem escolhido
alter table public.fitness_modelo_linhas add column if not exists superficies jsonb;
