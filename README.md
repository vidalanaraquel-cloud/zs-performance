# Z's Performance – Agility, Fitness & Evolution

Aplicação web pessoal para acompanhar os treinos de Agility (Zybú e Otto) e de Fitness.

- **Interface:** React + Vite (pasta `src/`), em português de Portugal.
- **Dados:** Supabase (autenticação, base de dados e fotografias privadas). A estrutura da base de dados está em `supabase/migrations/`.
- **Publicação:** cada alteração no ramo `main` é publicada automaticamente no GitHub Pages (ver `.github/workflows/publicar.yml`).

## Segurança
Todas as tabelas têm uma coluna `dono` e regras RLS: cada utilizador só vê, cria, edita e apaga os seus próprios registos. As fotografias ficam num bucket privado (`fotos`), numa pasta com o id do utilizador.
O endereço e a chave pública (anon) do Supabase em `.env.production` são públicos por natureza; a proteção dos dados é feita pelas regras RLS.

## Etapas
1. ✅ Entrada, navegação, perfis dos cães, competências, objetivos, página inicial
2. Planeamento e diário de Agility
3. Competições
4. Planos e diário de Fitness
5. Calendário global
6. Balanços, gráficos e sugestões de prioridades

## Para programadores
```
npm install
npm run dev
```
