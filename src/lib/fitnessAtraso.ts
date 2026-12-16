import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import { hojeISO, somarDias } from './datas'
import { diasEntre, ZONAS, zonasDe } from './evolucao'
import type { ExercicioFitness, ModeloFitness } from './tipos'
import { nomeExercicioCurto } from './fitness'

/**
 * "Há mais tempo sem treinar" no Fitness: para cada cão, há quantos dias trabalhou
 * cada parte do corpo (Core, Parte traseira…) e cada exercício. Serve para sugerir
 * o que treinar a seguir, para não treinar sempre o mesmo.
 */

/** Dias sem fazer um treino do programa a partir dos quais ele é sugerido outra vez. */
export const DIAS_ATRASO = 7

/**
 * Máximo de dias sem trabalhar cada parte do corpo, para um cão de agility (16/12, pedido da Ana).
 * Baseado nas recomendações de condicionamento canino (AKC, Fenzi, artigos de medicina desportiva canina):
 * core e parte de trás (o "motor" das acelerações, saltos e viragens) 2 a 3 vezes por semana;
 * parte da frente/ombros (aterragens e travagens) e coordenação/equilíbrio cerca de 2 vezes por semana;
 * flexibilidade pelo menos 1 vez por semana. Passado o limite, a parte aparece em aviso.
 */
export const LIMITE_ZONA: Record<string, number> = {
  'Core': 4,
  'Parte traseira': 4,
  'Parte da frente e ombros': 5,
  'Coordenação': 5,
  'Flexibilidade': 7,
}
/** A parte do corpo passou o seu limite (ou nunca foi treinada). */
export const emAtraso = (z: ZonaAtraso) => z.dias === null || z.dias > (LIMITE_ZONA[z.nome] ?? 7)
/** Quantos dias passou do limite (para ordenar: a mais atrasada primeiro). */
const excesso = (z: ZonaAtraso) => (z.dias === null ? Infinity : z.dias - (LIMITE_ZONA[z.nome] ?? 7))

export type ZonaAtraso = { nome: string; dias: number | null }
export type AtrasoCao = {
  /** Partes do corpo, da que está há mais tempo sem treinar para a mais recente (nunca = primeiro). */
  zonas: ZonaAtraso[]
  /** Última data de cada exercício (id → data). */
  ultimoExercicio: Map<string, string>
  /** Última data de cada treino do programa (id → data). */
  ultimoModelo: Map<string, string>
  temFitness: boolean
}

type Linha = { exercicio_id: string | null }
type Sessao = { cao_id: string; data: string; modelo_id: string | null; sessao_fitness_linhas: Linha[] | null }

/** Calcula o atraso de um cão a partir das sessões feitas (as mais recentes primeiro). */
export function calcularAtraso(sessoes: Sessao[], caoId: string, exercicios: ExercicioFitness[], hoje: string): AtrasoCao {
  const zonasEx = new Map(exercicios.map((e) => [e.id, zonasDe(e.o_que_trabalha)]))
  const ultimaZona = new Map<string, string>()
  const ultimoExercicio = new Map<string, string>()
  const ultimoModelo = new Map<string, string>()
  let temFitness = false
  for (const s of sessoes) {
    if (s.cao_id !== caoId) continue
    temFitness = true
    if (s.modelo_id && !ultimoModelo.has(s.modelo_id)) ultimoModelo.set(s.modelo_id, s.data)
    for (const l of s.sessao_fitness_linhas ?? []) {
      if (!l.exercicio_id) continue
      if (!ultimoExercicio.has(l.exercicio_id)) ultimoExercicio.set(l.exercicio_id, s.data)
      for (const z of zonasEx.get(l.exercicio_id) ?? []) if (!ultimaZona.has(z)) ultimaZona.set(z, s.data)
    }
  }
  const zonas = ZONAS.map((z) => {
    const d = ultimaZona.get(z.nome)
    return { nome: z.nome, dias: d ? diasEntre(d, hoje) : null }
  }).sort((a, b) => excesso(b) - excesso(a))
  return { zonas, ultimoExercicio, ultimoModelo, temFitness }
}

/** Junta vários cães (registo para os dois): conta o que está há mais tempo em qualquer um deles. */
export function juntarAtrasos(lista: AtrasoCao[]): AtrasoCao | null {
  if (lista.length === 0) return null
  if (lista.length === 1) return lista[0]
  const mais = (a: number | null, b: number | null) => (a === null || b === null ? null : Math.max(a, b))
  const zonas = lista[0].zonas.map((z) => ({ nome: z.nome, dias: lista.reduce<number | null>((m, a) => mais(m, a.zonas.find((x) => x.nome === z.nome)?.dias ?? null), z.dias) }))
    .sort((a, b) => excesso(b) - excesso(a))
  const maisAntigo = (mapas: Map<string, string>[]) => {
    const r = new Map<string, string>()
    const ids = new Set(mapas.flatMap((m) => [...m.keys()]))
    // Só conta como "feito" se todos os cães o fizeram; a data é a mais antiga
    for (const id of ids) if (mapas.every((m) => m.has(id))) r.set(id, mapas.map((m) => m.get(id)!).sort()[0])
    return r
  }
  return { zonas, ultimoExercicio: maisAntigo(lista.map((a) => a.ultimoExercicio)), ultimoModelo: maisAntigo(lista.map((a) => a.ultimoModelo)), temFitness: lista.some((a) => a.temFitness) }
}

