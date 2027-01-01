import { caminho } from './dados'
import type { GrupoAtraso, TecnicaFraca } from './agilityAtraso'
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
const peso = (g: GrupoAtraso) => g.urgencia ?? (g.dias === null ? -1 : g.dias / g.prazo)

/** Um grupo de um ou mais cães; cao = nome do cão que mais precisa (só quando são vários). */
export type GrupoJunto = GrupoAtraso & { cao?: string; diasDe?: Record<string, number | null> }

/** Junta os grupos de vários cães: conta o cão mais atrasado; se um cão ainda não pode, fica de fora para todos. */
export function juntarGruposAgility(listas: { cao: string; grupos: GrupoAtraso[] }[]): GrupoJunto[] {
  const porNome = new Map<string, GrupoJunto>()
  const varios = listas.length > 1
  for (const { cao, grupos } of listas) for (const g of grupos) {
    const atual = porNome.get(g.nome)
    const este: GrupoJunto = { ...g, cao: varios ? cao : undefined, fracos: g.fracos?.map((f) => ({ ...f, cao: varios ? cao : undefined })), diasDe: { [cao]: g.dias } }
    if (!atual) { porNome.set(g.nome, este); continue }
    const pior = peso(g) > peso(atual) ? este : atual
    // As técnicas fracas dos dois, a pior média primeiro (se é fraca nos dois, conta a do cão com menos)
    const fracos = [...(atual.fracos ?? []), ...(este.fracos ?? [])].sort((a, b) => a.media - b.media).filter((f, i, l) => l.findIndex((x) => x.id === f.id) === i)
    porNome.set(g.nome, { ...pior, fracos, diasDe: { ...atual.diasDe, ...este.diasDe }, atrasado: atual.atrasado || g.atrasado, bloqueado: atual.bloqueado ?? g.bloqueado })
  }
  return [...porNome.values()]
}

/** Quantos exercícios numa sessão sugerida (Otto: slalom, passarela, balancé e saltos cabem todos). */
export const EXERCICIOS_SESSAO = 4

const textoPorque = (g: GrupoJunto) => (g.cao ? `${g.cao}: ` : '') + (
  g.dias === null ? (g.atrasado ? '⚠️ ainda não treinou' : 'ainda sem registo')
    : `${g.atrasado ? '⚠️ ' : ''}${g.dias === 0 ? 'treinado nesse dia' : g.dias === 1 ? '1 dia sem treinar' : `${g.dias} dias sem treinar`}${g.atrasado ? ` (ideal: de ${g.prazo} em ${g.prazo})` : ''}`)

/** "Z'Otto: média de 1,5 estrelas". */
const textoFraco = (f: TecnicaFraca) => `${f.cao ? `${f.cao}: ` : ''}média de ${f.media.toFixed(1).replace('.0', '').replace('.', ',')} ${f.media === 1 ? 'estrela' : 'estrelas'}`

/** Prova/treinador: no máximo metade da sessão, para caber também o resto. */
const MAX_FOCO = 2

/**
 * Monta a sessão (aprovado pela Ana, 1/1/2027). 4 lugares, um exercício por grupo:
 * 1. até 2 do que foi escolhido depois da prova ou do treino com treinador, o treinado há mais tempo primeiro;
 * 2. 1 técnica com média abaixo de 3 estrelas;
 * 3. o resto para o que está em atraso (e, se não chegar, ainda sem registo ou quase em atraso).
 * O foco e as fracas só voltam passado metade do intervalo ideal do grupo, para não repetir sempre o mesmo.
 * Dentro de um grupo vai primeiro a parte do foco, depois a técnica fraca, depois a feita há mais tempo.
 * Grids ficam de fora (registam-se à parte). excluir: pontas já mostradas ("Outras sugestões" passa à seguinte).
 */
