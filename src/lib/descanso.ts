import { pacote } from './pacote'
import { somarDias } from './datas'
import { diasEntre } from './evolucao'

// ---------------------------------------------------------------------------
// Regras do descanso. Os números estão TODOS aqui, para ser fácil mudar.
// ---------------------------------------------------------------------------

/** Dias sem Agility recomendados em cada 30 dias (cerca de 2 por semana). */
export const DESCANSO_POR_30_DIAS = 8
/** Com menos dias do que isto (início do mês) ainda não se compara com o recomendado. */
export const DIAS_MINIMOS_RECOMENDADO = 7
/** Ao fim de quantos dias seguidos de treino aparece o aviso "precisa de descansar". */
export const DIAS_SEGUIDOS_AVISO = 3

/*
 * O que conta como "dia de treino" (esforço) — pedido da Ana, 18/12: só o que dá carga ao cão:
 *  - treino de Agility feito (os Trilhos não contam: são passeio)
 *  - dia de prova (inscrita ou feita)
 * Fitness e Grids NÃO contam: são preparação física, não carregam o cão.
 * Todos os outros são "dias sem Agility": é com eles que se compara o recomendado (8 em cada 30).
 *
 * "Dia de descanso" (pedido da Ana, 22/12) é mais estreito: um dia sem Agility, sem provas, sem Fitness
 * e sem Grids. Só trilho conta como descanso, mesmo que não se tenha registado "Descanso".
 */

export type DiaEsforco = { cao_id: string; data: string }

/** Dias sem Agility recomendados para um período com este número de dias. */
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
 * Hoje só conta quando acabar, ou logo que tenha Agility/prova ou um descanso apontado (Ana, 1/1/2027).
 * `descansosApontados`: dias com "Descanso" registado.
 * `preparacao`: dias com Fitness ou Grids feitos. Contam como dias sem Agility, mas não como descanso.
 */
export function resumoDescanso(esforco: DiaEsforco[], preparacao: DiaEsforco[], descansosApontados: DiaEsforco[], caoId: string, de: string, fim: string, hoje: string, primeiroRegisto?: string) {
  if (!primeiroRegisto) return null
  const inicio = primeiroRegisto > de ? primeiroRegisto : de
  let ate = fim < hoje ? fim : hoje
  if (ate < inicio) return null
  const hojeFechado = [...esforco, ...descansosApontados].some((x) => x.cao_id === caoId && x.data === hoje)
  if (ate === hoje && !hojeFechado) ate = somarDias(hoje, -1)
  const total = diasEntre(inicio, ate) + 1 // 0 no primeiro dia do período, enquanto hoje não conta
  const diasCom = (l: DiaEsforco[]) => new Set(l.filter((x) => x.cao_id === caoId && x.data >= inicio && x.data <= ate).map((x) => x.data)).size
  const semAgility = total - diasCom(esforco)
  const descanso = total - diasCom([...esforco, ...preparacao])
  const recomendado = total < DIAS_MINIMOS_RECOMENDADO ? 0 : descansoRecomendado(total)
  return { total, descanso, semAgility, recomendado, poucos: semAgility < recomendado }
}
