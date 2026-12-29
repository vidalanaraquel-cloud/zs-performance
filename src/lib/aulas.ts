import { supabase } from './supabase'
import type { Treino } from './tipos'

/*
 * Aulas com treinador (Ana, 29/12): quantas horas e quanto custaram. Paga-se à aula, um valor pelos dois cães.
 * Uma aula = mesmo dia + mesmo treinador. Cada cão tem o seu registo, com o mesmo valor: conta-se uma vez só.
 */
export type LinhaAula = Pick<Treino, 'id' | 'data' | 'estado' | 'treinador' | 'duracao_min' | 'aula_min' | 'aula_valor'>
export type Aula = { data: string; treinador: string; min: number | null; valor: number | null }

const semAcentos = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/\s+/g, ' ')
export const mesmoTreinador = (a: string | null | undefined, b: string | null | undefined) => semAcentos(a ?? '') === semAcentos(b ?? '')
export const mesmaAula = (a: Pick<LinhaAula, 'data' | 'treinador'>, b: Pick<LinhaAula, 'data' | 'treinador'>) => a.data === b.data && mesmoTreinador(a.treinador, b.treinador)

/** Todos os treinos com treinador (para sugerir nomes e lembrar o último valor). */
export async function lerAulas(): Promise<LinhaAula[]> {
  const { data, error } = await supabase.from('treinos_agility').select('id, data, estado, treinador, duracao_min, aula_min, aula_valor')
    .not('treinador', 'is', null).order('data', { ascending: false }).limit(5000)
  if (error) throw error
  return (data as LinhaAula[]) ?? []
}

/** Aulas de antes da app (só dia, duração e valor): contam nos totais, mas não são treinos dos cães. */
export async function lerAulasAntigas(): Promise<LinhaAula[]> {
  const { data, error } = await supabase.from('aulas_antigas').select('id, data, treinador, aula_min, aula_valor').limit(5000)
  if (error) throw error
  return ((data as Omit<LinhaAula, 'estado' | 'duracao_min'>[]) ?? []).map((a) => ({ ...a, estado: 'realizado', duracao_min: null }))
}

/** Junta os registos dos cães em aulas. Sem a duração da aula, soma o tempo de cada cão. */
export function juntarAulas(linhas: LinhaAula[]): Aula[] {
  const grupos = new Map<string, LinhaAula[]>()
  for (const l of linhas) {
    if (l.estado !== 'realizado' || !l.treinador?.trim()) continue
    const chave = `${l.data}|${semAcentos(l.treinador)}`
    grupos.set(chave, [...(grupos.get(chave) ?? []), l])
  }
  return [...grupos.values()].map((g) => {
    const mins = g.flatMap((l) => (l.aula_min != null ? [Number(l.aula_min)] : []))
    const valores = g.flatMap((l) => (l.aula_valor != null ? [Number(l.aula_valor)] : []))
    return {
      data: g[0].data, treinador: g[0].treinador!.trim(),
      min: mins.length ? Math.max(...mins) : g.reduce((s, l) => s + (l.duracao_min ?? 0), 0) || null,
      valor: valores.length ? Math.max(...valores) : null,
    }
  }).sort((a, b) => b.data.localeCompare(a.data))
}

export type TotalTreinador = { nome: string; aulas: number; min: number; valor: number; semMin: number; semValor: number }

/** Total de cada treinador (o que tem mais aulas primeiro). */
export function totaisPorTreinador(aulas: Aula[]): TotalTreinador[] {
  const totais: TotalTreinador[] = []
  for (const a of aulas) {
    let t = totais.find((x) => mesmoTreinador(x.nome, a.treinador))
    if (!t) totais.push(t = { nome: a.treinador, aulas: 0, min: 0, valor: 0, semMin: 0, semValor: 0 })
    t.aulas++
    if (a.min == null) t.semMin++; else t.min += a.min
    if (a.valor == null) t.semValor++; else t.valor += a.valor
  }
  return totais.sort((a, b) => b.aulas - a.aulas || a.nome.localeCompare(b.nome, 'pt'))
}

export const textoHoras = (min: number) => {
  const h = Math.floor(min / 60), m = min % 60
  return h ? `${h} h${m ? ` ${String(m).padStart(2, '0')}` : ''}` : `${m} min`
}
export const textoEuros = (v: number) => `${(Number.isInteger(v) ? String(v) : v.toFixed(2).replace('.', ','))} €`

/**
 * "24 aulas · 36 h"; com euros só no PDF ("… · 600 €"). A Ana mostra a app a outras pessoas e não quer que vejam
 * quanto paga (29/12): o valor nunca aparece na Evolução, no Diário nem no Calendário.
 */
export const textoTotal = (t: TotalTreinador, comEuros = false) => [
  `${t.aulas} ${t.aulas === 1 ? 'aula' : 'aulas'}`, t.semMin < t.aulas ? textoHoras(t.min) : '', comEuros && t.semValor < t.aulas ? textoEuros(t.valor) : '',
].filter(Boolean).join(' · ')

/** O que ficou por apontar, para o total não enganar. */
export const textoEmFalta = (t: TotalTreinador, comEuros = false) => {
  const em = (n: number) => (n === t.aulas ? '' : ` em ${n} ${n === 1 ? 'aula' : 'aulas'}`)
  const partes = [t.semMin ? `a duração${em(t.semMin)}` : '', comEuros && t.semValor ? `o valor${em(t.semValor)}` : ''].filter(Boolean)
  return partes.length ? `Falta ${partes.join(' e ')}` : ''
}
