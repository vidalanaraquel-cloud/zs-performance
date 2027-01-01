import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import { hojeISO, somarDias } from './datas'
import { MEDIA_FRACA, diasEntre, epocaAtual, gruposAgility, mediasRecentes } from './evolucao'
import { nomeCurtoGrid } from './grids'
import type { Competencia, Epoca } from './tipos'
import type { ExercicioGrid } from './grids'

/**
 * "Precisa de treinar" / "Em dia" no Agility (igual ao do Fitness): para cada cão, há quantos dias
 * treinou cada grupo (Salto, Passarela, Slalom… e Grids), o mais esquecido primeiro,
 * com sugestões das partes do grupo feitas há mais tempo.
 */

/**
 * De quantos em quantos dias convém treinar cada grupo, conforme o grau do cão.
 * Grau 1 (cão jovem): fundamentos primeiro, sobretudo contactos, slalom, grids e motivação.
 * Grau 3: manter contactos e slalom, e afinar handling, discriminações e pistas para as provas.
 * O grau 2 fica no meio.
 */
const PRAZOS: Record<string, [number, number]> = {
  //               grau 1, grau 3
  'passarela': [7, 10],
  'palicada': [10, 14],
  'balance': [7, 14],
  'slalom': [7, 10],
  'salto': [10, 10],
  'grids': [7, 14],
  'motivacao': [10, 21],
  'softs': [14, 21],
  'mini sequencia': [14, 10],
  'discriminacao': [21, 14],
  'layering': [21, 14],
  'pista completa': [30, 14],
  'tunel': [21, 30],
}
const PRAZO_OUTROS = 21
/**
 * Cão jovem (menos de 18 meses, ex.: Otto): bases "pouco e muitas vezes" (sessões curtas). Pedido da Ana
 * (16/12): slalom, passarela e balancé 2 a 3 vezes por semana (no máximo 3 dias sem), saídas da passarela e confiança no
 * balancé frequentes, saltos também; mini sequências mais espaçadas.
 */
const PRAZOS_JOVEM: Record<string, number> = {
  'slalom': 3, 'passarela': 3, 'balance': 3, 'salto': 7, 'grids': 7, 'motivacao': 7,
  'softs': 14, 'tunel': 21, 'mini sequencia': 21, 'discriminacao': 30, 'layering': 30, 'pista completa': 45, 'palicada': 10,
}
/** Dias a usar a app até um grupo nunca treinado contar como atraso. */
const DIAS_NUNCA = 21

/** Nas sugestões, o que vem primeiro quando há empate (o mais útil para o grau). */
const PREFERIDOS: Record<string, [string[], string[]]> = {
  'salto': [['direcionais', 'recortes', 'frentes'], ['backsides', 'threadle', 'recortes']],
  'passarela': [['trabalho de saida', 'direcionais'], ['trabalho de saida', 'discriminacoes']],
  'palicada': [['trabalho de entrada', 'direcionais'], ['trabalho de saida', 'discriminacoes']],
  'balance': [['confianca', 'so subida', 'meio', 'so descida', 'independencia'], ['independencia', 'confianca']],
  'slalom': [['entradas', 'saidas'], ['entradas', 'saidas']],
}

/** Nome de uma etapa de progressão: "2 varas", "4 varas", "6 + 2 varas"… (começa por um número) */
const ETAPA = /^\d+\b/
/** Ideias concretas para os grupos que não têm sub-escolhas. */
const IDEIAS: Record<string, string[]> = {
  'motivacao': ['jogo com o brinquedo', 'corridas para o prémio', 'sessões curtas que acabam a ganhar'],
  'mini sequencia': ['3 a 5 obstáculos com uma mudança de lado'],
  'pista completa': ['percurso tipo prova, de uma vez, sem parar'],
  'discriminacao': ['túnel e contacto lado a lado'],
  'layering': ['mandar à distância numa linha de saltos'],
}
const encurtar = (t: string) => t.replace(/Trabalho de saída/g, 'Saída').replace(/Trabalho de entrada/g, 'Entrada')
const normal = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim()
export const grauNumero = (g: string | null | undefined) => Number((g ?? '').match(/[123]/)?.[0] ?? 1)
export function prazoGrupo(nome: string, grau: number, jovem = false): number {
  if (jovem) return PRAZOS_JOVEM[normal(nome)] ?? PRAZO_OUTROS
  const p = PRAZOS[normal(nome)]
  if (!p) return PRAZO_OUTROS
  return grau >= 3 ? p[1] : grau === 2 ? Math.round((p[0] + p[1]) / 2) : p[0]
}

