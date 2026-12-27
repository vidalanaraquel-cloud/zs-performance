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
  /** Os passos feitos nesse treino, um por linha (ver passosDoTreino). */
  passo: string | null
  estrelas: number | null
  nota: string | null
  motivo_tipo?: string | null
  criado_em: string
}

/*
 * Vários passos do mesmo exercício são um só treino (pedido da Ana, 27/12). Ficam em "passo", um por linha
 * (não separados por "+", porque há passos como "Passo 3 + regulador").
 */
export const passosDoTreino = (passo: string | null | undefined): string[] => (passo ?? '').split('\n').filter(Boolean)

/** Junta os passos pela ordem da ficha, para dois treinos com os mesmos passos ficarem sempre iguais. */
export function juntarPassos(passos: string[], ex: ExercicioGrid | undefined): string | null {
  const ordem = (ex?.passos ?? []).map((p) => p.nome)
  const lugar = (n: string) => (ordem.includes(n) ? ordem.indexOf(n) : ordem.length)
  return [...passos].sort((a, b) => lugar(a) - lugar(b)).join('\n') || null
}

const PLURAIS: Record<string, string> = { Passo: 'Passos', Lição: 'Lições', Chegada: 'Chegadas' }

/** "Passo 1" + "Passo 2" → "Passos 1 e 2". */
export function textoPassos(passo: string | null | undefined): string {
  const lista = passosDoTreino(passo)
  if (lista.length < 2) return lista[0] ?? ''
  const palavra = lista[0].split(' ')[0]
  const plural = lista.every((p) => p.startsWith(`${palavra} `)) ? PLURAIS[palavra] : undefined
  const nomes = plural ? lista.map((p) => p.slice(palavra.length + 1)) : lista
  return `${plural ? `${plural} ` : ''}${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`
}

/** Nome curto do exercício + passos, ex.: "U3 · Memória muscular · Passos 1 e 2". */
export function tituloTreinoGrid(t: Pick<TreinoGrid, 'exercicio_id' | 'passo'>, exercicios: ExercicioGrid[] | null): string {
  const e = exercicios?.find((x) => x.id === t.exercicio_id)
  const nome = e ? nomeCurtoGrid(e) : 'Grids'
  const passos = textoPassos(t.passo)
  return passos ? `${nome} · ${passos}` : nome
}
