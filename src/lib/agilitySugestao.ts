import { caminho } from './dados'
import type { GrupoAtraso } from './agilityAtraso'
import { textoOrigem, type FocoTreino } from './foco'
import type { Competencia } from './tipos'

/**
 * "Treino sugerido" ao planear uma sessão de Agility (igual à ideia do Fitness):
 * 3 a 4 exercícios já montados, um por grupo, a partir do que está mais esquecido para cada cão,
 * do que foi escolhido depois da prova (primeiro) e das regras de idade (Paliçada e 6 + 6 só aos 15 meses).
 */
export type ExercicioSugeridoAgility = {
  /** A "ponta" da árvore que fica escolhida (ex.: Slalom › Passo a passo › 4 varas). */
  id: string
  grupo: string
  texto: string
  ideia?: string
  porque: string
  foco: boolean
}

const normal = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim()
const peso = (g: GrupoAtraso) => (g.dias === null ? (g.atrasado ? 99 : -1) : g.dias / g.prazo)

/** Um grupo de um ou mais cães; cao = nome do cão que mais precisa (só quando são vários). */
export type GrupoJunto = GrupoAtraso & { cao?: string }

/** Junta os grupos de vários cães: conta o cão mais atrasado; se um cão ainda não pode, fica de fora para todos. */
export function juntarGruposAgility(listas: { cao: string; grupos: GrupoAtraso[] }[]): GrupoJunto[] {
  const porNome = new Map<string, GrupoJunto>()
  const varios = listas.length > 1
  for (const { cao, grupos } of listas) for (const g of grupos) {
    const atual = porNome.get(g.nome)
    const este = { ...g, cao: varios ? cao : undefined }
    if (!atual) { porNome.set(g.nome, este); continue }
    const pior = peso(g) > peso(atual) ? este : atual
    porNome.set(g.nome, { ...pior, atrasado: atual.atrasado || g.atrasado, bloqueado: atual.bloqueado ?? g.bloqueado })
  }
  return [...porNome.values()]
}

/** Quantos exercícios numa sessão sugerida (Otto: slalom, passarela, balancé e saltos cabem todos). */
export const EXERCICIOS_SESSAO = 4

const textoPorque = (g: GrupoJunto) => (g.cao ? `${g.cao}: ` : '') + (
  g.dias === null ? (g.atrasado ? '⚠️ ainda não treinou' : 'ainda sem registo')
    : `${g.atrasado ? '⚠️ ' : ''}${g.dias === 0 ? 'treinado nesse dia' : g.dias === 1 ? '1 dia sem treinar' : `${g.dias} dias sem treinar`}${g.atrasado ? ` (ideal: de ${g.prazo} em ${g.prazo})` : ''}`)

/**
 * Monta a sessão. Ordem: escolhido depois da prova → em atraso → ainda sem registo (os mais importantes
 * para o nível primeiro) → o treinado há mais tempo. Um exercício por grupo; Grids ficam de fora (registam-se à parte).
 * excluir: pontas já mostradas ("Outras sugestões" passa à seguinte de cada grupo).
 */
