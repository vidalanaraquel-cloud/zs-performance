import type { Cao, Competicao, Manga } from './tipos'
import type { Regras } from './regras'

/**
 * Pontos de uma manga (Normas de Agility 2024):
 * - PA (ascensão): Excelente Zerado nos graus 1 e 2, conta para subir de grau (qualquer prova).
 * - PE (excelência): Excelente Zerado no grau 3.
 * - PV (velocidade): grau 3, velocidade mínima da categoria com até 1 falta (mesmo sem ser zerado).
 * A mesma manga pode dar PE e PV. No grau 3 só contam provas do CN e de Espanha (Joker e Seletivas têm ranking à parte).
 */
export type Ponto = 'PA' | 'PE' | 'PV'
export type TipoPontos = 'agility' | 'jumping'

/** Só estas provas contam para os pontos do campeonato (regra da Ana). */
export const TIPOS_CAMPEONATO = ['Campeonato Nacional', 'Espanha']
export const contaParaCampeonato = (p: Pick<Competicao, 'tipo_prova'>) => TIPOS_CAMPEONATO.includes(p.tipo_prova ?? '')
/** Portugal ou Espanha (no Mundial, pelo menos metade tem de ser em Portugal). */
export const paisDe = (p: Pick<Competicao, 'tipo_prova'>): 'pt' | 'es' => (p.tipo_prova === 'Espanha' ? 'es' : 'pt')

/** Uma manga "Outra de Jumping" conta como Jumping (e o mesmo para Agility). */
export function baseManga(m: Manga): TipoPontos | null {
  const t = m.tipo === 'outra' ? m.outra_de : m.tipo
  return t === 'agility' || t === 'jumping' ? t : null
}

export const ehZerado = (m: Manga) => !m.eliminado && m.qualificacao === 'excelente_zerado'

/** Velocidade mínima para o ponto de velocidade, conforme a categoria do cão. */
export function velocidadeMinima(base: TipoPontos, categoria: string | null | undefined, r: Regras): number {
  const grande = categoria === 'I' || categoria === 'L'
  if (base === 'agility') return grande ? r.velAgilityIL : r.velAgilitySM
  return grande ? r.velJumpingIL : r.velJumpingSM
}

/** Faz ponto de velocidade: velocidade mínima e até N faltas (5 pontos cada, contando recusas e tempo). */
export function fazPV(m: Manga, categoria: string | null | undefined, r: Regras): boolean {
  const b = baseManga(m)
  if (!b || m.eliminado || m.velocidade == null) return false
  const pen = (m.faltas ?? 0) * 5 + (m.recusas ?? 0) * 5 + Number(m.penalizacao_tempo ?? 0)
  return Number(m.velocidade) >= velocidadeMinima(b, categoria, r) && pen <= r.pvFaltas * 5
}

type ProvaPontos = Pick<Competicao, 'grau' | 'tipo_prova' | 'categoria'>

/** Os pontos desta manga, com o grau que o cão tinha nessa prova. */
export function pontosManga(m: Manga, p: ProvaPontos, r: Regras): Ponto[] {
  if (p.grau === '1' || p.grau === '2') return ehZerado(m) ? ['PA'] : []
  if (p.grau === '3' && contaParaCampeonato(p)) {
    const res: Ponto[] = []
    if (ehZerado(m)) res.push('PE')
    if (fazPV(m, p.categoria, r)) res.push('PV')
    return res
  }
  return []
}

/** "PA em Agility", "PE + PV em Jumping" (ou só "PA" se a manga não for de nenhum dos dois). */
export function textoPontos(m: Manga, p: ProvaPontos, r: Regras): string | null {
  const pts = pontosManga(m, p, r)
  if (!pts.length) return null
  const b = baseManga(m)
  return `${pts.join(' + ')}${b ? ` em ${b === 'agility' ? 'Agility' : 'Jumping'}` : ''}`
}

export type Contagem = Record<Ponto, { agility: number; jumping: number; total: number }>