/**
 * Altura dos saltos de um cão jovem (regra da Ana, 21/12, para o Otto): até 20 cm dos 12 aos 14 meses,
 * 25 cm aos 14 meses, 30 cm a partir dos 16 meses (antes dos 12 meses: 15 cm).
 * null para cães adultos (já saltam à altura da categoria).
 */
export function alturaSaltoJovem(nascimento: string | null | undefined, dia = hojeISO()): number | null {
  const meses = mesesDeIdade(nascimento, dia)
  if (meses === null || meses >= MESES_JOVEM + 3) return null
  return meses < 12 ? 15 : meses < 14 ? 20 : meses < 16 ? 25 : 30
}

/** Meses de idade (null se não há data de nascimento). */
export function mesesDeIdade(nascimento: string | null | undefined, hoje = hojeISO()): number | null {
  if (!nascimento) return null
  const [a, m, d] = nascimento.split('-').map(Number)
  const [ha, hm, hd] = hoje.split('-').map(Number)
  return (ha - a) * 12 + (hm - m) - (hd < d ? 1 : 0)
}
/** Regulamento CPC (Grau 1): só competem cães com mais de 18 meses. */
export const MESES_COMPETIR = 18
/** O dia em que o cão faz 18 meses e pode começar a competir (null sem data de nascimento). */
export function dataPodeCompetir(nascimento: string | null | undefined): string | null {
  if (!nascimento) return null
  const [a, m, d] = nascimento.split('-').map(Number)
  const total = a * 12 + (m - 1) + MESES_COMPETIR
  const na = Math.floor(total / 12), nm = total % 12 + 1
  const ultimo = new Date(Date.UTC(na, nm, 0)).getUTCDate()
  return `${na}-${String(nm).padStart(2, '0')}-${String(Math.min(d, ultimo)).padStart(2, '0')}`
}

/** Até aos 18 meses o cão ainda está a crescer: fundamentos, sessões curtas, saltos baixos. */
export const MESES_JOVEM = 18
/** Paliçada e slalom completo (6 + 6 e 12 varas) só a partir desta idade (regra da Ana). */
export const MESES_PALICADA_SLALOM = 15
const SO_DEPOIS_15 = ['palicada']
/**
 * Backside em Slice só perto da altura final do salto (Handling 360: com a barra baixa o cão aprende o
 * ponto de chamada errado). Regra da Ana (17/12): cão com menos de 12 meses não recebe Slice nas sugestões.
 */
const SO_ADULTO = ['slice']
const MESES_SLICE = 12
const ETAPA_COMPLETA = /^(6\s*\+\s*6|12)\b/

/** Nível usado nos prazos: um cão jovem conta sempre como grau 1. */
export const nivelDoCao = (c: { grau_competicao: string | null; data_nascimento?: string | null }) => {
  const meses = mesesDeIdade(c.data_nascimento)
  return meses !== null && meses < MESES_JOVEM ? 1 : grauNumero(c.grau_competicao)
}

/** "março de 2027": quando o cão faz 15 meses (null se já fez ou sem data). */
function quandoFaz15(nascimento: string | null | undefined): string | null {
  if (!nascimento) return null
  const [a, m] = nascimento.split('-').map(Number)
  const total = a * 12 + (m - 1) + MESES_PALICADA_SLALOM
  const d = new Date(Date.UTC(Math.floor(total / 12), total % 12, 1))
  return d.toLocaleDateString('pt-PT', { month: 'long', year: 'numeric', timeZone: 'UTC' })
}

export type TecnicaFraca = { id: string; texto: string; media: number; cao?: string }

/** dias = null: ainda sem registo deste grupo. Só fica em atraso se a app já é usada há mais tempo do que o prazo. */
export type GrupoAtraso = {
  nome: string; dias: number | null; prazo: number; atrasado: boolean; sugestoes: string[]; etapa?: string; bloqueado?: string
  /** Id do grupo na árvore (vazio nos Grids, que se registam à parte). */
  grupoId?: string
  /** As sugestões como escolhas da árvore (para montar um treino): id da ponta, nome curto e ideia (grupos sem sub-escolhas). */
  alvos?: { id: string; texto: string; ideia?: string }[]
  /** Quanto passou do intervalo ideal (2 = o dobro); o que nunca se treinou conta desde o primeiro registo na app. */
  urgencia?: number
  /**
   * Técnicas do grupo com média abaixo de 3 estrelas nas últimas classificações (pedido da Ana, 31/12), a treinada há
   * mais tempo primeiro. Só contam com pelo menos 2 classificações: um só dia mau não chega.
   */
  fracos?: TecnicaFraca[]
}

