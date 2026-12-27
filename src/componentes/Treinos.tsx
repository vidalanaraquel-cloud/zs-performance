import { EscolherMotivo } from './Motivos'
import { textoMotivo, type MotivoTipo } from '../lib/motivos'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { Cao, Competencia, EstadoTreino, Treino } from '../lib/tipos'
import { NOMES_ESTADO_TREINO } from '../lib/tipos'
import { nomeCaminho, nomeCurto, pontas } from '../lib/dados'
import { dataCurta } from '../lib/datas'
import { coisasTreinadas, juntaSe, type CoisaTreinada } from '../lib/treinosDia'
import { IcEstrela, IcRelogio } from './Icones'

/** Estrelas de 1 a 5. Tocar na mesma estrela outra vez apaga a classificação. */
export function Estrelas({ valor, aoMudar, tamanho = 26, rotulo }: { valor: number | null; aoMudar?: (v: number | null) => void; tamanho?: number; rotulo?: string }) {
  if (!aoMudar) {
    if (!valor) return null
    return (
      <span className="estrelas so-ler" aria-label={`${valor} de 5 estrelas`} title={`${valor} de 5`}>
        {[1, 2, 3, 4, 5].map((n) => <IcEstrela key={n} tamanho={tamanho} cheia={n <= valor} />)}
      </span>
    )
  }
  return (
    <span className="estrelas" role="radiogroup" aria-label={rotulo ?? 'Classificação'}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button type="button" key={n} role="radio" aria-checked={valor === n} aria-label={`${n} ${n === 1 ? 'estrela' : 'estrelas'}`}
          className={valor && n <= valor ? 'cheia' : ''} onClick={() => aoMudar(valor === n ? null : n)}>
          <IcEstrela tamanho={tamanho} cheia={!!valor && n <= valor} />
        </button>
      ))}
    </span>
  )
}

/** Uma linha de estrelas por cão (quando o mesmo treino é registado para vários cães). */
export function EstrelasPorCao({ linhas, tamanho = 26, rotulo }: { linhas: { cao: { id: string; nome: string; cor_calendario?: string | null }; valor: number | null; aoMudar: (v: number | null) => void }[]; tamanho?: number; rotulo: string }) {
  return (
    <div className="estrelas-caes">
      {linhas.map(({ cao, valor, aoMudar }) => (
        <div key={cao.id} className="estrelas-cao">
          <strong style={{ color: cao.cor_calendario ?? undefined }}>{cao.nome}</strong>
          <Estrelas valor={valor} aoMudar={aoMudar} tamanho={tamanho} rotulo={`${rotulo} · ${cao.nome}`} />
        </div>
      ))}
    </div>
  )
}

export function EtiquetaEstado({ estado }: { estado: EstadoTreino }) {
  // "Realizado" é o normal: só se mostra o que é diferente (Planeado, Cancelado).
  if (estado === 'realizado') return null
  return <span className={`etiqueta estado-${estado}`}>{NOMES_ESTADO_TREINO[estado]}</span>
}