export function montarSessaoAgility(grupos: GrupoJunto[], focos: (FocoTreino & { cao?: string })[], competencias: Competencia[], quantos: number, excluir: string[] = []): ExercicioSugeridoAgility[] {
  const livres = grupos.filter((g) => !g.bloqueado && g.grupoId && g.alvos?.length)
  const focoIds = new Set(focos.flatMap((f) => f.competencia_ids))
  const focoDe = (g: GrupoAtraso) => focos.find((f) => f.competencia_ids.some((id) => id === g.grupoId || g.alvos!.some((a) => a.id === id)))
  const diasDo = (g: GrupoJunto, cao?: string) => (cao && g.diasDe && cao in g.diasDe ? g.diasDe[cao] : g.dias)
  const jaPode = (g: GrupoJunto, cao?: string) => { const d = diasDo(g, cao); return d === null || d >= Math.ceil(g.prazo / 2) }
  const fracosDe = (g: GrupoJunto) => (g.fracos ?? []).filter((f) => jaPode(g, f.cao) && !excluir.includes(f.id))
  const piorMedia = (g: GrupoJunto) => Math.min(...fracosDe(g).map((f) => f.media))
  const maisAntigo = (a: number | null, b: number | null) => (b ?? 9999) - (a ?? 9999)
  // "🎯 Zybú: escolhido depois da prova" / "📝 do treino com Cesar"
  const textoFoco = (f: FocoTreino & { cao?: string }, g: GrupoAtraso) => {
    const id = f.competencia_ids.find((x) => x === g.grupoId || g.alvos!.some((a) => a.id === x))
    const origem = (id && f.origens?.[id]) || (id && f.origens && id in f.origens ? '' : f.origem)
    return `${origem ? '📝' : '🎯'} ${f.cao ? `${f.cao}: ` : ''}${textoOrigem(origem)}`
  }
  const res: ExercicioSugeridoAgility[] = []
  const usados = new Set<string>()
  const juntar = (lista: GrupoJunto[], maximo: number, tipo: 'foco' | 'fraco' | 'atraso') => {
    let n = 0
    for (const g of lista) {
      if (n >= maximo || res.length >= quantos) return
      if (usados.has(g.nome)) continue
      const possiveis = [...(tipo === 'foco' ? g.alvos!.filter((a) => focoIds.has(a.id)) : []), ...fracosDe(g), ...(tipo === 'fraco' ? [] : g.alvos!)]
      const alvo = possiveis.find((a) => !excluir.includes(a.id))
      if (!alvo) continue
      usados.add(g.nome); n++
      const fraco = fracosDe(g).find((f) => f.id === alvo.id)
      const porque = tipo === 'foco' ? textoFoco(focoDe(g)!, g) : tipo === 'fraco' ? null : textoPorque(g)
      res.push({ id: alvo.id, grupo: g.nome, texto: alvo.texto === g.nome ? g.nome : `${g.nome} › ${alvo.texto}`, ideia: g.alvos!.find((a) => a.id === alvo.id)?.ideia,
        porque: [porque, fraco && textoFraco(fraco)].filter(Boolean).join(' · '), foco: tipo === 'foco' })
    }
  }
  juntar(livres.filter((g) => { const f = focoDe(g); return f && jaPode(g, f.cao) }).sort((a, b) => maisAntigo(diasDo(a, focoDe(a)!.cao), diasDo(b, focoDe(b)!.cao))), MAX_FOCO, 'foco')
  juntar(livres.filter((g) => fracosDe(g).length > 0).sort((a, b) => piorMedia(a) - piorMedia(b) || peso(b) - peso(a)), 1, 'fraco')
  juntar([
    ...livres.filter((g) => g.atrasado).sort((a, b) => peso(b) - peso(a)),
    ...livres.filter((g) => !g.atrasado && g.dias === null).sort((a, b) => a.prazo - b.prazo),
    // Treinado nesse mesmo dia não se repete
    ...livres.filter((g) => !g.atrasado && g.dias !== null && g.dias > 0).sort((a, b) => peso(b) - peso(a)),
  ], quantos, 'atraso')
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
