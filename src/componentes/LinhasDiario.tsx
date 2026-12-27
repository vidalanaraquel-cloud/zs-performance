import { useState } from 'react'
import { Link } from 'react-router-dom'
import { nomeCurto, pontas } from '../lib/dados'
import { limparTitulo, nomeExercicioCurto, useExercicios } from '../lib/fitness'
import { zonasMaisTrabalhadas } from '../lib/evolucao'
import { NOMES_CATEGORIA, NOMES_QUALIFICACAO, type Cao, type Competencia, type Competicao, type SessaoFitness, type Treino } from '../lib/tipos'
import { Estrelas, LinhasTreinadas } from './Treinos'
import { coisasTreinadas, juntaSe, juntarTreinosDia } from '../lib/treinosDia'
import { tituloProva } from './Competicoes'
import { LinhaDiario, NomesCaes, agruparPorDia, type LinhaAgrupada } from './Diario'
import type { ExercicioGrid } from '../lib/grids'
import { tituloTreinoGrid, type TreinoGrid } from '../lib/gridsTreinos'
import { textoMotivo } from '../lib/motivos'

/** As linhas de cada diário (Agility, Fitness, Provas), usadas também no Calendário. */

export type Linha = LinhaAgrupada<Treino>

/** Junta no mesmo dia os descansos e trilhos iguais dos dois cães numa só linha. */
export function agruparDiasTreino(lista: Treino[]): [string, Linha[]][] {
  const dias = agruparPorDia(lista, (t) => (t.categoria === 'descanso' || t.categoria === 'trilho') && t.estado !== 'cancelado'
    ? `${t.estado}|${t.categoria}|${Number(t.km ?? 0)}|${Boolean(t.nadou)}|${t.motivo_tipo ?? ''}|${t.categoria === 'descanso' ? t.observacoes ?? '' : ''}` : null)
  const ordem = { treino: 0, trilho: 1, descanso: 2 } as Record<string, number>
  for (const [, linhas] of dias) linhas.sort((a, b) => (a.item.estado === 'cancelado' ? 1 : 0) - (b.item.estado === 'cancelado' ? 1 : 0) || ordem[a.item.categoria ?? 'treino'] - ordem[b.item.categoria ?? 'treino'])
  // Treinos feitos do mesmo cão no mesmo dia: um só cartão, com uma linha por coisa treinada (pedido da Ana, 27/12)
  return dias.map(([data, linhas]) => [data, juntarTreinosDia(linhas.map((l) => l.item)).map((g) => {
    const l = linhas.find((x) => g.includes(x.item))!
    return g.length > 1 ? { item: g[0], itens: g, caes: l.caes } : l
  })])
}

/** Tudo o que um cão treinou no Agility nesse dia. No Diário tocar numa linha abre só essa; no Calendário só se lê (as notas abrem ao tocar). */
function LinhaTreinosFeitos({ l, caes, competencias, consulta }: { l: Linha; caes: Cao[]; competencias: Competencia[]; consulta: boolean }) {
  const [aberto, setAberto] = useState(false)
  const notas = l.itens.flatMap((t) => [...(t.treino_competencias ?? []).filter((c) => c.nota).map((c) => `${nomeCurto(competencias, c.competencia_id)}: ${c.nota}`), t.observacoes]).filter(Boolean)
  const temNotas = consulta && notas.length > 0
  const dentro = (
    <>
      <NomesCaes ids={l.caes} caes={caes} />
      <span className="etiqueta etiqueta-treino">{NOMES_CATEGORIA.treino}</span>
      <span className="linha-texto"><LinhasTreinadas coisas={l.itens.flatMap((t) => coisasTreinadas(t, competencias))} soLer={consulta} /></span>
      {temNotas && <span className="detalhe linha-seta">{aberto ? '▴' : '▾'}</span>}
      {temNotas && aberto && <span className="linha-extra">{notas.map((n, i) => <span key={i} className="detalhe nota-treinada">{n}</span>)}</span>}
    </>
  )
  if (temNotas) return <button type="button" className="linha-diario cat-treino treinos-feitos linha-consulta" aria-expanded={aberto} onClick={() => setAberto(!aberto)}>{dentro}</button>
  return <div className="linha-diario cat-treino treinos-feitos">{dentro}</div>
}