/** Linha resumida de um treino, usada na semana, no diário e no Início. */
export function ResumoTreino({ t, cao, competencias, mostrarData = true, mostrarCao = false }: { t: Treino; cao?: Cao; competencias: Competencia[]; mostrarData?: boolean; mostrarCao?: boolean }) {
  const escolhidas = (t.treino_competencias ?? []).map((tc) => tc.competencia_id)
  const nomes = pontas(competencias, escolhidas).map((id) => nomeCurto(competencias, id)).filter(Boolean)
  if (t.categoria === 'descanso') {
    return (
      <Link to={`/agility/treino/${t.id}`} className={`resumo-treino descanso estado-${t.estado}`} style={cao ? { borderLeftColor: cao.cor_calendario } : undefined}>
        <div className="resumo-topo">
          {mostrarData && <strong>{dataCurta(t.data)}</strong>}
          {mostrarCao && cao && <strong style={{ color: cao.cor_calendario }}>{cao.nome}</strong>}
          <span className="etiqueta etiqueta-descanso">{t.motivo_tipo ? 'Descanso forçado' : 'Descanso'}</span>
          {t.motivo_tipo && <span className="detalhe">{textoMotivo(t.motivo_tipo, t.observacoes)}</span>}
        </div>
      </Link>
    )
  }
  return (
    <Link to={`/agility/treino/${t.id}`} className={`resumo-treino estado-${t.estado}`} style={cao ? { borderLeftColor: cao.cor_calendario } : undefined}>
      <div className="resumo-topo">
        {mostrarData && <strong>{dataCurta(t.data)}</strong>}
        {mostrarCao && cao && <strong style={{ color: cao.cor_calendario }}>{cao.nome}</strong>}
        {t.categoria === 'trilho' && <span className="etiqueta etiqueta-trilho">Trilho</span>}
        {t.treinador && <span className="etiqueta etiqueta-treinador">Com {t.treinador}</span>}
        <EtiquetaEstado estado={t.estado} />
        {t.estado === 'realizado' && <Estrelas valor={t.estrelas} tamanho={15} />}
      </div>
      <div className="resumo-texto">
        {t.categoria === 'trilho' ? (
          <span>{[t.km != null ? `${String(t.km).replace('.', ',')} km` : null, t.nadou ? 'nadou' : null].filter(Boolean).join(' · ') || 'Trilho'}</span>
        ) : t.tipo && <span>{t.tipo}</span>}
        {t.objetivo_sessao && <span className="detalhe">{t.objetivo_sessao}</span>}
      </div>
      {(nomes.length > 0 || t.duracao_min) && (
        <div className="resumo-rodape">
          {nomes.map((n) => <span key={n} className="chip-mini">{n}</span>)}
          {t.duracao_min && <span className="detalhe duracao"><IcRelogio tamanho={14} /> {t.duracao_min} min</span>}
        </div>
      )}
    </Link>
  )
}

/** As linhas de um cartão de Agility: uma por coisa treinada, com as suas estrelas. Tocar abre só essa (soLer: não abre). */
export function LinhasTreinadas({ coisas, soLer = false }: { coisas: CoisaTreinada[]; soLer?: boolean }) {
  return (
    <span className="treinadas">
      {coisas.map((c) => {
        const dentro = <><span>{c.nome}{c.treinador && <span className="detalhe"> · com {c.treinador}</span>}</span><Estrelas valor={c.estrelas} tamanho={15} /></>
        return soLer ? <span key={c.chave} className="treinada">{dentro}</span> : <Link key={c.chave} to={`/agility/treino/${c.treinoId}`} className="treinada">{dentro}</Link>
      })}
    </span>
  )
}

/** Um cartão com tudo o que o cão treinou no Agility nesse dia (pedido da Ana, 27/12). O que não se junta mostra-se como antes. */
export function ResumoTreinosDia({ ts, cao, competencias, mostrarData = true, mostrarCao = false }: { ts: Treino[]; cao?: Cao; competencias: Competencia[]; mostrarData?: boolean; mostrarCao?: boolean }) {
  if (!juntaSe(ts[0])) return <ResumoTreino t={ts[0]} cao={cao} competencias={competencias} mostrarData={mostrarData} mostrarCao={mostrarCao} />
  return (
    <div className="resumo-treino treinos-dia" style={cao ? { borderLeftColor: cao.cor_calendario } : undefined}>
      <div className="resumo-topo">
        {mostrarData && <strong>{dataCurta(ts[0].data)}</strong>}
        {mostrarCao && cao && <strong style={{ color: cao.cor_calendario }}>{cao.nome}</strong>}
        {/* Na página do Agility já se sabe que é Agility */}
        {!mostrarData && <span className="etiqueta etiqueta-treino">Agility</span>}
      </div>
      <LinhasTreinadas coisas={ts.flatMap((t) => coisasTreinadas(t, competencias))} />
    </div>
  )
}

