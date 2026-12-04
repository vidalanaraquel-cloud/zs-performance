import { Link } from 'react-router-dom'
import type { Cao, Competicao, EstadoCompeticao, Manga } from '../lib/tipos'
import { NOMES_ESTADO_COMPETICAO, NOMES_QUALIFICACAO, NOMES_TIPO_MANGA } from '../lib/tipos'
import { dataCurta } from '../lib/datas'
import { Estrelas } from './Treinos'
import { IcTrofeu } from './Icones'
import { contarPontos, textoPontos } from '../lib/pontos'

/** Colunas de uma prova com as suas mangas (para listas). */
export const SELECAO_COMPETICAO = '*, competicao_mangas(*)'

const num = (v: number) => String(Math.round(v * 100) / 100).replace('.', ',')

/** Penalização total de uma manga: 5 por falta, 5 por recusa e 1 por cada segundo acima do tempo standard. */
export function penalizacao(m: Manga): number | null {
  if (m.eliminado) return null
  if (m.faltas == null && m.recusas == null && (m.tempo == null || m.tsp == null)) return null
  const tempo = m.tempo != null && m.tsp != null ? Math.max(0, Number(m.tempo) - Number(m.tsp)) : 0
  return (m.faltas ?? 0) * 5 + (m.recusas ?? 0) * 5 + tempo
}

export const nomeManga = (m: Manga) => (m.tipo === 'outra' ? m.nome || `Outra${m.outra_de ? ` de ${NOMES_TIPO_MANGA[m.outra_de]}` : ''}` : NOMES_TIPO_MANGA[m.tipo])

/** Resumo de uma manga numa linha: "Agility: 0 faltas · 32,4 s · 3.º de 25 · Excelente". */
export function textoManga(m: Manga): string {
  if (m.eliminado) return 'Eliminado'
  const p = penalizacao(m)
  return [
    p === 0 ? 'Limpo (0)' : p != null ? `${num(p)} de penalização` : null,
    m.tempo != null ? `${num(Number(m.tempo))} s` : null,
    m.lugar ? `${m.lugar}.º${m.participantes ? ` de ${m.participantes}` : ''}` : null,
    m.qualificacao ? NOMES_QUALIFICACAO[m.qualificacao] : null,
  ].filter(Boolean).join(' · ')
}

export function EtiquetaEstadoCompeticao({ estado }: { estado: EstadoCompeticao }) {
  return <span className={`etiqueta estado-${estado}`}>{NOMES_ESTADO_COMPETICAO[estado]}</span>
}

export const tituloProva = (c: Competicao) => c.nome || c.local || c.tipo_prova || 'Prova'

/** Linha resumida de uma prova, usada na lista, na semana do cão, no perfil e no Início. */
export function ResumoCompeticao({ c, cao, mostrarData = true, mostrarCao = false }: { c: Competicao; cao?: Cao; mostrarData?: boolean; mostrarCao?: boolean }) {
  const mangas = [...(c.competicao_mangas ?? [])].sort((a, b) => a.ordem - b.ordem)
  const detalhes = [c.tipo_prova, c.grau ? `Grau ${c.grau}` : null, c.categoria].filter(Boolean).join(' · ')
  return (
    <Link to={`/agility/prova/${c.evento_id ?? c.id}`} className={`resumo-treino resumo-competicao estado-${c.estado}`} style={cao ? { borderLeftColor: cao.cor_calendario } : undefined}>
      <div className="resumo-topo">
        <span className="icone-prova"><IcTrofeu tamanho={16} /></span>
        {mostrarData && <strong>{dataCurta(c.data)}</strong>}
        {mostrarCao && cao && <strong style={{ color: cao.cor_calendario }}>{cao.nome}</strong>}
        <EtiquetaEstadoCompeticao estado={c.estado} />
        {c.estado === 'realizada' && <Estrelas valor={c.estrelas} tamanho={15} />}
      </div>
      <div className="resumo-texto">
        <span>{tituloProva(c)}</span>
        {(detalhes || (c.nome && c.local)) && <span className="detalhe">{[detalhes, c.nome ? c.local : null].filter(Boolean).join(' · ')}</span>}
      </div>
      {c.estado === 'realizada' && mangas.length > 0 && (
        <ul className="resumo-mangas">
          {mangas.map((m, i) => <li key={m.id ?? i}><strong>{nomeManga(m)}</strong> {textoManga(m)} <EtiquetaPontos m={m} grau={c.grau} /></li>)}
        </ul>
      )}
    </Link>
  )
}