/** consulta: no Calendário o que já passou só se lê (pedido da Ana, 17/12). */
export function LinhaTreino({ l, caes, competencias, consulta = false }: { l: Linha; caes: Cao[]; competencias: Competencia[]; consulta?: boolean }) {
  if (juntaSe(l.item)) return <LinhaTreinosFeitos l={l} caes={caes} competencias={competencias} consulta={consulta} />
  return <LinhaTreinoSimples l={l} caes={caes} competencias={competencias} consulta={consulta} />
}

/** Descanso, trilho, planeado ou cancelado: uma linha cada. */
function LinhaTreinoSimples({ l, caes, competencias, consulta }: { l: Linha; caes: Cao[]; competencias: Competencia[]; consulta: boolean }) {
  const t = l.item
  const cat = t.categoria ?? 'treino'
  const idsPontas = pontas(competencias, (t.treino_competencias ?? []).map((c) => c.competencia_id))
  const exercicios = idsPontas.map((id) => nomeCurto(competencias, id)).filter(Boolean)
  const cancelado = t.estado === 'cancelado'
  const planeado = t.estado === 'planeado'
  return (
    <LinhaDiario para={`/agility/treino/${t.id}`} caoIds={l.caes} caes={caes} classe={`cat-${cat}`} cancelado={cancelado} planeado={planeado}
      soLer={consulta && !planeado}
      etiqueta={NOMES_CATEGORIA[cat]} classeEtiqueta={`etiqueta-${cat}`}
      texto={<>
        {cat === 'trilho' && [t.km != null ? `${String(t.km).replace('.', ',')} km` : null, t.nadou ? 'nadou' : null].filter(Boolean).join(' · ')}
        {cat === 'treino' && (exercicios.length > 0 ? exercicios.join(' · ') : t.tipo)}
        {cat === 'descanso' && t.motivo_tipo && <span className="detalhe">forçado · {textoMotivo(t.motivo_tipo, t.observacoes)}</span>}
        {cancelado && textoMotivo(t.motivo_tipo, t.observacoes) && <span className="detalhe"> — {textoMotivo(t.motivo_tipo, t.observacoes)}</span>}
        {t.treinador && <span className="detalhe"> · com {t.treinador}</span>}
      </>}
      fim={<Estrelas valor={t.estrelas} tamanho={15} />} />
  )
}

/** De "Treino 7.1 · Circuito total" tira o nível, o número e o tipo. */
export function lerTitulo(s: SessaoFitness): { nivel: number | null; numero: string | null; tipo: string | null } {
  const m = /^Treino (\d+)\.(\d+)(?: · (.*))?$/.exec(limparTitulo(s.titulo) ?? '')
  return m ? { nivel: Number(m[1]), numero: `${m[1]}.${m[2]}`, tipo: m[3] ?? null } : { nivel: null, numero: null, tipo: null }
}

export const exercicios = (s: SessaoFitness) => (s.sessao_fitness_linhas ?? []).filter((l) => !l.aquecimento).sort((a, b) => a.ordem - b.ordem).map((l) => nomeExercicioCurto(l))

/** "Nível 7 · 7.1", "Treino livre" ou o título guardado. */
export function nomeTreino(s: SessaoFitness): string {
  if (s.categoria === 'tecnica') return 'Técnica (5 min)'
  const { nivel, numero } = lerTitulo(s)
  if (nivel != null) return `Nível ${nivel} · ${numero}`
  return limparTitulo(s.titulo) ?? 'Treino livre'
}

/**
 * Um treino de Fitness em pouco espaço: "8 exercícios ★★★★☆ ▾" e, por baixo, as partes do corpo mais trabalhadas. Tocar no nome abre o treino; a seta mostra os
 * exercícios ali mesmo (a lista inteira enchia o ecrã nos dias com muitos exercícios, 27/12).
 */
