import type { EstadoTreino } from './tipos'
import type { ExercicioGrid } from './grids'
import { nomeCurtoGrid } from './grids'

/** Um treino de Grids (à parte do treino de Agility). */
export type TreinoGrid = {
  id: string
  cao_id: string
  data: string
  estado: EstadoTreino
  exercicio_id: string | null
  passo: string | null
  estrelas: number | null
  nota: string | null
  motivo_tipo?: string | null
  criado_em: string
}

/** Nome curto do exercício + passo, ex.: "U3 · Memória muscular · Passo 2". */
export function tituloTreinoGrid(t: Pick<TreinoGrid, 'exercicio_id' | 'passo'>, exercicios: ExercicioGrid[] | null): string {
  const e = exercicios?.find((x) => x.id === t.exercicio_id)
  const nome = e ? nomeCurtoGrid(e) : 'Grids'
  return t.passo ? `${nome} · ${t.passo}` : nome
}
