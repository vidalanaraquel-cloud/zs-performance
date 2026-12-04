import type { Competicao, Manga } from './tipos'

/** Pontos que um Excelente Zerado dá: PA (ponto de ascensão) nos graus 1 e 2; PE + PV (excelência e velocidade) no grau 3. */
export type Ponto = 'PA' | 'PE' | 'PV'
export type TipoPontos = 'agility' | 'jumping'

/** Uma manga "Outra de Jumping" conta como Jumping (e o mesmo para Agility). */
export function baseManga(m: Manga): TipoPontos | null {
  const t = m.tipo === 'outra' ? m.outra_de : m.tipo
  return t === 'agility' || t === 'jumping' ? t : null
}

/** Os pontos desta manga, com o grau que o cão tinha nessa prova. */
export function pontosManga(m: Manga, grau: string | null | undefined): Ponto[] {
  if (m.eliminado || m.qualificacao !== 'excelente_zerado') return []
  if (grau === '1' || grau === '2') return ['PA']
  if (grau === '3') return ['PE', 'PV']
  return []
}

/** "PA em Agility", "PE + PV em Jumping" (ou só "PA" se a manga não for de nenhum dos dois). */
export function textoPontos(m: Manga, grau: string | null | undefined): string | null {
  const p = pontosManga(m, grau)
  if (!p.length) return null
  const b = baseManga(m)
  return `${p.join(' + ')}${b ? ` em ${b === 'agility' ? 'Agility' : 'Jumping'}` : ''}`
}

export type Contagem = Record<Ponto, { agility: number; jumping: number; total: number }>

/** Conta os pontos das provas realizadas (por tipo de manga). */
export function contarPontos(provas: Competicao[]): Contagem {
  const c: Contagem = { PA: { agility: 0, jumping: 0, total: 0 }, PE: { agility: 0, jumping: 0, total: 0 }, PV: { agility: 0, jumping: 0, total: 0 } }
  for (const p of provas) {
    if (p.estado !== 'realizada') continue
    for (const m of p.competicao_mangas ?? []) {
      const b = baseManga(m)
      for (const ponto of pontosManga(m, p.grau)) {
        c[ponto].total++
        if (b) c[ponto][b]++
      }
    }
  }
  return c
}
