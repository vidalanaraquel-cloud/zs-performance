import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import { useCache } from './cache'
import type { EscolhaFitness, ExercicioFitness, ModeloFitness, Plataforma, ProgramaFitness, SessaoFitness, Superficies } from './tipos'

/** Colunas de uma sessão de fitness com os seus exercícios. */
export const SELECAO_FITNESS = '*, sessao_fitness_linhas(id, exercicio_id, nome, aquecimento, ordem, repeticoes, plataforma_ids, superficies)'

const porOrdem = <T extends { ordem: number }>(a: T, b: T) => a.ordem - b.ordem

/** Os treinos de todos os programas, por ordem (programa, semana, número), com os exercícios ordenados. */
export function useProgramas() {
  const r = useCache<{ programas: ProgramaFitness[]; modelos: ModeloFitness[] }>('programas', async () => {
    const [{ data }, { data: ms }] = await Promise.all([
      supabase.from('fitness_programas').select('*').order('ordem').order('criado_em'),
      supabase.from('fitness_modelos').select('*, fitness_modelo_linhas(id, exercicio_id, nome, aquecimento, ordem, superficies)').order('semana').order('numero'),
    ])
    const progs = (data as ProgramaFitness[]) ?? []
    const lista = ((ms as ModeloFitness[]) ?? []).map((m) => ({ ...m, fitness_modelo_linhas: [...(m.fitness_modelo_linhas ?? [])].sort(porOrdem) }))
    const pos = (id: string) => progs.findIndex((p) => p.id === id)
    lista.sort((a, b) => pos(a.programa_id) - pos(b.programa_id) || a.semana - b.semana || a.numero - b.numero)
    return { programas: progs, modelos: lista }
  })
  return { programas: r?.programas ?? null, modelos: r?.modelos ?? null }
}

export function useExercicios() {
  return useCache<ExercicioFitness[]>('exercicios', () =>
    supabase.from('fitness_exercicios').select('*').is('juntado_a', null).order('ordem').order('nome').then(({ data }) => (data as ExercicioFitness[]) ?? []))
}

/**
 * Em que níveis do programa aparece cada exercício, e o seu código ("1.1", "7.3"…):
 * o código é o primeiro nível em que aparece + a ordem de chegada nesse nível
 * (pela ordem dos treinos X.1, X.2, X.3 e dos exercícios dentro de cada treino).
 */
