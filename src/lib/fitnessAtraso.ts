import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import { hojeISO, somarDias } from './datas'
import { diasEntre, ZONAS, zonasDe } from './evolucao'
import type { ExercicioFitness, ModeloFitness, Superficies } from './tipos'
import { grupoDe, nomeExercicioCurto, opcoesVisiveis } from './fitness'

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

/** Quantas linhas de "Precisa de treinar" ficam à vista, no Fitness e no Agility; as outras abrem em "Ver mais" (pedido da Ana, 22/12). */
export const ATRASOS_A_VISTA = 2

export type ZonaAtraso = { nome: string; dias: number | null }
export type AtrasoCao = {
  /** Partes do corpo, da que está há mais tempo sem treinar para a mais recente (nunca = primeiro). */
  zonas: ZonaAtraso[]
  /** Última data de cada exercício (id → data). */
  ultimoExercicio: Map<string, string>
  /** Última data de cada treino do programa (id → data). */
  ultimoModelo: Map<string, string>
  /** Plataformas escolhidas em cada exercício, das mais recentes para as mais antigas (id → lista). */
  superficies: Map<string, Superficies[]>
  /** Partes do corpo que não pode treinar (indicação do veterinário): saem do aviso e das sugestões. */
  bloqueadas: string[]
  temFitness: boolean
}

/** Partes do corpo bloqueadas de um cão num dia (o "Não treinar" ainda vale até à data, inclusive). */
export function zonasBloqueadas(c: { restricao_zonas?: string[] | null; restricao_ate?: string | null } | undefined, dia: string): string[] {
  if (!c?.restricao_zonas?.length || !c.restricao_ate || c.restricao_ate < dia) return []
  return c.restricao_zonas
}
/** O exercício trabalha alguma parte bloqueada (então não se sugere). */
const temBloqueada = (a: AtrasoCao, e: ExercicioFitness) => a.bloqueadas.length > 0 && zonasDe(e.o_que_trabalha).some((z) => a.bloqueadas.includes(z))

type Linha = { exercicio_id: string | null; superficies?: Superficies | null }
type Sessao = { cao_id: string; data: string; modelo_id: string | null; sessao_fitness_linhas: Linha[] | null }

/** Calcula o atraso de um cão a partir das sessões feitas (as mais recentes primeiro). */
export function calcularAtraso(sessoes: Sessao[], caoId: string, exercicios: ExercicioFitness[], hoje: string, bloqueadas: string[] = []): AtrasoCao {
  const zonasEx = new Map(exercicios.map((e) => [e.id, zonasDe(e.o_que_trabalha)]))
  const ultimaZona = new Map<string, string>()
  const ultimoExercicio = new Map<string, string>()
  const ultimoModelo = new Map<string, string>()
  const superficies = new Map<string, Superficies[]>()
  let temFitness = false
  for (const s of sessoes) {
    if (s.cao_id !== caoId) continue
    temFitness = true
    if (s.modelo_id && !ultimoModelo.has(s.modelo_id)) ultimoModelo.set(s.modelo_id, s.data)
    for (const l of s.sessao_fitness_linhas ?? []) {
      if (!l.exercicio_id) continue
      if (!ultimoExercicio.has(l.exercicio_id)) ultimoExercicio.set(l.exercicio_id, s.data)
      if (l.superficies) superficies.set(l.exercicio_id, [...(superficies.get(l.exercicio_id) ?? []), l.superficies])
      for (const z of zonasEx.get(l.exercicio_id) ?? []) if (!ultimaZona.has(z)) ultimaZona.set(z, s.data)
    }
  }
  const zonas = ZONAS.filter((z) => !bloqueadas.includes(z.nome)).map((z) => {
    const d = ultimaZona.get(z.nome)
    return { nome: z.nome, dias: d ? diasEntre(d, hoje) : null }
  }).sort((a, b) => excesso(b) - excesso(a))
  return { zonas, ultimoExercicio, ultimoModelo, superficies, bloqueadas, temFitness }
}

/** Junta vários cães (registo para os dois): conta o que está há mais tempo em qualquer um deles. */
export function juntarAtrasos(lista: AtrasoCao[]): AtrasoCao | null {
  if (lista.length === 0) return null
  if (lista.length === 1) return lista[0]
  const mais = (a: number | null, b: number | null) => (a === null || b === null ? null : Math.max(a, b))
  const bloqueadas = [...new Set(lista.flatMap((a) => a.bloqueadas))]
  const zonas = lista[0].zonas.filter((z) => !bloqueadas.includes(z.nome)).map((z) => ({ nome: z.nome, dias: lista.reduce<number | null>((m, a) => mais(m, a.zonas.find((x) => x.nome === z.nome)?.dias ?? null), z.dias) }))
    .sort((a, b) => excesso(b) - excesso(a))
  const maisAntigo = (mapas: Map<string, string>[]) => {
    const r = new Map<string, string>()
    const ids = new Set(mapas.flatMap((m) => [...m.keys()]))
    // Só conta como "feito" se todos os cães o fizeram; a data é a mais antiga
    for (const id of ids) if (mapas.every((m) => m.has(id))) r.set(id, mapas.map((m) => m.get(id)!).sort()[0])
    return r
  }
  const superficies = new Map<string, Superficies[]>()
  for (const a of lista) for (const [id, v] of a.superficies) superficies.set(id, [...(superficies.get(id) ?? []), ...v])
  return { zonas, ultimoExercicio: maisAntigo(lista.map((a) => a.ultimoExercicio)), ultimoModelo: maisAntigo(lista.map((a) => a.ultimoModelo)), superficies, bloqueadas, temFitness: lista.some((a) => a.temFitness) }
}

