import { nomeCurto, pontas } from './dados'
import type { Competencia, Treino } from './tipos'

/*
 * O que se treinou no Agility, arrumado para ler (pedido da Ana, 27/12): regista-se uma coisa de cada vez,
 * mas vê-se um só cartão por cão e por dia, com uma linha por coisa treinada. Os registos ficam separados.
 */

/** Uma linha do cartão: o que se treinou e as suas estrelas. Tocar abre o treino `treinoId`. */
export type CoisaTreinada = { chave: string; treinoId: string; nome: string; estrelas: number | null; treinador: string | null }

/** Só os treinos feitos se juntam: planeados, cancelados, trilhos e descansos ficam como estão. */
export const juntaSe = (t: Treino) => t.estado === 'realizado' && (t.categoria ?? 'treino') === 'treino'

export function coisasTreinadas(t: Treino, competencias: Competencia[]): CoisaTreinada[] {
  const base = { treinoId: t.id, treinador: t.treinador ?? null }
  const escolhas = t.treino_competencias ?? []
  const lista = pontas(competencias, escolhas.map((c) => c.competencia_id))
    .map((id) => ({ id, nome: nomeCurto(competencias, id), estrelas: escolhas.find((c) => c.competencia_id === id)?.estrelas ?? null })).filter((x) => x.nome)
  // Várias coisas no mesmo treino, cada uma com as suas estrelas: uma linha para cada
  if (lista.length > 1 && lista.some((x) => x.estrelas != null)) return lista.map((x) => ({ ...base, chave: `${t.id}:${x.id}`, nome: x.nome, estrelas: x.estrelas }))
  // Senão, uma linha só
  // Enquanto a lista de nomes não chega, não se inventa um nome
  const nome = lista.map((x) => x.nome).join(' · ') || (competencias.length === 0 && escolhas.length > 0 ? '' : t.tipo || 'Treino')
  return [{ ...base, chave: t.id, nome, estrelas: lista[0]?.estrelas ?? null }]
}

/** Junta os treinos feitos do mesmo cão no mesmo dia, no lugar do primeiro; dentro do cartão, pela ordem em que foram registados. */
export function juntarTreinosDia(lista: Treino[]): Treino[][] {
  const grupos: Treino[][] = []
  for (const t of lista) {
    const g = juntaSe(t) ? grupos.find((x) => juntaSe(x[0]) && x[0].cao_id === t.cao_id && x[0].data === t.data) : undefined
    if (g) g.push(t); else grupos.push([t])
  }
  for (const g of grupos) g.sort((a, b) => a.criado_em.localeCompare(b.criado_em))
  return grupos
}

/** Os mesmos exercícios, sem olhar à ordem. */
export const mesmaLista = (a: string[], b: string[]) => JSON.stringify([...new Set(a)].sort()) === JSON.stringify([...new Set(b)].sort())

/**
 * O que se registou é o treino que estava planeado? Sim se o plano não dizia exercícios, ou se há pelo menos um em comum
 * (também conta "Slalom" com "Slalom › 4 varas"). Se não há nada em comum, são dois treinos diferentes.
 */
export function mesmoTreino(competencias: Competencia[], plano: string[], feito: string[]): boolean {
  if (plano.length === 0) return true
  return pontas(competencias, plano).some((id) => feito.includes(id)) || pontas(competencias, feito).some((id) => plano.includes(id))
}