const DIAS_ABREV = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const diaCurto = (iso: string) => `${DIAS_ABREV[new Date(iso + 'T12:00:00Z').getUTCDay()]} ${iso.slice(8, 10)}/${iso.slice(5, 7)}`

/** Uma linha por prova (todas as datas juntas), usada na lista de competições. */
export function ResumoProva({ dias, cao, mostrarCao = false }: { dias: Competicao[]; cao?: Cao; mostrarCao?: boolean }) {
  const p = dias[0]
  const estados = Array.from(new Set(dias.map((d) => d.estado)))
  return (
    <Link to={`/agility/prova/${p.evento_id ?? p.id}`} className={`resumo-treino resumo-competicao estado-${estados.length === 1 ? estados[0] : 'misto'}`} style={cao ? { borderLeftColor: cao.cor_calendario } : undefined}>
      <div className="resumo-topo">
        <span className="icone-prova"><IcTrofeu tamanho={16} /></span>
        <strong>{tituloProva(p)}</strong>
        {mostrarCao && cao && <strong style={{ color: cao.cor_calendario }}>{cao.nome}</strong>}
        {estados.length === 1 && <EtiquetaEstadoCompeticao estado={estados[0]} />}
      </div>
      <div className="resumo-texto">
        <span className="detalhe">{[dias.map((d) => diaCurto(d.data)).join(', '), p.organizador].filter(Boolean).join(' · ')}</span>
      </div>
      {dias.some((d) => d.estado === 'realizada' || (estados.length > 1)) && (
        <ul className="resumo-mangas">
          {dias.map((d) => (
            <li key={d.id}>
              <strong>{diaCurto(d.data)}</strong>{' '}
              {d.estado === 'realizada'
                ? (d.competicao_mangas ?? []).length
                  ? [...(d.competicao_mangas ?? [])].sort((a, b) => a.ordem - b.ordem).map((m, i) => (
                    <span key={m.id ?? i}>{i > 0 && ' · '}{nomeManga(m)}: {textoManga(m) || '—'} <EtiquetaPontos m={m} grau={d.grau} /></span>
                  ))
                  : 'Realizada'
                : NOMES_ESTADO_COMPETICAO[d.estado]}
            </li>
          ))}
        </ul>
      )}
    </Link>
  )
}

/** Destaque de um Excelente Zerado: "PA em Agility" (graus 1 e 2) ou "PE + PV em Jumping" (grau 3). */
export function EtiquetaPontos({ m, grau }: { m: Manga; grau: string | null | undefined }) {
  const t = textoPontos(m, grau)
  return t ? <span className="etiqueta etiqueta-pontos">★ {t}</span> : null
}

/** Quadro de pontos (PA, PE, PV) por tipo de manga, a partir das provas realizadas. */
export function QuadroPontos({ provas, titulo = 'Pontos' }: { provas: Competicao[]; titulo?: string }) {
  const c = contarPontos(provas)
  const linhas = (['PA', 'PE', 'PV'] as const).filter((p) => c[p].total > 0)
  const nomes = { PA: 'PA (ascensão)', PE: 'PE (excelência)', PV: 'PV (velocidade)' }
  return (
    <div className="quadro-pontos">
      <h3>{titulo}</h3>
      {linhas.length === 0 ? <p className="detalhe">Ainda sem pontos. Cada Excelente Zerado dá um PA (graus 1 e 2) ou um PE + PV (grau 3).</p> : (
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
