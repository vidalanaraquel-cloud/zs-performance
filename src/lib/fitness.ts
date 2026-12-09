import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import type { ExercicioFitness, ModeloFitness, Plataforma, ProgramaFitness, SessaoFitness } from './tipos'

/** Colunas de uma sessão de fitness com os seus exercícios. */
export const SELECAO_FITNESS = '*, sessao_fitness_linhas(id, exercicio_id, nome, aquecimento, ordem, repeticoes, plataforma_ids)'

const porOrdem = <T extends { ordem: number }>(a: T, b: T) => a.ordem - b.ordem

/** Os treinos de todos os programas, por ordem (programa, semana, número), com os exercícios ordenados. */
export function useProgramas() {
  const [programas, setProgramas] = useState<ProgramaFitness[] | null>(null)
  const [modelos, setModelos] = useState<ModeloFitness[] | null>(null)
  useEffect(() => {
    supabase.from('fitness_programas').select('*').order('ordem').order('criado_em').then(({ data }) => {
      const progs = (data as ProgramaFitness[]) ?? []
      setProgramas(progs)
      supabase.from('fitness_modelos').select('*, fitness_modelo_linhas(id, exercicio_id, nome, aquecimento, ordem)').order('semana').order('numero').then(({ data: ms }) => {
        const lista = ((ms as ModeloFitness[]) ?? []).map((m) => ({ ...m, fitness_modelo_linhas: [...(m.fitness_modelo_linhas ?? [])].sort(porOrdem) }))
        const pos = (id: string) => progs.findIndex((p) => p.id === id)
        lista.sort((a, b) => pos(a.programa_id) - pos(b.programa_id) || a.semana - b.semana || a.numero - b.numero)
        setModelos(lista)
      })
    })
  }, [])
  return { programas, modelos }
}

export function useExercicios() {
  const [lista, setLista] = useState<ExercicioFitness[] | null>(null)
  useEffect(() => {
    supabase.from('fitness_exercicios').select('*').order('ordem').order('nome').then(({ data }) => setLista((data as ExercicioFitness[]) ?? []))
  }, [])
  return lista
}

/** Em que níveis do programa aparece cada exercício (id do exercício → níveis por ordem). */
let niveisCache: Promise<Map<string, number[]>> | null = null
export function useNiveisExercicios() {
  const [mapa, setMapa] = useState<Map<string, number[]> | null>(null)
  useEffect(() => {
    niveisCache ??= Promise.resolve(
      supabase.from('fitness_modelo_linhas').select('exercicio_id, fitness_modelos(semana)').then(({ data, error }) => {
        if (error) niveisCache = null
        const m = new Map<string, number[]>()
        for (const l of (data ?? []) as { exercicio_id: string | null; fitness_modelos: { semana: number } | { semana: number }[] | null }[]) {
          const modelo = Array.isArray(l.fitness_modelos) ? l.fitness_modelos[0] : l.fitness_modelos
          if (!l.exercicio_id || !modelo) continue
          const lista = m.get(l.exercicio_id) ?? []
          if (!lista.includes(modelo.semana)) lista.push(modelo.semana)
          m.set(l.exercicio_id, lista.sort((a, b) => a - b))
        }
        return m
      }),
    )
    niveisCache.then(setMapa)
  }, [])
  return mapa
}

/** "Nível 2 · Nível 7" (ou null se o exercício não está em nenhum nível). */
export const textoNiveis = (niveis?: number[]) => (niveis?.length ? niveis.map((n) => `Nível ${n}`).join(' · ') : null)

/** A lista de plataformas do utilizador (ativas e escondidas). */
export function usePlataformas(versao = 0) {
  const [lista, setLista] = useState<Plataforma[] | null>(null)
  useEffect(() => {
    supabase.from('fitness_plataformas').select('*').order('ordem').order('criado_em').then(({ data }) => setLista((data as Plataforma[]) ?? []))
  }, [versao])
  return lista
}

/** "Treino 2.3 · Cardio" (o primeiro número é o nível). */
export function tituloModelo(m: ModeloFitness): string {
  return [`Treino ${m.semana}.${m.numero}`, m.tipo].filter(Boolean).join(' · ')
}

/** Títulos antigos guardados nas sessões começavam por "Semana N · ". */
export const limparTitulo = (t: string | null) => (t ?? '').replace(/^Semana \d+ · /, '') || null

/** O próximo treino do programa para este cão: o primeiro que ainda não fez (cada cão vai ao seu ritmo). */
export function proximoModelo(modelos: ModeloFitness[], sessoes: Pick<SessaoFitness, 'modelo_id' | 'estado' | 'cao_id'>[], caoId: string): ModeloFitness | null {
  const feitos = new Set(sessoes.filter((s) => s.cao_id === caoId && s.estado === 'realizado' && s.modelo_id).map((s) => s.modelo_id))
  return modelos.find((m) => !feitos.has(m.id)) ?? null
}

/** Quantos treinos do programa este cão já fez. */
export function treinosFeitos(modelos: ModeloFitness[], sessoes: Pick<SessaoFitness, 'modelo_id' | 'estado' | 'cao_id'>[], caoId: string): number {
  const ids = new Set(modelos.map((m) => m.id))
  return new Set(sessoes.filter((s) => s.cao_id === caoId && s.estado === 'realizado' && s.modelo_id && ids.has(s.modelo_id)).map((s) => s.modelo_id)).size
}
