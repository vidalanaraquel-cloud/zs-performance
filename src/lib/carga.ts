import { segundaDe, somarDias } from './datas'
import type { Competicao } from './tipos'

/**
 * Gestão da carga de provas (pesquisa de 15/12, aprovada pela Ana):
 * - no máximo 2 fins de semana de provas seguidos, depois 1 livre;
 * - descanso depois da prova conforme o tamanho (1 dia → só hoje, 2 → 2 dias, 3 ou mais / 2.º seguido → 3 dias);
 * - semana leve antes de uma prova ⭐; semana de recuperação entre provas seguidas.
 * Uma "semana com prova" é a semana (segunda a domingo) em que o cão tem pelo menos um dia de prova
 * Planeada, Inscrita ou Realizada. Assim uma prova numa quinta (Taça) conta para esse fim de semana.
 */
export const MAX_SEGUIDOS = 2

/** Provas que contam para a carga (não conta Cancelada nem Não vou/Não fui). */
export const contaParaCarga = (p: Competicao) => p.estado === 'planeada' || p.estado === 'inscrita' || p.estado === 'realizada'

export type SemanaProvas = { segunda: string; provas: Competicao[] }

/** As semanas com provas de um cão, por ordem. */
export function semanasComProvas(provas: Competicao[]): SemanaProvas[] {
  const mapa = new Map<string, Competicao[]>()
  for (const p of provas.filter(contaParaCarga).sort((a, b) => a.data.localeCompare(b.data))) {
    const s = segundaDe(p.data)
    mapa.set(s, [...(mapa.get(s) ?? []), p])
  }
  return [...mapa.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([segunda, provas]) => ({ segunda, provas }))
}

/** Junta semanas seguidas em blocos: [[sem1, sem2], [sem5], …]. */
export function blocosSeguidos(semanas: SemanaProvas[]): SemanaProvas[][] {
  const blocos: SemanaProvas[][] = []
  for (const s of semanas) {
    const ultimo = blocos[blocos.length - 1]
    if (ultimo && somarDias(ultimo[ultimo.length - 1].segunda, 7) === s.segunda) ultimo.push(s)
    else blocos.push([s])
  }
  return blocos
}

/** O bloco de semanas seguidas a que pertence uma semana (vazio se não tem provas). */
export function blocoDaSemana(semanas: SemanaProvas[], segunda: string): SemanaProvas[] {
  return blocosSeguidos(semanas).find((b) => b.some((s) => s.segunda === segunda)) ?? []
}

/** Dias de descanso recomendados depois de um fim de semana de provas. */
export function descansoRecomendado(diasDeProva: number, segundoSeguido: boolean): 1 | 2 | 3 {
  if (diasDeProva >= 3 || segundoSeguido) return 3
  return diasDeProva >= 2 ? 2 : 1
}

/** Dias distintos de prova de uma lista. */
export const diasDistintos = (provas: Competicao[]) => new Set(provas.map((p) => p.data)).size