type Linha = { cao_id: string; data: string; estado: string; treino_competencias: { competencia_id: string; estrelas: number | null }[] | null }
type LinhaGrid = { cao_id: string; data: string; exercicio_id: string | null }

/**
 * alvo (opcional): um dia futuro que se está a planear. As contas passam a ser feitas para esse dia
 * e contam também os treinos já planeados de hoje até à véspera (para não repetir o mesmo na semana).
 */
export function useAtrasoAgility(caes: { id: string; grau_competicao: string | null; data_nascimento?: string | null }[], competencias: Competencia[], grids: ExercicioGrid[] | null, alvo?: string) {
  const caoIds = caes.map((c) => c.id)
  const [treinos, setTreinos] = useState<Linha[] | null>(null)
  const [treinosGrids, setTreinosGrids] = useState<LinhaGrid[] | null>(null)
  const [epocas, setEpocas] = useState<Epoca[] | null>(null)
  useEffect(() => {
    let ativo = true
    supabase.from('epocas').select('*').then(({ data }) => { if (ativo) setEpocas((data as Epoca[] | null) ?? []) })
    return () => { ativo = false }
  }, [])
  const hoje = hojeISO()
  const dia = alvo && alvo > hoje ? alvo : hoje
  const chave = [...caoIds].sort().join(',')
  useEffect(() => {
    if (!chave) { setTreinos([]); setTreinosGrids([]); return }
    let ativo = true
    const ids = chave.split(',')
    const desde = somarDias(hoje, -365)
    const futuro = dia > hoje
    const ate = futuro ? somarDias(dia, -1) : hoje
    const estados = futuro ? ['realizado', 'planeado'] : ['realizado']
    // Planeados antigos (não feitos) não contam; só os de hoje em diante
    const valido = (x: { data: string; estado?: string }) => x.estado !== 'planeado' || x.data >= hoje
    supabase.from('treinos_agility').select('cao_id, data, estado, treino_competencias(competencia_id, estrelas)')
      .in('cao_id', ids).in('estado', estados).eq('categoria', 'treino').gte('data', desde).lte('data', ate)
      .order('data', { ascending: false }).limit(5000)
      .then(({ data }) => { if (ativo) setTreinos(((data as Linha[]) ?? []).filter(valido)) })
    supabase.from('treinos_grids').select('cao_id, data, estado, exercicio_id')
      .in('cao_id', ids).in('estado', estados).gte('data', desde).lte('data', ate)
      .order('data', { ascending: false }).limit(5000)
      .then(({ data }) => { if (ativo) setTreinosGrids(((data as (LinhaGrid & { estado: string })[]) ?? []).filter(valido)) })
    return () => { ativo = false }
  }, [chave, hoje, dia])
  if (!treinos || !treinosGrids || !epocas || competencias.length === 0) return null
  const inicioEpoca = epocaAtual(epocas, hoje).inicio
  return new Map(caes.map((c) => [c.id, calcular(c.id, nivelDoCao(c), mesesDeIdade(c.data_nascimento, dia), quandoFaz15(c.data_nascimento), treinos, treinosGrids, competencias, grids ?? [], dia, inicioEpoca)]))
}

