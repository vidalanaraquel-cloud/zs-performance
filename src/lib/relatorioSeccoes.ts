/** O que se pode pôr no PDF (Perfil › Exportar para PDF). Fica à parte para o jsPDF só carregar ao criar o PDF. */
export type Seccao = 'resumo' | 'agility' | 'grids' | 'fitness' | 'provas' | 'aulas' | 'saude'
export const SECCOES: { id: Seccao; nome: string; texto: string }[] = [
  { id: 'resumo', nome: 'Evolução', texto: 'Resumo, pontos, faltas, melhor e pior' },
  { id: 'agility', nome: 'Treinos de Agility', texto: 'Cada treino, com estrelas e notas' },
  { id: 'grids', nome: 'Treinos de Grids', texto: 'Exercício, passo e estrelas' },
  { id: 'fitness', nome: 'Treinos de Fitness', texto: 'Treino, exercícios e estrelas' },
  { id: 'provas', nome: 'Provas e resultados', texto: 'Cada prova com as mangas' },
  { id: 'aulas', nome: 'Aulas com treinador', texto: 'Quantas aulas, horas e quanto paguei' },
  { id: 'saude', nome: 'Saúde', texto: 'Vacinas, desparasitações, fisioterapia' },
]