/** A Team: treino planeado para hoje. Mostra o plano e pergunta "foi isto?" (✓) ou "mudou" (✗). */
export function PlanoHoje({ t, competencias, aoCancelar }: { t: Treino; competencias: Competencia[]; aoCancelar: (motivo: MotivoTipo, texto: string) => Promise<void> }) {
  const escolhidas = (t.treino_competencias ?? []).map((tc) => tc.competencia_id)
  // Só com a lista de escolhas carregada (antes disso os nomes vinham vazios e ficavam linhas em branco)
  // Nome curto ("Slalom › 4 varas", como no Diário); tocar mostra o caminho todo (menos texto, pedido da Ana 18/12)
  const plano = competencias.length === 0 ? [] : pontas(competencias, escolhidas).map((id) => ({ id, nome: nomeCurto(competencias, id), todo: nomeCaminho(competencias, id) })).filter((p) => p.nome)
  return (
    <CartaoPlanoHoje titulo={t.categoria === 'trilho' ? 'Trilho planeado' : 'Treino planeado'} para={`/agility/treino/${t.id}`} mudouPara={`/agility/treino/${t.id}?mudou=1`}
      extraTopo={t.treinador && <span className="etiqueta etiqueta-treinador">Com {t.treinador}</span>} aoCancelar={aoCancelar}>
      {t.categoria === 'trilho'
        ? (t.km != null ? <span className="detalhe">{`${String(t.km).replace('.', ',')} km`}</span> : null)
        : plano.length > 0 ? <ol className="plano-fitness-lista">{plano.map((p) => <LinhaPlanoAgility key={p.id} curto={p.nome} todo={p.todo} />)}</ol> : competencias.length === 0 ? null : <span className="detalhe">Sem exercícios escolhidos.</span>}
    </CartaoPlanoHoje>
  )
}

/**
 * Cartão de um plano de hoje (A Team): o plano e ✓ Foi isto / ✗ Mudou (Treinei outra coisa · Foi cancelado + motivo).
 * Igual para Agility, Fitness e Grids (pedido da Ana, 17/12). ✓ abre o registo já como feito (?feito=1).
 */
export function CartaoPlanoHoje({ titulo, para, mudouPara, extraTopo, classe = '', aoCancelar, children }: {
  titulo: string; para: string; mudouPara?: string; extraTopo?: ReactNode; classe?: string; aoCancelar: (motivo: MotivoTipo, texto: string) => Promise<void>; children?: ReactNode
}) {
  const [mudou, setMudou] = useState(false)
  const [aCancelar, setACancelar] = useState(false)
  const [aGuardar, setAGuardar] = useState(false)
  return (
    <div className={`plano-hoje ${classe}`}>
      <div className="plano-hoje-topo">
        <strong>{titulo}</strong>
        {extraTopo}
        <Link to={para} className="link">ver</Link>
      </div>
      {children}
      {!mudou ? (
        <div className="plano-hoje-botoes">
          <Link to={`${para}?feito=1`} className="botao-sim">✓ Foi isto</Link>
          <button type="button" className="botao-nao" onClick={() => setMudou(true)}>✗ Mudou</button>
        </div>
      ) : !aCancelar ? (
        <div className="plano-hoje-botoes">
          <Link to={mudouPara ?? `${para}?feito=1`} className="botao-sim">Treinei outra coisa</Link>
          <button type="button" className="botao-nao" onClick={() => setACancelar(true)}>Foi cancelado</button>
          <button type="button" className="link" onClick={() => setMudou(false)}>Voltar</button>
        </div>
      ) : (
        <div className="plano-hoje-mudou">
          <EscolherMotivo aGuardar={aGuardar} pergunta="Porque foi cancelado?" aoEscolher={async (m, texto) => { setAGuardar(true); await aoCancelar(m, texto); setAGuardar(false) }} />
          <button type="button" className="link" onClick={() => setACancelar(false)}>Voltar</button>
        </div>
      )}
    </div>
  )
}

/** Uma linha do plano de Agility de hoje: nome curto; se o caminho for maior, tocar mostra-o todo. */
function LinhaPlanoAgility({ curto, todo }: { curto: string; todo: string }) {
  const [aberta, setAberta] = useState(false)
  if (curto === todo) return <li>{curto}</li>
  return (
    <li>
      <button type="button" className="plano-linha-curta" aria-expanded={aberta} onClick={() => setAberta(!aberta)}>{curto}</button>
      {aberta && <span className="plano-linha-nome">{todo}</span>}
    </li>
  )
}