export function montarSessaoAgility(grupos: GrupoJunto[], focos: (FocoTreino & { cao?: string })[], competencias: Competencia[], quantos: number, excluir: string[] = [], varios = false): ExercicioSugeridoAgility[] {
  const livres = grupos.filter((g) => !g.bloqueado && g.grupoId && g.alvos?.length)
  const focoIds = new Set(focos.flatMap((f) => f.competencia_ids))
  const focoDe = (g: GrupoAtraso) => focos.find((f) => f.competencia_ids.some((id) => id === g.grupoId || g.alvos!.some((a) => a.id === id)))
  const doFoco = (g: GrupoAtraso) => Boolean(focoDe(g))
  // Com dois cães, o que um escolheu depois da prova ocupa no máximo metade da sessão (o outro também precisa)
  const maxFoco = varios ? Math.ceil(quantos / 2) : quantos
  // "🎯 Zybú: escolhido depois da prova" / "📝 do treino com Cesar"
  const textoFoco = (f: FocoTreino & { cao?: string }, g: GrupoAtraso) => {
    const id = f.competencia_ids.find((x) => x === g.grupoId || g.alvos!.some((a) => a.id === x))
    const origem = (id && f.origens?.[id]) || (id && f.origens && id in f.origens ? '' : f.origem)
    return `${origem ? '📝' : '🎯'} ${f.cao ? `${f.cao}: ` : ''}${textoOrigem(origem)}`
  }
  const ordem = [
    ...livres.filter(doFoco).slice(0, maxFoco),
    ...livres.filter((g) => g.atrasado).sort((a, b) => peso(b) - peso(a)),
    ...livres.filter((g) => !g.atrasado && g.dias === null).sort((a, b) => a.prazo - b.prazo),
    ...livres.filter((g) => !g.atrasado && g.dias !== null).sort((a, b) => peso(b) - peso(a)),
  ]
  const usados = new Set<string>()
  const res: ExercicioSugeridoAgility[] = []
  let nFoco = 0
  for (const g of ordem) {
    if (res.length >= quantos || usados.has(g.nome)) continue
    const foco = doFoco(g) && nFoco < maxFoco
    // No foco, se a Ana escolheu uma parte concreta, é essa que vai
    const alvo = (foco && g.alvos!.find((a) => focoIds.has(a.id) && !excluir.includes(a.id))) || g.alvos!.find((a) => !excluir.includes(a.id))
    if (!alvo) continue
    usados.add(g.nome)
    if (foco) nFoco++
    res.push({ id: alvo.id, grupo: g.nome, texto: alvo.texto === g.nome ? g.nome : `${g.nome} › ${alvo.texto}`, ideia: alvo.ideia, porque: foco ? textoFoco(focoDe(g)!, g) : textoPorque(g), foco })
  }
  // Ordem da sessão: começar pelo mais fácil/aquecimento (técnica), acabar com sequências e motivação
  const fim = ['mini sequencia', 'pista completa', 'motivacao']
  const pos = (x: ExercicioSugeridoAgility) => fim.indexOf(normal(x.grupo))
  return res.sort((a, b) => pos(a) - pos(b)).filter((x) => competencias.some((c) => c.id === x.id))
}

/** O que montar na pista para os exercícios sugeridos (sem repetir). */
export function prepararPista(lista: { id: string }[], competencias: Competencia[], alturas: string[] = []): string[] {
  const itens: string[] = []
  let saltos = 0
  const juntar = (t: string) => { if (!itens.includes(t)) itens.push(t) }
  for (const x of lista) {
    const nomes = caminho(competencias, x.id).map((c) => normal(c.nome))
    const tem = (n: string) => nomes.includes(n)
    const ultimo = nomes[nomes.length - 1] ?? ''
    if (tem('salto')) saltos = Math.max(saltos, tem('threadle') || tem('backsides') ? 2 : 3)
    if (tem('passarela')) juntar('Passarela')
    if (tem('palicada')) juntar('Paliçada')
    if (tem('balance')) juntar('Balancé')
    if (tem('slalom')) {
      const varas = ultimo.match(/^(\d+)(?:\s*\+\s*(\d+))?/)
      juntar(varas ? `Slalom: ${varas[2] ? `${varas[1]} + ${varas[2]}` : varas[1]} varas` : 'Slalom')
    }
    if (tem('tunel') || ultimo === 'discriminacoes') juntar('Túnel')
    if (ultimo === 'muro') juntar('Muro')
    if (ultimo === 'pneu') juntar('Pneu')
    if (ultimo === 'comprimento') juntar('Salto em comprimento')
    if (ultimo === 'saltos em diversas abordagens' || (tem('trabalho de saida') && ultimo === 'direcionais')) saltos = Math.max(saltos, 2)
    if (tem('discriminacao')) juntar('Túnel e contacto lado a lado')
    if (tem('layering')) { saltos = Math.max(saltos, 3); juntar('Túnel') }
    if (tem('mini sequencia')) { saltos = Math.max(saltos, 4); juntar('Túnel') }
    if (tem('pista completa')) juntar('Pista completa montada')
    if (tem('motivacao')) juntar('Brinquedo e prémios')
  }
  // Cão jovem: a altura dos saltos para o dia (ex.: "Z'Otto: 15 cm")
  if (saltos) itens.unshift(`${saltos} saltos${alturas.length ? ` (${alturas.join(' · ')})` : ''}`)
  return itens
}