/** As sessões de Fitness feitas nos últimos 6 meses, dos cães pedidos. */
export function useAtrasoFitness(caoIds: string[], exercicios: ExercicioFitness[] | null) {
  const [sessoes, setSessoes] = useState<Sessao[] | null>(null)
  const hoje = hojeISO()
  const chave = [...caoIds].sort().join(',')
  useEffect(() => {
    if (!chave) { setSessoes([]); return }
    let ativo = true
    supabase.from('sessoes_fitness').select('cao_id, data, modelo_id, sessao_fitness_linhas(exercicio_id)')
      .in('cao_id', chave.split(',')).eq('estado', 'realizado').neq('categoria', 'descanso')
      .gte('data', somarDias(hoje, -180)).lte('data', hoje)
      .order('data', { ascending: false }).order('criado_em', { ascending: false })
      .then(({ data }) => { if (ativo) setSessoes((data as Sessao[]) ?? []) })
    return () => { ativo = false }
  }, [chave, hoje])
  if (!sessoes || !exercicios) return null
  return new Map(caoIds.map((id) => [id, calcularAtraso(sessoes, id, exercicios, hoje)]))
}

/** As partes do corpo a puxar: as 2 mais atrasadas, só as que passaram o seu limite (ou nunca feitas). */
export function zonasAPuxar(a: AtrasoCao): ZonaAtraso[] {
  return a.zonas.filter(emAtraso).slice(0, 2)
}

/** Exercícios de uma parte do corpo, os feitos há mais tempo (ou nunca) primeiro. */
export function exerciciosDaZona(a: AtrasoCao, exercicios: ExercicioFitness[], zona: string, hoje: string, excluir: string[] = []) {
  return exercicios.filter((e) => e.ativo && !excluir.includes(e.id) && zonasDe(e.o_que_trabalha).includes(zona))
    .map((e) => ({ e, zona, dias: a.ultimoExercicio.has(e.id) ? diasEntre(a.ultimoExercicio.get(e.id)!, hoje) : null }))
    // Preferir os feitos há mais tempo, depois os que trabalham só esta parte (não "Corpo inteiro")
    .sort((x, y) => (y.dias ?? 9999) - (x.dias ?? 9999) || zonasDe(x.e.o_que_trabalha).length - zonasDe(y.e.o_que_trabalha).length)
}

/** Exercícios sugeridos: trabalham as partes em atraso e foram feitos há mais tempo (ou nunca). */
export function sugerirExercicios(a: AtrasoCao, exercicios: ExercicioFitness[], jaEscolhidos: string[], hoje: string, n = 4): { e: ExercicioFitness; zona: string; dias: number | null }[] {
  const puxar = zonasAPuxar(a)
  const r: { e: ExercicioFitness; zona: string; dias: number | null }[] = []
  for (const z of puxar) {
    const candidatos = exerciciosDaZona(a, exercicios, z.nome, hoje, [...jaEscolhidos, ...r.map((x) => x.e.id)])
    r.push(...candidatos.slice(0, Math.ceil(n / puxar.length)))
  }
  return r.slice(0, n)
}

/** Nomes dos exercícios de um treino do programa que trabalham as partes em atraso. */
export function exerciciosEmAtrasoDoModelo(a: AtrasoCao, m: ModeloFitness, exercicios: ExercicioFitness[]): string[] {
  const puxar = zonasAPuxar(a).map((z) => z.nome)
  const zonasEx = new Map(exercicios.map((e) => [e.id, zonasDe(e.o_que_trabalha)]))
  return (m.fitness_modelo_linhas ?? []).filter((l) => !l.aquecimento && l.exercicio_id && puxar.some((z) => zonasEx.get(l.exercicio_id!)?.includes(z))).map((l) => nomeExercicioCurto(l))
}

/** Treinos do programa sugeridos: os que mais trabalham as partes em atraso, feitos há mais tempo (ou nunca). */
export function sugerirModelos(a: AtrasoCao, modelos: ModeloFitness[], exercicios: ExercicioFitness[], hoje: string, n = 3): ModeloFitness[] {
  const puxar = zonasAPuxar(a).map((z) => z.nome)
  if (puxar.length === 0) return []
  const zonasEx = new Map(exercicios.map((e) => [e.id, zonasDe(e.o_que_trabalha)]))
  const pontos = (m: ModeloFitness) => (m.fitness_modelo_linhas ?? []).filter((l) => !l.aquecimento)
    .reduce((t, l) => t + puxar.filter((z) => (l.exercicio_id && zonasEx.get(l.exercicio_id)?.includes(z))).length, 0)
  const dias = (m: ModeloFitness) => (a.ultimoModelo.has(m.id) ? diasEntre(a.ultimoModelo.get(m.id)!, hoje) : 9999)
  return modelos.map((m) => ({ m, p: pontos(m), d: dias(m) }))
    .filter((x) => x.p > 0 && x.d >= DIAS_ATRASO)
    .sort((x, y) => y.p - x.p || y.d - x.d)
    .slice(0, n).map((x) => x.m)
}

/** "há 9 dias", "ainda não" */
export const textoDias = (dias: number | null) => (dias === null ? 'ainda não treinou' : dias === 0 ? 'hoje' : dias === 1 ? 'ontem' : `há ${dias} dias`)