export function TreinoFitnessCurto({ s }: { s: SessaoFitness }) {
  const [aberto, setAberto] = useState(false)
  const linhas = (s.sessao_fitness_linhas ?? []).filter((x) => !x.aquecimento).sort((a, b) => a.ordem - b.ordem)
  const { nivel, tipo } = lerTitulo(s)
  const nome = nomeTreino(s)
  const quantos = linhas.length === 0 ? null : `${linhas.length} ${linhas.length === 1 ? 'exercício' : 'exercícios'}`
  const feito = s.estado === 'realizado'
  // O que mais se trabalhou, pelas mesmas partes do corpo do "Precisa de treinar"
  const fichas = useExercicios()
  const zonas = zonasMaisTrabalhadas(linhas.map((l) => fichas?.find((e) => e.id === l.exercicio_id)?.o_que_trabalha))
  return (
    <span className="treinadas">
      <span className="treinada">
        <Link to={`/fitness/sessao/${s.id}`} className="treinada-abrir">
          {/* "Treino livre" é o normal: só se escreve quando não há exercícios para contar */}
          <span>{nivel == null && nome === 'Treino livre' && quantos ? quantos : <>{nome}{tipo && <span className="detalhe"> · {tipo}</span>}</>}</span>
          {feito && <Estrelas valor={s.estrelas} tamanho={15} />}
        </Link>
        {linhas.length > 0 && <button type="button" className="treinada-seta" aria-expanded={aberto} aria-label={aberto ? 'Esconder os exercícios' : 'Ver os exercícios'} onClick={() => setAberto(!aberto)}>{aberto ? '▴' : '▾'}</button>}
      </span>
      {/* Linha inteira só para as partes do corpo: as 3 cabem no telemóvel */}
      {zonas.length > 0 && <Link to={`/fitness/sessao/${s.id}`} className="detalhe treinada-zonas">{zonas.map((z) => z.replace('Parte da frente', 'Frente')).join(' · ')}</Link>}
      {aberto && (
        <span className="resumo-rodape treinada-lista">
          {linhas.map((x, i) => <span key={x.id ?? i} className="chip-mini">{nomeExercicioCurto(x)}{feito && x.repeticoes != null ? ` · ${x.repeticoes}` : ''}</span>)}
          {feito && s.series ? <span className="detalhe">{s.series} {s.series === 1 ? 'série' : 'séries'}</span> : null}
        </span>
      )}
    </span>
  )
}

/** curto: no Calendário o treino livre diz só quantos exercícios (a lista vê-se ao tocar). */
/** jumpBox: com exercícios do Jump Box, a etiqueta fica azul-celeste ("Jump Box" ou "Fitness + JB"). */
export function LinhaFitness({ l, caes, curto = false, jumpBox = null }: { l: LinhaAgrupada<SessaoFitness>; caes: Cao[]; curto?: boolean; jumpBox?: 'so' | 'misto' | null }) {
  const s = l.item
  const cancelado = s.estado === 'cancelado'
  const { nivel, tipo } = lerTitulo(s)
  const livre = s.categoria === 'treino' && nivel == null
  const exs = exercicios(s)
  const [aberto, setAberto] = useState(false)
  // No Calendário, um treino feito só se consulta: tocar mostra os exercícios (para mudar, vai-se ao Fitness)
  const consulta = curto && s.estado === 'realizado' && s.categoria === 'treino' && exs.length > 0
  // No Diário: uma linha por treino, com a lista ao tocar na seta
  if (!curto && !cancelado && s.categoria === 'treino') {
    return (
      <div className={`linha-diario cat-fitness treinos-feitos ${s.estado === 'planeado' ? 'planeada' : ''}`}>
        <NomesCaes ids={l.caes} caes={caes} />
        <span className="etiqueta etiqueta-fitness">Fitness</span>
        <span className="linha-texto"><TreinoFitnessCurto s={s} /></span>
      </div>
    )
  }
  const linhasFeitas = (s.sessao_fitness_linhas ?? []).filter((x) => !x.aquecimento).sort((a, b) => a.ordem - b.ordem)
  return (
    <LinhaDiario para={`/fitness/sessao/${s.id}`} caoIds={l.caes} caes={caes} classe="cat-fitness" cancelado={cancelado} planeado={s.estado === 'planeado'}
      soLer={curto && s.estado !== 'planeado'}
      aoTocar={consulta ? () => setAberto((a) => !a) : undefined}
      extra={consulta && aberto ? (
        <span className="resumo-rodape">
          {linhasFeitas.map((x, i) => <span key={x.id ?? i} className="chip-mini">{nomeExercicioCurto(x)}{x.repeticoes != null ? ` · ${x.repeticoes}` : ''}</span>)}
          {s.series ? <span className="detalhe">{s.series} {s.series === 1 ? 'série' : 'séries'}</span> : null}
        </span>
      ) : undefined}
      etiqueta={jumpBox === 'so' ? 'Jump Box' : jumpBox ? 'Fitness + JB' : 'Fitness'} classeEtiqueta={jumpBox ? 'etiqueta-jumpbox' : 'etiqueta-fitness'}
      texto={<>
        {nomeTreino(s)}
        {!cancelado && tipo && <span className="detalhe"> · {tipo}</span>}
        {!cancelado && livre && exs.length > 0 && <span className="detalhe"> · {curto ? `${exs.length} ${exs.length === 1 ? 'exercício' : 'exercícios'}${consulta ? (aberto ? ' ▴' : ' ▾') : ''}` : exs.join(', ')}</span>}
        {cancelado && textoMotivo(s.motivo_tipo, s.motivo) && <span className="detalhe"> — {textoMotivo(s.motivo_tipo, s.motivo)}</span>}
      </>}
      fim={<Estrelas valor={s.estrelas} tamanho={15} />} />
  )
}

