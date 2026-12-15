import { Link } from 'react-router-dom'
import type { Cao, Competicao, EstadoCompeticao, Manga } from '../lib/tipos'
import { NOMES_QUALIFICACAO, nomeEstadoCompeticao, NOMES_TIPO_MANGA } from '../lib/tipos'
import { dataCurta, hojeISO } from '../lib/datas'
import { Estrelas } from './Treinos'
import { IcTrofeu } from './Icones'
import { contarPontos, textoPontos } from '../lib/pontos'
import { useRegras } from '../lib/regras'

/** Colunas de uma prova com as suas mangas (para listas). */
export const SELECAO_COMPETICAO = '*, competicao_mangas(*)'

const num = (v: number) => String(Math.round(v * 100) / 100).replace('.', ',')

/** Penalização total de uma manga: 5 por falta, 5 por recusa e a penalização por excesso de tempo (se houve). */
export function penalizacao(m: Manga): number | null {
  if (m.eliminado) return null
  if (m.faltas == null && m.recusas == null && m.penalizacao_tempo == null) return null
  return (m.faltas ?? 0) * 5 + (m.recusas ?? 0) * 5 + Number(m.penalizacao_tempo ?? 0)
}

export const nomeManga = (m: Manga) => (m.tipo === 'outra' ? m.nome || `Outra${m.outra_de ? ` de ${NOMES_TIPO_MANGA[m.outra_de]}` : ''}` : NOMES_TIPO_MANGA[m.tipo])

/** Resumo de uma manga numa linha: "Agility: 0 faltas · 32,4 s · 3.º de 25 · Excelente". */
export function textoManga(m: Manga): string {
  if (m.eliminado) return 'Eliminado'
  const p = penalizacao(m)
  return [
    p === 0 ? 'Limpo (0)' : p != null ? `${num(p)} de penalização` : null,
    m.tempo != null ? `${num(Number(m.tempo))} s` : null,
    m.velocidade != null ? `${num(Number(m.velocidade))} m/s` : null,
    m.lugar ? `${m.lugar}.º${m.participantes ? ` de ${m.participantes}` : ''}` : null,
    m.qualificacao ? NOMES_QUALIFICACAO[m.qualificacao] : null,
  ].filter(Boolean).join(' · ')
}

export function EtiquetaEstadoCompeticao({ estado, data }: { estado: EstadoCompeticao; data?: string | null }) {
  if (estado === 'realizada') return null
  return <span className={`etiqueta estado-${estado}`}>{nomeEstadoCompeticao(estado, data)}</span>
}

export const tituloProva = (c: Competicao) => c.nome || c.local || c.tipo_prova || 'Prova'
/** Resumo curto para as listas: só o lugar e a qualificação (o resto vê-se ao abrir a prova). */
export function textoMangaCurto(m: Manga): string {
  if (m.eliminado) return 'Eliminado'
  const curto = [m.lugar ? `${m.lugar}.º` : null, m.qualificacao ? NOMES_QUALIFICACAO[m.qualificacao] : null].filter(Boolean).join(' · ')
  if (curto) return curto
  const p = penalizacao(m)
  return p === 0 ? 'Limpo' : p != null ? `${num(p)} de penalização` : ''
}

