import { useState } from 'react'
import type { GrupoAtraso } from '../lib/agilityAtraso'
import { textoDias } from '../lib/fitnessAtraso'
import { nomeFoco, textoOrigem, type FocoTreino } from '../lib/foco'
import { dataCurta } from '../lib/datas'
import type { Competencia } from '../lib/tipos'

/** Quantos grupos em atraso se veem antes de "Ver mais" (o Agility tem 13 grupos, o Fitness só 5). */
const VISIVEIS = 4

/**
 * Grupos do Agility de um cão, igual ao quadro do Fitness (pedido da Ana, 22/12): em cima o aviso
 * "Precisa de treinar" com 2 sugestões por grupo, por baixo há quantos dias treinou os que estão em dia.
 */
export function QuadroAtrasoAgility({ grupos, foco, competencias = [] }: { grupos: GrupoAtraso[] | undefined; foco?: FocoTreino; competencias?: Competencia[] }) {
  const [tudo, setTudo] = useState(false)
  if (!grupos) return null
  const atrasados = grupos.filter((g) => g.atrasado)
  const visiveis = tudo ? atrasados : atrasados.slice(0, VISIVEIS)
  // O que está há mais dias sem treinar primeiro
  const emDia = grupos.filter((g) => !g.atrasado && !g.bloqueado && g.dias !== null).sort((a, b) => b.dias! - a.dias!)
  const semRegisto = grupos.filter((g) => !g.atrasado && !g.bloqueado && g.dias === null)
  const bloqueados = grupos.filter((g) => g.bloqueado)
  return (
    <>
      {foco && (
        // Escolhido pela Ana depois da prova ou de um treino com treinador: vem antes de tudo
        <aside className="quadro-atraso quadro-atraso-agility" aria-label="Para treinar mais">
          <div className="proximo-treino proximo-treino-foco">
            <strong>🎯 Para treinar mais</strong>
            <ul>
              {foco.competencia_ids.map((id) => <li key={id}><b>{nomeFoco(competencias, id)}</b> <small className="detalhe">({textoOrigem(foco.origens?.[id] ?? foco.origem)})</small></li>)}
              {foco.nota?.trim() && <li>{foco.nota}</li>}
            </ul>
            <span className="detalhe">Até {dataCurta(foco.fim).toLowerCase()}</span>
          </div>
        </aside>
      )}
      {atrasados.length > 0 && (
        <aside className="quadro-atraso quadro-atraso-agility" aria-label="Precisa de treinar">
          <span className="quadro-atraso-titulo">⚠️ Precisa de treinar</span>
          <ul>
            {visiveis.map((g) => (
              <li key={g.nome} className="atrasada">
                <div className="quadro-atraso-linha">
                  <span>{g.nome}</span>
                  <span className="quadro-atraso-dias">{textoDias(g.dias)}{g.dias !== null && <small> (ideal: {g.prazo})</small>}</span>
                </div>
                {g.sugestoes.length > 0 && <span className="quadro-atraso-sugeridos">Experimente: {g.sugestoes.slice(0, 2).join(' · ')}</span>}
              </li>
            ))}
          </ul>
          {atrasados.length > VISIVEIS && <button type="button" className="link quadro-atraso-mais" onClick={() => setTudo(!tudo)}>{tudo ? 'Ver menos' : `Ver mais ${atrasados.length - VISIVEIS}`}</button>}
        </aside>
      )}
      {emDia.length + semRegisto.length + bloqueados.length > 0 && (
        <aside className="quadro-atraso quadro-atraso-agility quadro-em-dia" aria-label="Grupos em dia">
          {emDia.length > 0 && (
            <>
              <span className="quadro-atraso-titulo">{atrasados.length > 0 ? '✓ Em dia' : '✓ Tudo em dia'}</span>
              <ul>
                {emDia.map((g) => (
                  <li key={g.nome}>
                    <div className="quadro-atraso-linha"><span>{g.nome}</span><span className="quadro-atraso-dias">{textoDias(g.dias)}</span></div>
                    {g.etapa && <span className="quadro-atraso-etapa">{g.etapa}</span>}
                  </li>
                ))}
              </ul>
            </>
          )}
          {semRegisto.length > 0 && <span className="quadro-atraso-nota">Ainda sem registo: {semRegisto.map((g) => g.nome).join(', ')}</span>}
          {bloqueados.map((g) => <span key={g.nome} className="quadro-atraso-nota">🔒 {g.nome}: {g.bloqueado}</span>)}
        </aside>
      )}
    </>
  )
}