function calcular(caoId: string, grau: number, meses: number | null, data15: string | null, treinos: Linha[], treinosGrids: LinhaGrid[], competencias: Competencia[], grids: ExercicioGrid[], hoje: string, inicioEpoca: string): GrupoAtraso[] {
  const ultimo = new Map<string, string>()
  for (const t of treinos) if (t.cao_id === caoId) for (const tc of t.treino_competencias ?? []) if (!ultimo.has(tc.competencia_id)) ultimo.set(tc.competencia_id, t.data)
  // Média abaixo de 3 nas últimas classificações desta época, a treinada há mais tempo primeiro
  const fracas = mediasRecentes(treinos.filter((t) => t.cao_id === caoId && t.estado === 'realizado' && t.data >= inicioEpoca))
    .filter((x) => x.n > 1 && x.media < MEDIA_FRACA).map((x) => ({ ...x, data: ultimo.get(x.id) ?? '' }))
    .sort((a, b) => a.data.localeCompare(b.data) || a.media - b.media)
  const ultimaDe = (ids: Iterable<string>) => [...ids].map((id) => ultimo.get(id)).filter((d): d is string => !!d).sort().pop()
  const dias = (d: string | undefined) => (d ? diasEntre(d, hoje) : null)
  const antiguidade = (d: number | null) => (d === null ? 9999 : d)
  const ativas = competencias.filter((c) => c.ativa)
  const g3 = grau >= 3 ? 1 : 0
  const antesDos15 = meses !== null && meses < MESES_PALICADA_SLALOM
  const aPartir = data15 ? `a partir de ${data15}` : 'a partir dos 15 meses'
  // Desde quando há registos deste cão na app: um grupo "ainda sem registo" não é atraso se a app é recente
  const datas = [...treinos.filter((t) => t.cao_id === caoId), ...treinosGrids.filter((t) => t.cao_id === caoId)].map((t) => t.data).sort()
  const diasNaApp = datas.length ? diasEntre(datas[0], hoje) : 0

  // Nunca treinado só passa a aviso depois de umas semanas a usar a app (no início é normal faltar muita coisa)
  const grupo = (nome: string, d: number | null, sugestoes: string[], etapa?: string): GrupoAtraso => {
    const prazo = prazoGrupo(nome, grau, meses !== null && meses < MESES_JOVEM)
    return { nome, dias: d, prazo, atrasado: d === null ? diasNaApp >= Math.max(prazo, DIAS_NUNCA) : d >= prazo, sugestoes, etapa }
  }

  const lista: GrupoAtraso[] = gruposAgility(competencias).map((g) => {
    // Sugestões: as "pontas" do grupo (ex.: Passarela › Saída › Túnel) feitas há mais tempo; em empate, as mais úteis para o grau
    const pref = PREFERIDOS[normal(g.grupo.nome)]?.[g3] ?? []
    const posPref = (nome: string) => { const i = pref.findIndex((p) => normal(nome).includes(p)); return i < 0 ? 99 : i }
    // Etapas (ex.: slalom 2 → 4 → 6 → 6 + 2 → 6 + 6 → 12 varas): sugerir a etapa em que o cão está e a seguinte, nunca saltar etapas
    const etapas = new Set<string>()
    const sugEtapas: string[] = []
    const alvosEtapas: { id: string; texto: string }[] = []
    let etapa: string | undefined
    // (só para cães jovens ou de grau 1; um cão experiente já passou estas etapas e não as recebe como sugestão)
    for (const pai of ativas.filter((c) => g.ids.has(c.id))) {
      const filhos = ativas.filter((c) => c.pai_id === pai.id).sort((a, b) => a.ordem - b.ordem)
      if (filhos.length < 2 || !filhos.every((f) => ETAPA.test(f.nome))) continue
      filhos.forEach((f) => etapas.add(f.id))
      if (grau > 1) continue
      let atual = -1
      filhos.forEach((f, i) => { if (ultimo.has(f.id)) atual = i })
      // As etapas dizem tudo sozinhas ("4 varas"), sem "Passo a passo" à frente
      const base = ''
      const seguinte = filhos[atual + 1]
      const seguinteBloqueada = !!seguinte && antesDos15 && ETAPA_COMPLETA.test(seguinte.nome)
      etapa = [atual >= 0 ? `Etapa atual: ${base}${filhos[atual].nome}` : null, seguinte ? `a seguir: ${seguinte.nome}${seguinteBloqueada ? ` (${aPartir})` : ''}` : null].filter(Boolean).join(' · ')
      if (atual >= 0) { sugEtapas.push(`${base}${filhos[atual].nome} (etapa atual)`); alvosEtapas.push({ id: filhos[atual].id, texto: filhos[atual].nome }) }
      if (seguinte && !seguinteBloqueada) {
        sugEtapas.push(`${base}${filhos[atual + 1].nome}${atual >= 0 ? ' (próxima, quando estiver seguro)' : ''}`)
        // Para montar um treino: a etapa seguinte só quando ainda não começou (nunca saltar etapas sem a Ana decidir)
        if (atual < 0) alvosEtapas.push({ id: seguinte.id, texto: seguinte.nome })
      }
    }
    const cedoSlice = meses !== null && meses < MESES_SLICE
    const cedoDemais = (id: string) => cedoSlice && SO_ADULTO.includes(normal(ativas.find((c) => c.id === id)?.nome ?? ''))
    const pontas = [...[...g.ids].filter((id) => id !== g.grupo.id && !etapas.has(id) && !ativas.some((c) => c.pai_id === id) && !cedoDemais(id))]
    const ordenadas = pontas.map((id) => {
      const nome = caminhoDentro(competencias, id, g.grupo.id)
      return { id, nome, dias: dias(ultimo.get(id)), pos: Math.min(posPref(nome), ...nome.split(' › ').map(posPref)) }
    }).sort((a, b) => antiguidade(b.dias) - antiguidade(a.dias) || a.pos - b.pos)
    // A técnica mais fraca do grupo vem primeiro (nas etapas do slalom, só conta a etapa atual)
    const fracos: TecnicaFraca[] = fracas
      .filter((x) => g.ids.has(x.id) && ativas.some((c) => c.id === x.id) && !cedoDemais(x.id) && (!etapas.has(x.id) || (grau <= 1 && alvosEtapas[0]?.id === x.id)))
      .map((x) => ({ id: x.id, media: x.media, texto: x.id === g.grupo.id ? g.grupo.nome : encurtar(etapas.has(x.id) ? alvosEtapas[0].texto : caminhoDentro(competencias, x.id, g.grupo.id)) }))
    const fraco = fracos.find((x) => x.id !== g.grupo.id && !etapas.has(x.id))
    const sugestoes = [...new Set([...(fraco ? [fraco.texto] : []), ...sugEtapas, ...ordenadas.map((x) => x.nome)].map(encurtar))].slice(0, 3)
    const ideias = IDEIAS[normal(g.grupo.nome)] ?? []
    if (sugestoes.length === 0) sugestoes.push(...ideias)
    const alvos: { id: string; texto: string; ideia?: string }[] = [...alvosEtapas, ...ordenadas.map((x) => ({ id: x.id, texto: encurtar(x.nome) }))]
    if (alvos.length === 0) alvos.push({ id: g.grupo.id, texto: g.grupo.nome, ideia: ideias[0] })
    if (antesDos15 && SO_DEPOIS_15.includes(normal(g.grupo.nome))) {
      // Ainda é cedo: nem aviso nem sugestões
      return { ...grupo(g.grupo.nome, dias(ultimaDe(g.ids)), [], etapa), atrasado: false, bloqueado: `só ${aPartir}`, grupoId: g.grupo.id }
    }
    return { ...grupo(g.grupo.nome, dias(ultimaDe(g.ids)), sugestoes, etapa), grupoId: g.grupo.id, alvos, fracos }
  })

  // Grids (registados à parte): sugerir o exercício feito há mais tempo (ou o próximo ainda não feito)
  const doCao = treinosGrids.filter((t) => t.cao_id === caoId)
  const ultGrid = new Map<string, string>()
  for (const t of doCao) if (t.exercicio_id && !ultGrid.has(t.exercicio_id)) ultGrid.set(t.exercicio_id, t.data)
  const feitos = grids.filter((e) => e.ativo && ultGrid.has(e.id)).sort((a, b) => (ultGrid.get(a.id)! < ultGrid.get(b.id)! ? -1 : 1))
  const proximo = grids.filter((e) => e.ativo && !ultGrid.has(e.id)).sort((a, b) => a.ordem - b.ordem)[0]
  const sugGrids = [...(proximo ? [`${nomeCurtoGrid(proximo)} (novo)`] : []), ...feitos.slice(0, 2).map(nomeCurtoGrid)].slice(0, 2)
  lista.push(grupo('Grids', dias(doCao[0]?.data), sugGrids))

  // O mais atrasado em relação ao seu prazo primeiro (nunca treinado = mais atrasado de todos)
  // Os "ainda sem registo" que não estão em atraso vão para o fim, sem alarme.
  const peso = (x: GrupoAtraso) => x.bloqueado ? -2 : (x.dias === null ? (x.atrasado ? diasNaApp / x.prazo : -1) : x.dias / x.prazo)
  return lista.map((g) => ({ ...g, urgencia: peso(g) })).sort((a, b) => b.urgencia - a.urgencia)
}

/** Caminho de uma escolha dentro do seu grupo: "Trabalho de saída › Túnel" (sem "Técnica › Passarela"). */
function caminhoDentro(lista: Competencia[], id: string, grupoId: string): string {
  const nomes: string[] = []
  let c = lista.find((x) => x.id === id)
  for (let n = 0; c && c.id !== grupoId && n < 10; n++) { nomes.unshift(c.nome); c = lista.find((x) => x.id === c!.pai_id) }
  return nomes.join(' › ')
}
