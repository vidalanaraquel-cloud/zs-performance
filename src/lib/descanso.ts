import { pacote } from './pacote'
import { somarDias } from './datas'
import { diasEntre } from './evolucao'

// ---------------------------------------------------------------------------
// Regras do descanso. Os números estão TODOS aqui, para ser fácil mudar.
// ---------------------------------------------------------------------------

/** Dias de descanso recomendados em cada 30 dias (cerca de 2 por semana). */
export const DESCANSO_POR_30_DIAS = 8
/** Ao fim de quantos dias seguidos de treino aparece o aviso "precisa de descansar". */
export const DIAS_SEGUIDOS_AVISO = 3

/*
 * O que conta como "dia de treino" (esforço) — pedido da Ana, 18/12: só o que dá carga ao cão:
 *  - treino de Agility feito (os Trilhos não contam: são passeio)
 *  - dia de prova (inscrita ou feita)
 * Fitness e Grids NÃO contam: são preparação física, não carregam o cão.
 * Todos os outros dias são dias de descanso, mesmo que não se tenha registado "Descanso".
 */

export type DiaEsforco = { cao_id: string; data: string }

/** Descansos recomendados para um período com este número de dias. */
export const descansoRecomendado = (dias: number) => Math.round((dias * DESCANSO_POR_30_DIAS) / 30)

/** Os dias de treino (esforço) de cada cão entre duas datas, sem repetir. */
export async function diasDeEsforco(caoIds: string[], de: string, ate: string): Promise<DiaEsforco[]> {
  if (caoIds.length === 0) return []
  const db = await pacote()
  const [a, p] = await Promise.all([
    db.from('treinos_agility').select('cao_id, data').in('cao_id', caoIds).eq('estado', 'realizado').eq('categoria', 'treino').gte('data', de).lte('data', ate).limit(5000),
    db.from('competicoes').select('cao_id, data').in('cao_id', caoIds).in('estado', ['inscrita', 'realizada']).gte('data', de).lte('data', ate).limit(5000),
  ])
  const vistos = new Set<string>()
  const lista: DiaEsforco[] = []
  for (const r of [a, p]) {
    for (const x of (r.data as DiaEsforco[] | null) ?? []) {
      const k = `${x.cao_id}|${x.data}`
      if (vistos.has(k)) continue
      vistos.add(k)
      lista.push({ cao_id: x.cao_id, data: x.data })
    }
  }
  return lista
}

/**
 * Quantos dias seguidos de treino o cão leva até hoje.
 * Se hoje ainda não treinou, conta até ontem (hoje pode ser o dia de descanso).
 */
export function diasSeguidos(dias: Set<string>, hoje: string): { n: number; incluiHoje: boolean } {
  const incluiHoje = dias.has(hoje)
  let d = incluiHoje ? hoje : somarDias(hoje, -1)
  let n = 0
  while (dias.has(d) && n < 60) { n++; d = somarDias(d, -1) }
  return { n, incluiHoje }
}

/**
 * Resumo do descanso de um cão num período (só conta até hoje, e só a partir do
 * primeiro registo do cão na app, para não contar como descanso os dias antes de usar a app).
 */
export function resumoDescanso(esforco: DiaEsforco[], caoId: string, de: string, fim: string, hoje: string, primeiroRegisto?: string) {
  if (!primeiroRegisto) return null
  const inicio = primeiroRegisto > de ? primeiroRegisto : de
  const ate = fim < hoje ? fim : hoje
  if (ate < inicio) return null
  const total = diasEntre(inicio, ate) + 1
  const treinou = new Set(esforco.filter((x) => x.cao_id === caoId && x.data >= inicio && x.data <= ate).map((x) => x.data)).size
  const descanso = total - treinou
  const recomendado = descansoRecomendado(total)
  return { total, descanso, recomendado, poucos: descanso < recomendado }
}
