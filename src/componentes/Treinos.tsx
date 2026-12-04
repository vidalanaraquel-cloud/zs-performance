import { Link } from 'react-router-dom'
import type { Cao, Competencia, EstadoTreino, Treino } from '../lib/tipos'
import { NOMES_ESTADO_TREINO } from '../lib/tipos'
import { nomeCurto, pontas } from '../lib/dados'
import { dataCurta } from '../lib/datas'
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

export function EtiquetaEstado({ estado }: { estado: EstadoTreino }) {
  return <span className={`etiqueta estado-${estado}`}>{NOMES_ESTADO_TREINO[estado]}</span>
}

/** Linha resumida de um treino, usada na semana, no diário e no Início. */
export function ResumoTreino({ t, cao, competencias, mostrarData = true, mostrarCao = false }: { t: Treino; cao?: Cao; competencias: Competencia[]; mostrarData?: boolean; mostrarCao?: boolean }) {
  const escolhidas = (t.treino_competencias ?? []).map((tc) => tc.competencia_id)
  const nomes = pontas(competencias, escolhidas).map((id) => nomeCurto(competencias, id)).filter(Boolean)
  if (t.categoria === 'descanso') {
    return (
      <Link to={`/agility/treino/${t.id}`} className="resumo-treino descanso" style={cao ? { borderLeftColor: cao.cor_calendario } : undefined}>
        <div className="resumo-topo">
          {mostrarData && <strong>{dataCurta(t.data)}</strong>}
          {mostrarCao && cao && <strong style={{ color: cao.cor_calendario }}>{cao.nome}</strong>}
          <span className="etiqueta etiqueta-descanso">Descanso</span>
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