/** Conta os pontos das provas realizadas (por tipo de manga). */
export function contarPontos(provas: Competicao[], r: Regras): Contagem {
  const c: Contagem = { PA: { agility: 0, jumping: 0, total: 0 }, PE: { agility: 0, jumping: 0, total: 0 }, PV: { agility: 0, jumping: 0, total: 0 } }
  for (const p of provas) {
    if (p.estado !== 'realizada') continue
    for (const m of p.competicao_mangas ?? []) {
      const b = baseManga(m)
      for (const ponto of pontosManga(m, p, r)) {
        c[ponto].total++
        if (b) c[ponto][b]++
      }
    }
  }
  return c
}

// ===================== Progresso de cada cão (quadro "Pontos do campeonato") =====================

export type PtEs = { pt: number; es: number }

/** Junta os pontos de Portugal e Espanha até ao necessário, preferindo os de Portugal. */
function usar(x: PtEs, precisa: number) {
  const pt = Math.min(x.pt, precisa)
  const es = Math.min(x.es, precisa - pt)
  return { pt, total: pt + es }
}

export type CriterioMundial = {
  agility: PtEs; jumping: PtEs; precisaAgility: number; precisaJumping: number
  /** Pontos de Portugal que contam e mínimo exigido em Portugal. */
  emPortugal: number; minPortugal: number; precisaTotal: number
  cumprido: boolean
  /** Já cumpre só com Portugal (o que a folha do CPC mostra). */
  soPortugal: boolean
}

function criterio(ag: PtEs, jp: PtEs, pa: number, pj: number, perc: number): CriterioMundial {
  const a = usar(ag, pa), j = usar(jp, pj)
  const precisaTotal = pa + pj
  const minPortugal = Math.ceil((precisaTotal * perc) / 100)
  const emPortugal = a.pt + j.pt
  return {
    agility: ag, jumping: jp, precisaAgility: pa, precisaJumping: pj, emPortugal, minPortugal, precisaTotal,
    cumprido: a.total >= pa && j.total >= pj && emPortugal >= minPortugal,
    soPortugal: ag.pt >= pa && jp.pt >= pj,
  }
}

export type Subida = {
  /** Grau a que pode subir (2 ou 3). */
  para: 2 | 3
  agility: number; precisaAgility: number
  jumping?: number; precisaJumping?: number
  juizes?: number; precisaJuizes?: number
  /** Mangas zeradas sem juiz escrito (para os juízes contarem). */
  semJuiz?: number
  cumprido: boolean
  /** Data da prova em que ficou cumprido (o pedido à Subcomissão é até 5 dias depois). */
  cumpridoEm: string | null
  /** Provas de Grau 1 feitas depois de cumprir (máximo 3). */
  provasDepois?: number
  podeJoker?: boolean
}

export type ProgressoCao = {
  grau: '1' | '2' | '3' | null
  subida: Subida | null
  velocidade: CriterioMundial | null
  excelencia: (CriterioMundial & { duplos: PtEs; precisaDuplos: number; porDuplos: boolean }) | null
  /** Provas (dias) do CN feitas na época, no grau atual. */
  provasCN: number | null
  precisaCN: number
  /** Há pontos de Espanha a comunicar ao CPC. */
  espanha: { pvAgility: number; pvJumping: number; peAgility: number; peJumping: number } | null
}

const juizDe = (m: Manga, p: Competicao) => (m.juiz?.trim() || (p.juizes?.length === 1 ? p.juizes[0].trim() : '') || '').toLowerCase()

/**
 * Onde está cada cão:
 * - Graus 1 e 2: pontos para subir, desde sempre (passam de época em época até subir).
 * - Grau 3: critérios do Mundial e provas do CN, só nesta época (começam do zero em cada época).
 */
