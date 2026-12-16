import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import type { ExercicioFitness, ModeloFitness, Plataforma, ProgramaFitness, SessaoFitness, Superficies } from './tipos'

/** Colunas de uma sessão de fitness com os seus exercícios. */
export const SELECAO_FITNESS = '*, sessao_fitness_linhas(id, exercicio_id, nome, aquecimento, ordem, repeticoes, plataforma_ids, superficies)'

const porOrdem = <T extends { ordem: number }>(a: T, b: T) => a.ordem - b.ordem

/** Os treinos de todos os programas, por ordem (programa, semana, número), com os exercícios ordenados. */
export function useProgramas() {
  const [programas, setProgramas] = useState<ProgramaFitness[] | null>(null)
  const [modelos, setModelos] = useState<ModeloFitness[] | null>(null)
  useEffect(() => {
    supabase.from('fitness_programas').select('*').order('ordem').order('criado_em').then(({ data }) => {
      const progs = (data as ProgramaFitness[]) ?? []
      setProgramas(progs)
      supabase.from('fitness_modelos').select('*, fitness_modelo_linhas(id, exercicio_id, nome, aquecimento, ordem, superficies)').order('semana').order('numero').then(({ data: ms }) => {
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
    supabase.from('fitness_exercicios').select('*').is('juntado_a', null).order('ordem').order('nome').then(({ data }) => setLista((data as ExercicioFitness[]) ?? []))
  }, [])
  return lista
}

/**
 * Em que níveis do programa aparece cada exercício, e o seu código ("1.1", "7.3"…):
 * o código é o primeiro nível em que aparece + a ordem de chegada nesse nível
 * (pela ordem dos treinos X.1, X.2, X.3 e dos exercícios dentro de cada treino).
 */
export type NiveisExercicios = Map<string, { niveis: number[]; codigo: string; /** Plataformas usadas em cada nível (ex.: 7 → ["Inclinada", "Cubo"]). */ variantes?: Map<number, string[]> }>
let niveisCache: Promise<NiveisExercicios> | null = null
function carregarNiveis(): Promise<NiveisExercicios> {
  niveisCache ??= Promise.resolve(
    supabase.from('fitness_modelo_linhas').select('exercicio_id, ordem, aquecimento, superficies, fitness_modelos(semana, numero)').then(({ data, error }) => {
      if (error) niveisCache = null
      type M = { semana: number; numero: number }
      const linhas = ((data ?? []) as { exercicio_id: string | null; ordem: number; aquecimento: boolean; superficies?: Superficies | null; fitness_modelos: M | M[] | null }[])
        .map((l) => ({ ...l, m: Array.isArray(l.fitness_modelos) ? l.fitness_modelos[0] : l.fitness_modelos }))
        .filter((l): l is typeof l & { exercicio_id: string; m: M } => !!l.exercicio_id && !!l.m)
        .sort((x, y) => x.m.semana - y.m.semana || x.m.numero - y.m.numero || Number(y.aquecimento) - Number(x.aquecimento) || x.ordem - y.ordem)
      const mapa: NiveisExercicios = new Map()
      const contador = new Map<number, number>()
      for (const l of linhas) {
        const atual = mapa.get(l.exercicio_id)
        if (!atual) {
          const n = (contador.get(l.m.semana) ?? 0) + 1
          contador.set(l.m.semana, n)
          mapa.set(l.exercicio_id, { niveis: [l.m.semana], codigo: `${l.m.semana}.${n}` })
        } else if (!atual.niveis.includes(l.m.semana)) atual.niveis.push(l.m.semana)
        const sup = textoSuperficies(l.superficies)
        if (sup) {
          const info = mapa.get(l.exercicio_id)!
          info.variantes ??= new Map()
          const lista = info.variantes.get(l.m.semana) ?? []
          if (!lista.includes(sup)) info.variantes.set(l.m.semana, [...lista, sup])
        }
      }
      return mapa
    }),
  )
  return niveisCache
}

/** Níveis e código de cada exercício (id do exercício → { níveis por ordem, código }). */
export function useNiveisExercicios() {
  const [mapa, setMapa] = useState<NiveisExercicios | null>(null)
  useEffect(() => { carregarNiveis().then(setMapa) }, [])
  return mapa
}

/** "Nível 2" ou "Níveis 1 · 3 · 5" (ou null se o exercício não está em nenhum nível). */
export const textoNiveis = (info?: { niveis: number[] }) =>
  info?.niveis.length ? `${info.niveis.length === 1 ? 'Nível' : 'Níveis'} ${info.niveis.join(' · ')}` : null

/** "1.3 Senta - Em pé" (o código à frente do nome, quando o exercício está no programa). */
export const nomeComCodigo = (nome: string, info?: { codigo: string }) => (info ? `${info.codigo} ${nome}` : nome)

/** Ordena exercícios pelo código (1.1, 1.2 … 7.x) e põe os que não estão no programa no fim, por nome. */
export function compararPorCodigo(mapa: NiveisExercicios | null) {
  const chave = (id: string) => {
    const c = mapa?.get(id)?.codigo
    if (!c) return [Infinity, 0]
    const [n, i] = c.split('.').map(Number)
    return [n, i]
  }
  return (a: { id: string; nome: string }, b: { id: string; nome: string }) => {
    const [na, ia] = chave(a.id), [nb, ib] = chave(b.id)
    return na - nb || ia - ib || a.nome.localeCompare(b.nome, 'pt')
  }
}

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

/**
 * Os nomes das fichas têm duas partes: o que fica quieto e o que o cão faz,
 * separadas por "→" (ex.: "Patas de trás quietas → Frente passa de lado…").
 */
export function partesNome(nome: string): { antes: string | null; acao: string } {
  const i = nome.indexOf('→')
  if (i < 0) return { antes: null, acao: nome.trim() }
  return { antes: nome.slice(0, i).trim() || null, acao: nome.slice(i + 1).trim() }
}

/** "Inclinada" ou "frente: Cubo · trás: Fixa" (o que foi escolhido num exercício). */
export function textoSuperficies(sup?: Superficies | null): string | null {
  const v = Object.entries(sup ?? {}).filter(([, x]) => x)
  if (!v.length) return null
  if (v.length === 1) return v[0][1]
  const nomes: Record<string, string> = { frente: 'frente', tras: 'trás', todas: '' }
  return v.map(([k, x]) => (nomes[k] ? `${nomes[k]}: ${x}` : x)).join(' · ')
}

/** Nome curto de um exercício feito, para listas e resumos: "Frente passa de lado… · Inclinada". */
export function nomeExercicioCurto(l: { nome: string; superficies?: Superficies | null }): string {
  const sup = textoSuperficies(l.superficies)
  return partesNome(l.nome).acao + (sup ? ` · ${sup}` : '')
}
