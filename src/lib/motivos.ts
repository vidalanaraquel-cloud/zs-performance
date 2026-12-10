// Motivos de um toque para um treino cancelado ou um descanso forçado.
// Servem para a Evolução mostrar a percentagem de cada motivo.

export type MotivoTipo = 'tempo' | 'cansado' | 'sem_tempo' | 'sem_local' | 'outro'

export const MOTIVOS: { id: MotivoTipo; icone: string; nome: string }[] = [
  { id: 'tempo', icone: '🌧️', nome: 'Chuva / tempo' },
  { id: 'cansado', icone: '🤕', nome: 'Cão cansado ou dorido' },
  { id: 'sem_tempo', icone: '⏰', nome: 'Eu sem tempo' },
  { id: 'sem_local', icone: '📍', nome: 'Sem local' },
  { id: 'outro', icone: '✏️', nome: 'Outro' },
]

export const nomeMotivo = (id: string | null | undefined) => {
  const m = MOTIVOS.find((x) => x.id === id)
  return m ? `${m.icone} ${m.nome}` : null
}

/** Texto curto para o diário: "🌧️ Chuva / tempo · muito vento" */
export function textoMotivo(tipo: string | null | undefined, texto: string | null | undefined) {
  const n = tipo && tipo !== 'outro' ? nomeMotivo(tipo) : null
  return [n, texto?.trim() || (tipo === 'outro' ? 'Outro' : null)].filter(Boolean).join(' · ') || null
}
