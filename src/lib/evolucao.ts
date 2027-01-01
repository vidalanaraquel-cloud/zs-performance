import type { Competencia, Epoca } from './tipos'
import { somarDias } from './datas'

/** Dias sem treinar uma técnica de Agility até aparecer em "O que está esquecido". */
export const DIAS_ESQUECIDO_AGILITY = 21
/** Dias sem trabalhar uma parte do corpo (Fitness) até aparecer em "O que está esquecido". */
export const DIAS_ESQUECIDO_FITNESS = 14

/** Partes do corpo do Fitness, reconhecidas pelas palavras do campo "O que trabalha" de cada ficha. */
export const ZONAS: { nome: string; palavras: string[] }[] = [
  { nome: 'Core', palavras: ['core', 'núcleo', 'nucleo', 'central', 'estabilizador'] },
  { nome: 'Parte traseira', palavras: ['traseira', 'glúteo', 'gluteo', 'isquiotibia', 'quadri', 'iliopsoas', 'parte de trás', 'costas'] },
  { nome: 'Parte da frente e ombros', palavras: ['frente', 'ombro', 'bíceps', 'biceps', 'tríceps', 'triceps', 'torácica', 'toracica', 'cotovelo'] },
  { nome: 'Coordenação', palavras: ['coordena', 'transferência de peso', 'consciência', 'equilíbrio', 'equilibrio'] },
  { nome: 'Flexibilidade', palavras: ['amplitude', 'alonga', 'flexão', 'flexao', 'flexibilidade'] },
]

/** As partes do corpo que um exercício trabalha ("Corpo inteiro" ou "Tudo" contam como todas). */
export function zonasDe(texto: string | null | undefined): string[] {
  const t = (texto ?? '').toLowerCase()
  if (!t.trim()) return []
  if (/corpo inteiro|^tudo/.test(t)) return ZONAS.map((z) => z.nome)
  return ZONAS.filter((z) => z.palavras.some((p) => t.includes(p))).map((z) => z.nome)
}

/**
 * As 3 partes do corpo mais trabalhadas num treino, da mais para a menos: as que entram em mais exercícios (pedido da Ana, 27/12).
 * Uma parte de um só exercício não aparece se outra teve mais.
 */
export function zonasMaisTrabalhadas(trabalha: (string | null | undefined)[]): string[] {
  const conta = new Map<string, number>()
  for (const t of trabalha) for (const z of zonasDe(t)) conta.set(z, (conta.get(z) ?? 0) + 1)
  const minimo = Math.min(2, Math.max(1, ...conta.values()))
  return ZONAS.map((z) => z.nome).filter((z) => (conta.get(z) ?? 0) >= minimo)
    .sort((a, b) => conta.get(b)! - conta.get(a)!).slice(0, 3)
}

/** Dias entre duas datas "aaaa-mm-dd". */
export function diasEntre(de: string, ate: string): number {
  return Math.round((Date.parse(ate.slice(0, 10)) - Date.parse(de.slice(0, 10))) / 86400000)
}

/** "há 5 dias", "há 3 semanas", "há 2 meses" */
export function haQuanto(dias: number): string {
  if (dias <= 0) return 'hoje'
  if (dias === 1) return 'ontem'
  if (dias < 14) return `há ${dias} dias`
  if (dias < 60) return `há ${Math.floor(dias / 7)} semanas`
  return `há ${Math.floor(dias / 30)} meses`
}

/** A época de hoje: a que está registada, ou a de 11 de junho a 10 de junho. */
export function epocaAtual(epocas: Epoca[], hoje: string): { nome: string; inicio: string; fim: string } {
  const e = epocas.find((x) => x.inicio <= hoje && hoje <= x.fim)
  if (e) return e
  const ano = Number(hoje.slice(0, 4))
  const a = hoje.slice(5) >= '06-11' ? ano : ano - 1
  return { nome: `Época ${a}/${a + 1}`, inicio: `${a}-06-11`, fim: `${a + 1}-06-10` }
}