/** Linha resumida de uma prova, usada na lista, na semana do cão, no perfil e no Início. */
export function ResumoCompeticao({ c, cao, mostrarData = true, mostrarCao = false }: { c: Competicao; cao?: Cao; mostrarData?: boolean; mostrarCao?: boolean }) {
  const mangas = [...(c.competicao_mangas ?? [])].sort((a, b) => a.ordem - b.ordem)
  const detalhes = [c.tipo_prova, c.grau ? `Grau ${c.grau}` : null, c.categoria].filter(Boolean).join(' · ')
  return (
    <Link to={`/provas/prova/${c.evento_id ?? c.id}`} className={`resumo-treino resumo-competicao estado-${c.estado}`} style={cao ? { borderLeftColor: cao.cor_calendario } : undefined}>
      <div className="resumo-topo">
        <span className="icone-prova"><IcTrofeu tamanho={16} /></span>
        {mostrarData && <strong>{dataCurta(c.data)}</strong>}
        {mostrarCao && cao && <strong style={{ color: cao.cor_calendario }}>{cao.nome}</strong>}
        <EtiquetaEstadoCompeticao estado={c.estado} data={c.data} />
        {c.estado === 'realizada' && <Estrelas valor={c.estrelas} tamanho={15} />}
      </div>
      <div className="resumo-texto">
        <span>{tituloProva(c)}</span>
        {(detalhes || (c.nome && c.local)) && <span className="detalhe">{[detalhes, c.nome ? c.local : null].filter(Boolean).join(' · ')}</span>}
      </div>
      {c.estado === 'realizada' && mangas.length > 0 && (
        <ul className="resumo-mangas">
          {mangas.map((m, i) => <li key={m.id ?? i}><strong>{nomeManga(m)}</strong> {textoMangaCurto(m)} <EtiquetaPontos m={m} prova={c} /></li>)}
        </ul>
      )}
    </Link>
  )
}

const DIAS_ABREV = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
export const diaCurto = (iso: string) => `${DIAS_ABREV[new Date(iso + 'T12:00:00Z').getUTCDay()]} ${iso.slice(8, 10)}/${iso.slice(5, 7)}`

/** Uma linha por prova (todas as datas juntas), usada na lista de competições. */
export function ResumoProva({ dias, cao, mostrarCao = false, mostrarEstrela = true }: { dias: Competicao[]; cao?: Cao; mostrarCao?: boolean; mostrarEstrela?: boolean }) {
  const p = dias[0]
  const estados = Array.from(new Set(dias.map((d) => d.estado)))
  // Fim de semana com pelo menos um dia feito conta como Realizada (ex.: sábado feito, domingo "Não fui")
  const estadoGeral = estados.length === 1 ? estados[0] : estados.includes('realizada') ? 'realizada' : null
  return (
    <Link to={`/provas/prova/${p.evento_id ?? p.id}`} className={`resumo-treino resumo-competicao estado-${estadoGeral ?? 'misto'}`} style={cao ? { borderLeftColor: cao.cor_calendario } : undefined}>
      <div className="resumo-topo">
        <span className="icone-prova"><IcTrofeu tamanho={16} /></span>
        <strong>{mostrarEstrela && dias.some((d) => d.importante) && <span className="prova-estrela-mini" aria-label="Importante">⭐ </span>}{tituloProva(p)}</strong>
        {mostrarCao && cao && <strong style={{ color: cao.cor_calendario }}>{cao.nome}</strong>}
        {/* "Planeada" é o normal de uma prova futura: não se mostra (o visto "Inscrever" já o diz) */}
        {estadoGeral && !(estadoGeral === 'planeada' && dias[dias.length - 1].data >= hojeISO()) && <EtiquetaEstadoCompeticao estado={estadoGeral} data={dias[dias.length - 1]?.data} />}
      </div>
      <div className="resumo-texto">
        <span className="detalhe">{dias.map((d) => diaCurto(d.data)).join(', ')}{p.organizador && <> · <b className="prova-organizador">{p.organizador}</b></>}</span>
      </div>
      {dias.some((d) => d.estado === 'realizada' || (estados.length > 1)) && (
        <ul className="resumo-mangas">
          {dias.map((d) => (
            <li key={d.id}>
              <strong>{diaCurto(d.data)}</strong>{' '}
              {d.estado === 'realizada'
                ? (d.competicao_mangas ?? []).length
                  ? [...(d.competicao_mangas ?? [])].sort((a, b) => a.ordem - b.ordem).map((m, i) => (
                    <span key={m.id ?? i}>{i > 0 && ' · '}{nomeManga(m)}: {textoMangaCurto(m) || '—'} <EtiquetaPontos m={m} prova={d} /></span>
                  ))
                  : 'Realizada'
                : nomeEstadoCompeticao(d.estado, d.data)}
            </li>
          ))}
        </ul>
      )}
    </Link>
  )
}