export function progressoCao(cao: Cao, provas: Competicao[], r: Regras, epoca: { inicio: string; fim: string }): ProgressoCao {
  const m = (cao.grau_competicao ?? '').match(/[123]/)
  const grau = (m ? m[0] : null) as ProgressoCao['grau']
  const feitas = provas.filter((p) => p.cao_id === cao.id && p.estado === 'realizada').sort((a, b) => a.data.localeCompare(b.data))
  const daEpoca = feitas.filter((p) => p.data >= epoca.inicio && p.data <= epoca.fim)
  const res: ProgressoCao = { grau, subida: null, velocidade: null, excelencia: null, provasCN: null, precisaCN: r.provasCN, espanha: null }
  if (!grau) return res

  if (grau === '1' || grau === '2') {
    const doGrau = feitas.filter((p) => p.grau === grau)
    let ag = 0, jp = 0, semJuiz = 0
    const juizes = new Set<string>()
    let cumpridoEm: string | null = null
    const cumpre = () => (grau === '1' ? ag >= r.g1Zerados && juizes.size >= r.g1Juizes : ag >= r.g2ZeradosAgility && jp >= r.g2ZeradosJumping)
    for (const p of doGrau) {
      for (const x of p.competicao_mangas ?? []) {
        if (!ehZerado(x)) continue
        const b = baseManga(x)
        if (b === 'agility') {
          ag++
          const j = juizDe(x, p)
          if (j) juizes.add(j); else semJuiz++
        } else if (b === 'jumping') jp++
      }
      if (!cumpridoEm && cumpre()) cumpridoEm = p.data
    }
    res.subida = grau === '1'
      ? { para: 2, agility: ag, precisaAgility: r.g1Zerados, juizes: juizes.size, precisaJuizes: r.g1Juizes, semJuiz, cumprido: !!cumpridoEm, cumpridoEm,
        provasDepois: cumpridoEm ? doGrau.filter((p) => p.data > cumpridoEm!).length : 0, podeJoker: ag >= r.g1Joker }
      : { para: 3, agility: ag, precisaAgility: r.g2ZeradosAgility, jumping: jp, precisaJumping: r.g2ZeradosJumping, cumprido: !!cumpridoEm, cumpridoEm }
  }

  // Provas do CN da época, no grau atual (Joker não conta)
  if (grau === '2' || grau === '3') res.provasCN = daEpoca.filter((p) => p.tipo_prova === 'Campeonato Nacional' && p.grau === grau).length

  if (grau === '3') {
    const vAg: PtEs = { pt: 0, es: 0 }, vJp: PtEs = { pt: 0, es: 0 }
    const eAg: PtEs = { pt: 0, es: 0 }, eJp: PtEs = { pt: 0, es: 0 }, duplos: PtEs = { pt: 0, es: 0 }
    for (const p of daEpoca) {
      if (p.grau !== '3' || !contaParaCampeonato(p)) continue
      const pais = paisDe(p)
      let zAg = false, zJp = false
      for (const x of p.competicao_mangas ?? []) {
        const b = baseManga(x)
        if (!b) continue
        if (fazPV(x, p.categoria ?? cao.categoria_competicao, r)) (b === 'agility' ? vAg : vJp)[pais]++
        if (ehZerado(x)) { (b === 'agility' ? eAg : eJp)[pais]++; if (b === 'agility') zAg = true; else zJp = true }
      }
      if (zAg && zJp) duplos[pais]++
    }
    res.velocidade = criterio(vAg, vJp, r.pvAgility, r.pvJumping, r.percPortugal)
    const porSeparado = criterio(eAg, eJp, r.peAgility, r.peJumping, r.percPortugal)
    const d = usar(duplos, r.peDuplos)
    const minD = Math.ceil((r.peDuplos * r.percPortugal) / 100)
    const porDuplos = d.total >= r.peDuplos && d.pt >= minD
    res.excelencia = { ...porSeparado, duplos, precisaDuplos: r.peDuplos, porDuplos, cumprido: porSeparado.cumprido || porDuplos }
    if (vAg.es + vJp.es + eAg.es + eJp.es > 0) res.espanha = { pvAgility: vAg.es, pvJumping: vJp.es, peAgility: eAg.es, peJumping: eJp.es }
  }
  return res
}