/** O mês de hoje, do dia 1 até ao fim. */
export function mesAtual(hoje: string): { nome: string; inicio: string; fim: string } {
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
  const inicio = `${hoje.slice(0, 7)}-01`
  const seguinte = somarDias(inicio, 32).slice(0, 7) + '-01'
  return { nome: `${MESES[Number(hoje.slice(5, 7)) - 1]} de ${hoje.slice(0, 4)}`, inicio, fim: somarDias(seguinte, -1) }
}

/** Um ano inteiro, de 1 de janeiro a 31 de dezembro. */
export function anoInteiro(ano: number): { nome: string; inicio: string; fim: string } {
  return { nome: `Ano ${ano}`, inicio: `${ano}-01-01`, fim: `${ano}-12-31` }
}

/** As escolhas ativas que são "pontas" da árvore (não têm sub-escolhas ativas): é isso que se treina. */
export function folhasAtivas(lista: Competencia[]): Competencia[] {
  const ativas = lista.filter((c) => c.ativa)
  const ids = new Set(ativas.map((c) => c.id))
  // Uma escolha só conta se todos os "pais" também estiverem ativos
  const visivel = (c: Competencia): boolean => !c.pai_id || (ids.has(c.pai_id) && visivel(ativas.find((x) => x.id === c.pai_id)!))
  return ativas.filter((c) => visivel(c) && !ativas.some((f) => f.pai_id === c.id))
}

/** Um "grupo" da árvore de Agility (ex.: Salto, Passarela, Grids): é a este nível que aparecem os avisos de treino esquecido. */
export type GrupoAgility = { grupo: Competencia; partes: Competencia[]; ids: Set<string> }

/**
 * Os grupos principais da árvore de Agility.
 * Uma escolha de topo com sub-escolhas (ex.: Técnica) dá um grupo por cada sub-escolha (Salto, Passarela…);
 * uma escolha de topo sem sub-escolhas (ex.: Grids, Discriminação) é ela própria um grupo.
 */
export function gruposAgility(lista: Competencia[]): GrupoAgility[] {
  const ativas = lista.filter((c) => c.ativa)
  const filhos = (id: string) => ativas.filter((c) => c.pai_id === id)
  const descendentes = (c: Competencia, n = 0): Competencia[] => (n > 10 ? [] : [c, ...filhos(c.id).flatMap((f) => descendentes(f, n + 1))])
  const fazer = (g: Competencia): GrupoAgility => ({ grupo: g, partes: filhos(g.id), ids: new Set(descendentes(g).map((c) => c.id)) })
  return ativas.filter((c) => !c.pai_id).flatMap((topo) => {
    const f = filhos(topo.id)
    return f.length ? f.map(fazer) : [fazer(topo)]
  })
}

/** Abaixo desta média de estrelas, uma técnica "precisa de mais trabalho" (critérios da Ana, 31/12: 3 = aceitável). */
export const MEDIA_FRACA = 3
/** Nas sugestões contam só as últimas classificações: uma técnica que melhorou deixa de ser sugerida. */
const ULTIMAS_NOTAS = 3

/** Média das últimas 3 classificações de cada técnica. treinos: do mais recente para o mais antigo. */
export function mediasRecentes(treinos: { treino_competencias?: { competencia_id: string; estrelas: number | null }[] | null }[]): { id: string; media: number; n: number }[] {
  const notas = new Map<string, number[]>()
  for (const t of treinos) for (const tc of t.treino_competencias ?? []) {
    if (!tc.estrelas) continue
    const l = notas.get(tc.competencia_id) ?? []
    if (l.length < ULTIMAS_NOTAS) notas.set(tc.competencia_id, [...l, tc.estrelas])
  }
  return [...notas].map(([id, l]) => ({ id, media: l.reduce((s, n) => s + n, 0) / l.length, n: l.length }))
}