/**
 * As sessões de Fitness feitas nos últimos 6 meses, dos cães pedidos.
 * Com "alvo" (um dia futuro, ex.: amanhã): conta como feitos também os treinos já planeados
 * de hoje até à véspera, e os dias contam até esse dia. Assim, ao planear dias seguidos,
 * a sugestão de amanhã não repete o que já está planeado para hoje.
 */
export function useAtrasoFitness(caoIds: string[], exercicios: ExercicioFitness[] | null, alvo?: string, versao = 0) {
  const [sessoes, setSessoes] = useState<Sessao[] | null>(null)
  const [restricoes, setRestricoes] = useState<Map<string, string[]>>(new Map())
  const hoje = hojeISO()
  const dia = alvo && alvo > hoje ? alvo : hoje
  const chave = [...caoIds].sort().join(',')
  useEffect(() => {
    if (!chave) { setSessoes([]); return }
    let ativo = true
    const ate = dia > hoje ? somarDias(dia, -1) : hoje
    supabase.from('caes').select('id, restricao_zonas, restricao_ate').in('id', chave.split(','))
      .then(({ data }) => { if (ativo) setRestricoes(new Map(((data as { id: string; restricao_zonas: string[] | null; restricao_ate: string | null }[]) ?? []).map((c) => [c.id, zonasBloqueadas(c, dia)]))) })
    supabase.from('sessoes_fitness').select('cao_id, data, estado, modelo_id, sessao_fitness_linhas(exercicio_id, superficies)')
      .in('cao_id', chave.split(',')).in('estado', dia > hoje ? ['realizado', 'planeado'] : ['realizado']).neq('categoria', 'descanso')
      .gte('data', somarDias(hoje, -180)).lte('data', ate)
      .order('data', { ascending: false }).order('criado_em', { ascending: false })
      .then(({ data }) => {
        // Planeados antigos (não feitos) não contam; só os de hoje em diante
        const lista = ((data as (Sessao & { estado: string })[]) ?? []).filter((s) => s.estado === 'realizado' || s.data >= hoje)
        if (ativo) setSessoes(lista)
      })
    return () => { ativo = false }
  }, [chave, hoje, dia, versao])
  if (!sessoes || !exercicios) return null
  return new Map(caoIds.map((id) => [id, calcularAtraso(sessoes, id, exercicios, dia, restricoes.get(id) ?? [])]))
}

/** As partes do corpo a puxar: as 2 mais atrasadas, só as que passaram o seu limite (ou nunca feitas). */
export function zonasAPuxar(a: AtrasoCao): ZonaAtraso[] {
  return a.zonas.filter(emAtraso).slice(0, 2)
}

/** Exercícios de uma parte do corpo, os feitos há mais tempo (ou nunca) primeiro. */
export function exerciciosDaZona(a: AtrasoCao, exercicios: ExercicioFitness[], zona: string, hoje: string, excluir: string[] = []) {
  return exercicios.filter((e) => e.ativo && !excluir.includes(e.id) && !temBloqueada(a, e) && zonasDe(e.o_que_trabalha).includes(zona))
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
  // Treinos com algum exercício de uma parte bloqueada não se sugerem
  const bloqueado = (m: ModeloFitness) => (m.fitness_modelo_linhas ?? []).some((l) => l.exercicio_id && (zonasEx.get(l.exercicio_id) ?? []).some((z) => a.bloqueadas.includes(z)))
  return modelos.map((m) => ({ m, p: pontos(m), d: dias(m) }))
    .filter((x) => !bloqueado(x.m) && x.p > 0 && x.d >= DIAS_ATRASO)
    .sort((x, y) => y.p - x.p || y.d - x.d)
    .slice(0, n).map((x) => x.m)
}

/** "há 9 dias", "ainda não" */
export const textoDias = (dias: number | null) => (dias === null ? 'ainda não treinou' : dias === 0 ? 'hoje' : dias === 1 ? 'ontem' : `há ${dias} dias`)

/** Opções que não são material a preparar (o cão fica no chão, ou é o que fez e não onde). */
const SEM_PREPARAR = ['Chão', 'No chão', 'Sem varas']

/** Escolha "Altura da vara" das fichas do Jump Box. */
export const ESCOLHA_ALTURA = 'vara'

/**
 * Plataformas sugeridas para um exercício: em cada escolha, a opção usada há mais tempo
 * (as nunca usadas primeiro), para variar. Nas escolhas de vários (ex.: o que fez na prancha), 2 opções.
 */