/** Destaque dos pontos de uma manga: "PA em Agility" (graus 1 e 2) ou "PE + PV em Jumping" (grau 3, só CN e Espanha). */
export function EtiquetaPontos({ m, prova }: { m: Manga; prova: Pick<Competicao, 'grau' | 'tipo_prova' | 'categoria'> }) {
  const regras = useRegras()
  const t = textoPontos(m, prova, regras)
  return t ? <span className="etiqueta etiqueta-pontos">★ {t}</span> : null
}

/** Quadro de pontos (PA, PE, PV) por tipo de manga, a partir das provas realizadas. */
export function QuadroPontos({ provas, titulo = 'Pontos' }: { provas: Competicao[]; titulo?: string }) {
  const c = contarPontos(provas, useRegras())
  const linhas = (['PA', 'PE', 'PV'] as const).filter((p) => c[p].total > 0)
  const nomes = { PA: 'PA (ascensão)', PE: 'PE (excelência)', PV: 'PV (velocidade)' }
  return (
    <div className="quadro-pontos">
      <h3>{titulo}</h3>
      {linhas.length === 0 ? <p className="detalhe">Ainda sem pontos. Cada Excelente Zerado dá um PA (graus 1 e 2) ou um PE (grau 3); no grau 3, uma manga rápida dá um PV.</p> : (
        <table>
          <thead><tr><th></th><th>Agility</th><th>Jumping</th><th>Total</th></tr></thead>
          <tbody>
            {linhas.map((p) => <tr key={p}><th>{nomes[p]}</th><td>{c[p].agility}</td><td>{c[p].jumping}</td><td><strong>{c[p].total}</strong></td></tr>)}
          </tbody>
        </table>
      )}
    </div>
  )
}

/** Contas das provas feitas: por tipo de prova (CN, Espanha, Joker…) e as mangas. */
export function contarProvas(realizadas: Competicao[]) {
  const ORDEM = ['Campeonato Nacional', 'Espanha', 'Joker', 'Seletiva', 'Open', 'Outra']
  const tipos = new Map<string, number>()
  for (const p of realizadas) { const t = p.tipo_prova || 'Sem tipo'; tipos.set(t, (tipos.get(t) ?? 0) + 1) }
  const posicao = (t: string) => (ORDEM.includes(t) ? ORDEM.indexOf(t) : 99)
  const mangas = realizadas.flatMap((p) => p.competicao_mangas ?? [])
  return {
    porTipo: [...tipos.entries()].sort((a, b) => posicao(a[0]) - posicao(b[0])),
    mangas: mangas.length,
    zerados: mangas.filter((m) => !m.eliminado && m.qualificacao === 'excelente_zerado').length,
    excelentes: mangas.filter((m) => !m.eliminado && m.qualificacao === 'excelente').length,
    eliminados: mangas.filter((m) => m.eliminado).length,
  }
}

/** Porquê das eliminações: "Discriminação 3 · Condução 2"; "Correção" (de propósito) conta à parte. */
export function contarMotivos(realizadas: Competicao[]) {
  const n = new Map<string, number>()
  let corrigir = 0
  for (const m of realizadas.flatMap((p) => p.competicao_mangas ?? [])) {
    if (!m.eliminado) continue
    for (const mo of m.eliminacao_motivos ?? []) {
      if (mo === 'Correção') corrigir++
      else n.set(mo, (n.get(mo) ?? 0) + 1)
    }
  }
  return { motivos: [...n.entries()].sort((a, b) => b[1] - a[1]), corrigir }
}

export function LinhaEliminacoes({ e }: { e: ReturnType<typeof contarMotivos> }) {
  if (e.motivos.length === 0 && e.corrigir === 0) return null
  return (
    <p className="detalhe linha-eliminacoes">
      {e.motivos.length > 0 && <>Eliminações: {e.motivos.map(([mo, k]) => `${mo} ${k}`).join(' · ')}</>}
      {e.corrigir > 0 && <>{e.motivos.length > 0 ? <br /> : null}De propósito, para corrigir: {e.corrigir}</>}
    </p>
  )
}