export type NiveisExercicios = Map<string, { niveis: number[]; codigo: string }>
let niveisCache: Promise<NiveisExercicios> | null = null
function carregarNiveis(): Promise<NiveisExercicios> {
  niveisCache ??= Promise.resolve(
    supabase.from('fitness_modelo_linhas').select('exercicio_id, ordem, aquecimento, fitness_modelos(semana, numero)').then(({ data, error }) => {
      if (error) niveisCache = null
      type M = { semana: number; numero: number }
      const linhas = ((data ?? []) as { exercicio_id: string | null; ordem: number; aquecimento: boolean; fitness_modelos: M | M[] | null }[])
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

/**
 * Repetições de cada opção quando se escolhem várias (ex.: Jump Box "Recorte + Out em extensão",
 * pedido da Ana 18/12): guardadas nas escolhas do exercício como "reps:<escolha>:<opção>" = "5".
 */
export const PREFIXO_REPS = 'reps:'
export const chaveReps = (escolha: string, opcao: string) => `${PREFIXO_REPS}${escolha}:${opcao}`

/** As opções de uma escolha que fazem sentido com o resto do que está escolhido (ex.: na Ponte não há Senta). */
export function opcoesVisiveis(x: EscolhaFitness, sup?: Superficies | null): string[] {
  return x.opcoes.filter((o) => {
    const c = x.condicoes?.[o]
    if (!c) return true
    const v = sup?.[c.chave] ?? ''
    return (!c.so || c.so.includes(v)) && !c.exceto?.includes(v)
  })
}

/** Tira das escolhas as opções que deixaram de fazer sentido (e as repetições por opção que já não contam). */
export function limparEscolhas(e: ExercicioFitness | undefined, sup: Superficies): { superficies: Superficies; mudou: boolean } {
  const nova = { ...sup }
  let mudou = false
  for (const x of e?.escolhas ?? []) {
    if (!x.condicoes || !nova[x.chave]) continue
    const antes = nova[x.chave].split(' + ')
    const visiveis = opcoesVisiveis(x, nova)
    // Só saem as opções com condição; o que já não existe na ficha fica como estava
    const ficam = antes.filter((o) => !x.condicoes![o] || visiveis.includes(o))
    if (ficam.length === antes.length) continue
    mudou = true
    if (ficam.length) nova[x.chave] = ficam.join(' + '); else delete nova[x.chave]
    for (const o of antes) if (ficam.length < 2 || !ficam.includes(o)) delete nova[chaveReps(x.chave, o)]
  }
  return { superficies: nova, mudou }
}

/** Escolhas com uma só opção já vêm preenchidas (ex.: Flexões, patas de trás sempre na inclinada). */
export function escolhasFixas(e: ExercicioFitness): Superficies | null {
  const r = Object.fromEntries((e.escolhas ?? []).filter((x) => x.opcoes.length === 1).map((x) => [x.chave, x.opcoes[0]]))
  return Object.keys(r).length ? r : null
}

/** As opções escolhidas numa escolha de várias, quando são 2 ou mais (cada uma leva as suas repetições). */
export function opcoesComReps(e: ExercicioFitness | undefined, sup?: Superficies | null): { chave: string; opcoes: string[] } | null {
  for (const x of e?.escolhas ?? []) {
    if (!x.multipla) continue
    const opcoes = (sup?.[x.chave] ?? '').split(' + ').filter(Boolean)
    if (opcoes.length >= 2) return { chave: x.chave, opcoes }
  }
  return null
}

/** "Inclinada" ou "frente: Cubo · trás: Fixa" (o que foi escolhido num exercício). */
export function textoSuperficies(sup?: Superficies | null): string | null {
  const v = Object.entries(sup ?? {}).filter(([k, x]) => x && !k.startsWith(PREFIXO_REPS))
  if (!v.length) return null
  // "Recorte ×5 + Out em extensão ×3" quando há repetições por opção
  const comReps = (k: string, x: string) => x.split(' + ').map((o) => { const n = sup?.[chaveReps(k, o)]; return n ? `${o} ×${n}` : o }).join(' + ')
  if (v.length === 1) return comReps(v[0][0], v[0][1])
  const nomes: Record<string, string> = { frente: 'frente', tras: 'trás', todas: '' }
  return v.map(([k, x]) => (nomes[k] ? `${nomes[k]}: ${comReps(k, x)}` : comReps(k, x))).join(' · ')
}

/** Nome curto de um exercício feito, para listas e resumos: "Frente passa de lado… · Inclinada". */
export function nomeExercicioCurto(l: { nome: string; superficies?: Superficies | null }): string {
  const sup = textoSuperficies(l.superficies)
  return partesNome(l.nome).acao + (sup ? ` · ${sup}` : '')
}

/** Grupos das fichas, pelo que fica quieto (a letra do código: F1, T2, P3, M4…) e o Jump Box (J1…). */
export const GRUPOS_FITNESS: [string, string, string][] = [
  ['F', 'Patas da frente fixas', 'Frente fixa'],
  ['T', 'Patas de trás fixas', 'Trás fixa'],
  ['P', '4 in (as 4 patas no sítio)', '4 in'],
  ['M', 'Em movimento', 'Movimento'],
  ['J', 'Jump Box (salto + cubo)', 'Jump Box'],
]

/** Letra e número de um código ("F12" → ["F", 12]); sem código vai para o fim. */
function partesCodigo(c?: string | null): [number, number] {
  const m = /^([A-Za-z])(\d+)$/.exec((c ?? '').trim())
  if (!m) return [GRUPOS_FITNESS.length, 0]
  const g = GRUPOS_FITNESS.findIndex(([l]) => l === m[1].toUpperCase())
  return [g < 0 ? GRUPOS_FITNESS.length : g, Number(m[2])]
}

/**
 * Jump Box num treino de fitness (pedido da Ana, 17/12, para o Calendário): 'so' quando todos os
 * exercícios são do Jump Box, 'misto' quando há Jump Box e outros, null quando não há.
 */
export function jumpBoxNoTreino(linhas: { exercicio_id: string | null; aquecimento?: boolean }[] | undefined, idsJumpBox: Set<string>): 'so' | 'misto' | null {
  const ls = (linhas ?? []).filter((l) => !l.aquecimento)
  const j = ls.filter((l) => l.exercicio_id && idsJumpBox.has(l.exercicio_id)).length
  return j === 0 ? null : j === ls.length ? 'so' : 'misto'
}

/** Classe de cor de um grupo: o Jump Box tem cor própria (azul-celeste), o resto é rosa do Fitness. */
export const temaGrupo = (letra?: string | null) => (letra === 'J' ? 'tema-jumpbox' : '')

/** Grupo de uma ficha pela letra do código (ou null se não tem). */
export const grupoDe = (c?: string | null) => GRUPOS_FITNESS.find(([l]) => l === (c ?? '').trim().charAt(0).toUpperCase())?.[0] ?? null

/** Ordena as fichas pelo código (F1, F2 … T1 … P1 … M1 …); as sem código no fim, por nome. */
export function compararFichas(a: { nome: string; codigo?: string | null }, b: { nome: string; codigo?: string | null }) {
  const [ga, na] = partesCodigo(a.codigo), [gb, nb] = partesCodigo(b.codigo)
  return ga - gb || na - nb || a.nome.localeCompare(b.nome, 'pt')
}

/** As fichas em grupos (F, T, P, M, J e "Outros exercícios"), já ordenadas. */
export function gruposDeFichas<T extends { nome: string; codigo?: string | null }>(lista: T[]): { letra: string; titulo: string; curto: string; fichas: T[] }[] {
  const ord = [...lista].sort(compararFichas)
  const grupos = GRUPOS_FITNESS.map(([letra, titulo, curto]) => ({ letra, titulo, curto, fichas: ord.filter((e) => grupoDe(e.codigo) === letra) }))
  const outros = ord.filter((e) => !grupoDe(e.codigo))
  return [...grupos, { letra: '', titulo: 'Outros exercícios', curto: 'Outros', fichas: outros }].filter((g) => g.fichas.length)
}