export function sugerirSuperficies(e: ExercicioFitness, historico: Superficies[]): Superficies | null {
  const r: Superficies = {}
  for (const x of e.escolhas ?? []) {
    // A altura da vara depende do cão (o Otto ainda é jovem): fica para escolher no treino
    if (x.chave === ESCOLHA_ALTURA) continue
    // Posição da última vez que cada opção foi usada (0 = a mais recente); nunca usada = fica à frente
    const ultima = (o: string) => {
      const i = historico.findIndex((h) => (h[x.chave] ?? '').split(' + ').includes(o))
      return i < 0 ? Infinity : i
    }
    // Empate (ex.: nunca usadas): "Chão" fica para o fim, para o exercício ter mesmo plataforma
    const chao = (o: string) => (SEM_PREPARAR.includes(o) ? 1 : 0)
    const opcoes = opcoesVisiveis(x, r)
    const ordem = [...opcoes].sort((a, b) => ultima(b) - ultima(a) || chao(a) - chao(b))
    r[x.chave] = x.multipla ? opcoes.filter((o) => ordem.slice(0, 2).includes(o)).join(' + ') : ordem[0]
  }
  return Object.keys(r).length ? r : null
}

export type ExercicioSugerido = { e: ExercicioFitness; zona: string; dias: number | null; superficies: Superficies | null }

/**
 * "Não sei o que fazer": monta um treino de n exercícios. Vai pelas partes do corpo da mais
 * atrasada para a mais recente (as que passaram o limite primeiro), um exercício de cada,
 * para ficar equilibrado; no máximo 2 do mesmo grupo (F, T, P, M). "excluir" serve para
 * pedir outras sugestões.
 */
export function montarTreino(a: AtrasoCao, exercicios: ExercicioFitness[], hoje: string, excluir: string[] = [], n = 4): ExercicioSugerido[] {
  const r: ExercicioSugerido[] = []
  const porGrupo = (l: string | null) => r.filter((x) => grupoDe(x.e.codigo) === l).length
  for (let volta = 0; volta < 3 && r.length < n; volta++) {
    for (const z of a.zonas) {
      if (r.length >= n) break
      const usados = r.map((x) => x.e.id)
      const cand = exerciciosDaZona(a, exercicios, z.nome, hoje, [...excluir, ...usados]).find((x) => porGrupo(grupoDe(x.e.codigo)) < 2)
      if (cand) r.push({ ...cand, superficies: sugerirSuperficies(cand.e, a.superficies.get(cand.e.id) ?? []) })
    }
  }
  return r
}

/** Nomes do material para a lista "Para preparar". */
const MATERIAL: Record<string, string> = {
  'Fixa': 'Plataforma fixa', 'Instável': 'Instável (4 bolas)', 'Almofada': 'Almofada', 'Redonda instável': 'Redonda instável (40 cm)',
  'Inclinada': 'Plataforma inclinada', 'Cubo': 'Cubo', 'Alta': 'Cubo', 'Com varas': 'Varas',
  'Ponte': 'Ponte (tábua estreita + 2 apoios)',
}

/**
 * O que preparar antes do treino (plataformas e material), sem repetir. Quando um exercício
 * precisa de 2 iguais ao mesmo tempo (ex.: frente e trás em plataforma fixa), diz "2×".
 */
export function paraPreparar(linhas: { e: ExercicioFitness | undefined; superficies?: Superficies | null }[]): string[] {
  const total = new Map<string, number>()
  for (const { e, superficies } of linhas) {
    if (!e) continue
    const aqui = new Map<string, number>()
    const juntar = (x: string, n = 1) => { if (x) aqui.set(x, (aqui.get(x) ?? 0) + n) }
    if (!e.escolhas?.length) {
      // Sem escolhas: o material da ficha, até ao primeiro ponto (ex.: "10 pinos")
      const m = (e.equipamento ?? '').split('.')[0].trim()
      if (m && !/^ch[ãa]o\b/i.test(m)) juntar(m)
    }
    // Jump Box: um salto e o cubo (o tamanho do cubo é o de cada cão)
    if (grupoDe(e.codigo) === 'J') { juntar('Salto'); juntar('Cubo') }
    for (const x of e.escolhas ?? []) {
      if (x.multipla || x.chave === ESCOLHA_ALTURA) continue
      const v = superficies?.[x.chave]
      if (!v || SEM_PREPARAR.includes(v)) continue
      // Ponte: é sempre uma só, mesmo com frente e trás em cima dela
      if (v === 'Ponte') { aqui.set(MATERIAL.Ponte, 1); continue }
      if (x.chave === 'prancha') { juntar('Prancha'); if (v === 'Inclinada') juntar('Cubo'); if (v === 'Instável') juntar('Almofada'); continue }
      // "Patas de trás para": passam de uma plataforma para outra, são 2
      juntar(MATERIAL[v] ?? v, / para$/.test(x.rotulo) ? 2 : 1)
    }
    if (superficies?.exercicio?.includes('Por cima de varas')) juntar('Varas')
    for (const [k, n] of aqui) total.set(k, Math.max(total.get(k) ?? 0, n))
  }
  return [...total].map(([k, n]) => (n > 1 ? `${n}× ${k}` : k))
}