const NOME_TIPO: Record<string, [string, string]> = {
  'Campeonato Nacional': ['🇵🇹 CN', '🇵🇹 CN'], Espanha: ['🇪🇸 Espanha', '🇪🇸 Espanha'], Joker: ['Joker', 'Joker'],
  Seletiva: ['Seletiva', 'Seletivas'], Open: ['Open', 'Open'], Outra: ['Outra', 'Outras'], 'Sem tipo': ['sem tipo', 'sem tipo'],
}

/** Linha "2 CN · 5 Espanha · 1 Joker" por baixo dos contadores. */
export function PaisesProvas({ c }: { c: ReturnType<typeof contarProvas> }) {
  if (c.porTipo.length === 0) return null
  return (
    <div className="paises-provas">
      {c.porTipo.map(([t, n]) => {
        const nome = NOME_TIPO[t] ?? [t, t]
        return <span key={t}><strong>{n}</strong> {n === 1 ? nome[0] : nome[1]}</span>
      })}
    </div>
  )
}

/**
 * Página Provas: resultados da época de cada cão (quantos Excelentes, Eliminados…) e o que dá faltas.
 * Os pontos do campeonato ficam na Evolução (para não repetir informação).
 */
export function ResultadosEpoca({ caes, provas, epoca }: { caes: Cao[]; provas: Competicao[]; epoca: { nome: string; inicio: string; fim: string } }) {
  const blocos = caes.map((c) => {
    const ps = provas.filter((p) => p.cao_id === c.id && p.estado === 'realizada' && p.data >= epoca.inicio && p.data <= epoca.fim)
    const faltas = new Map<string, number>()
    for (const m of ps.flatMap((p) => p.competicao_mangas ?? [])) for (const o of m.faltas_obstaculos ?? []) faltas.set(o, (faltas.get(o) ?? 0) + 1)
    return { c, ps, contas: contarProvas(ps), faltas: [...faltas.entries()].sort((x, y) => y[1] - x[1]), elim: contarMotivos(ps) }
  }).filter((b) => b.ps.length > 0)
  if (blocos.length === 0) return null
  const pl = (n: number, um: string, varios: string) => `${n === 1 ? um : varios}`
  return (
    <section className="cartao">
      <h2>{epoca.nome}</h2>
      {blocos.map(({ c, ps, contas, faltas, elim }) => {
        const max = faltas[0]?.[1] ?? 1
        return (
          <div key={c.id} className="bloco-cao" style={{ borderLeftColor: c.cor_calendario }}>
            <h3 className="nome-cao-bloco" style={{ color: c.cor_calendario }}>{c.nome}</h3>
            <div className="contadores">
              <span><strong>{ps.length}</strong> {pl(ps.length, 'prova', 'provas')}</span>
              <span><strong>{contas.mangas}</strong> {pl(contas.mangas, 'manga', 'mangas')}</span>
              <span><strong>{contas.zerados}</strong> {pl(contas.zerados, 'Excelente Zerado', 'Excelentes Zerados')}</span>
              <span><strong>{contas.excelentes}</strong> {pl(contas.excelentes, 'Excelente', 'Excelentes')}</span>
              <span><strong>{contas.eliminados}</strong> {pl(contas.eliminados, 'Eliminado', 'Eliminados')}</span>
            </div>
            <PaisesProvas c={contas} />
            <LinhaEliminacoes e={elim} />
            <h4 className="titulo-bloco">O que dá faltas</h4>
            {faltas.length === 0 ? <p className="detalhe">Sem faltas registadas por obstáculo.</p> : (
              <ul className="barras">
                {faltas.map(([o, n]) => (
                  <li key={o}><span className="barras-nome">{o}</span><span className="barras-fundo"><span style={{ width: `${(n / max) * 100}%` }} /></span><strong>{n}</strong></li>
                ))}
              </ul>
            )}
          </div>
        )
      })}
    </section>
  )
}