/** Fitness: junta os dois cães quando fizeram (ou vão fazer) o mesmo treino, com as mesmas estrelas. */
export function agruparDiasFitness(lista: SessaoFitness[]) {
  const d = agruparPorDia(lista, (s) => s.estado === 'cancelado' ? null
    : `${s.estado}|${s.modelo_id ?? `livre:${exercicios(s).join('|')}`}|${s.estrelas ?? ''}`)
  for (const [, linhas] of d) linhas.sort((a, b) => (a.item.estado === 'cancelado' ? 1 : 0) - (b.item.estado === 'cancelado' ? 1 : 0))
  return d
}

/** Provas: junta os dois cães na mesma prova do mesmo dia (enquanto não há resultados). */
export function agruparDiasProvas(lista: Competicao[]) {
  return agruparPorDia(lista, (c) => c.estado === 'realizada' ? null : `${c.evento_id ?? c.id}|${c.estado}`)
}

/** Linha de uma prova: "Open de Lisboa · Inscrita ✓" ou, depois, as qualificações das mangas. */
export function LinhaProva({ l, caes }: { l: LinhaAgrupada<Competicao>; caes: Cao[] }) {
  const c = l.item
  const futura = c.estado === 'planeada' || c.estado === 'inscrita'
  const cancelada = c.estado === 'cancelada' || c.estado === 'nao_foi'
  const mangas = [...(c.competicao_mangas ?? [])].sort((a, b) => a.ordem - b.ordem)
  const resultado = mangas.map((m) => m.eliminado ? 'Eliminado' : m.qualificacao ? NOMES_QUALIFICACAO[m.qualificacao] : null).filter(Boolean).join(' · ')
  return (
    <LinhaDiario para={`/provas/prova/${c.evento_id ?? c.id}`} caoIds={l.caes} caes={caes} classe={`cat-prova ${futura ? 'planeada' : ''}`} cancelado={cancelada}
      etiqueta="Prova" classeEtiqueta="etiqueta-prova"
      texto={<>
        {tituloProva(c)}
        {c.estado === 'realizada' && resultado && <span className="detalhe"> · {resultado}</span>}
      </>}
      fim={futura ? <span className={`marca-planeado ${c.estado}`}>{c.estado === 'inscrita' ? 'Inscrita ✓' : 'planeada'}</span> : <Estrelas valor={c.estrelas} tamanho={15} />} />
  )
}

/** Linha de um treino de Grids: "Grids · U3 · Memória muscular · Passo 2". */
export function LinhaGrids({ l, caes, exercicios, consulta = false }: { l: LinhaAgrupada<TreinoGrid>; caes: Cao[]; exercicios: ExercicioGrid[] | null; consulta?: boolean }) {
  const t = l.item
  const cancelado = t.estado === 'cancelado'
  return (
    <LinhaDiario para={`/agility/grids/treino/${t.id}`} caoIds={l.caes} caes={caes} classe="cat-grids" cancelado={cancelado} planeado={t.estado === 'planeado'}
      soLer={consulta && t.estado !== 'planeado'}
      etiqueta="Grids" classeEtiqueta="etiqueta-grids"
      texto={<>{tituloTreinoGrid(t, exercicios)}{cancelado && t.motivo_tipo ? <span className="detalhe"> — {textoMotivo(t.motivo_tipo, t.nota)}</span> : t.nota && <span className="detalhe"> · {t.nota}</span>}</>}
      fim={<Estrelas valor={t.estrelas} tamanho={15} />} />
  )
}

/** Grids: junta os dois cães quando fizeram o mesmo exercício e passo, com as mesmas estrelas. */
export function agruparDiasGrids(lista: TreinoGrid[]) {
  return agruparPorDia(lista, (t) => t.estado === 'cancelado' ? null : `${t.estado}|${t.exercicio_id}|${t.passo ?? ''}|${t.estrelas ?? ''}|${t.nota ?? ''}`)
}
