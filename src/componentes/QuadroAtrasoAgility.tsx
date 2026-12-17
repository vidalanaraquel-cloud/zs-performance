import { useState } from 'react'
import { dicaCao, proximoTreino, type GrupoAtraso } from '../lib/agilityAtraso'
import { textoDias } from '../lib/fitnessAtraso'
import { nomeFoco, textoOrigem, type FocoTreino } from '../lib/foco'
import { dataCurta } from '../lib/datas'
import type { Competencia } from '../lib/tipos'

/** Quantas linhas se veem antes de "Ver tudo". */
const VISIVEIS = 4

/** "Há mais tempo sem treinar" do Agility, igual ao do Fitness: grupos do mais esquecido para o mais recente. */
export function QuadroAtrasoAgility({ grupos, cao, foco, competencias = [] }: { grupos: GrupoAtraso[] | undefined; cao: { grau_competicao: string | null; data_nascimento: string | null }; foco?: FocoTreino; competencias?: Competencia[] }) {
  const [tudo, setTudo] = useState(false)
  if (!grupos) return null
  const atrasados = grupos.filter((g) => g.atrasado).length
  // Grupos que já estão no 💡 Para o próximo treino: não repetir o "Experimente"
  const jaNoProximo = new Set(foco ? [] : proximoTreino(grupos).map((p) => p.grupo))
  const mostrar = tudo ? grupos : grupos.slice(0, Math.max(Math.min(atrasados, VISIVEIS), 3))
  return (
    <aside className="quadro-atraso quadro-atraso-agility" aria-label="Há mais tempo sem treinar">
      <span className="quadro-atraso-titulo">Há mais tempo sem treinar</span>
      <span className="quadro-atraso-dica">{dicaCao(cao)}</span>
      {foco ? (
        // Escolhido pela Ana depois da prova ou de um treino com treinador: vem antes das sugestões automáticas
        <div className="proximo-treino proximo-treino-foco">
          <strong>🎯 Para treinar mais</strong>
          <ul>
            {foco.competencia_ids.map((id) => <li key={id}><b>{nomeFoco(competencias, id)}</b> <small className="detalhe">({textoOrigem(foco.origens?.[id] ?? foco.origem)})</small></li>)}
            {foco.nota?.trim() && <li>{foco.nota}</li>}
          </ul>
          <span className="detalhe">Até {dataCurta(foco.fim).toLowerCase()}</span>
        </div>
      ) : (
        <div className="proximo-treino">
          <strong>💡 Para o próximo treino</strong>
          <ul>
            {proximoTreino(grupos).map((p) => <li key={p.grupo}><b>{p.grupo}</b>{p.ideia ? `: ${p.ideia}` : ''}</li>)}
          </ul>
        </div>
      )}
      <ul>
        {mostrar.map((g) => (
          <li key={g.nome} className={g.atrasado ? 'atrasada' : g.bloqueado || g.dias === null ? 'sem-registo' : ''}>
            <div className="quadro-atraso-linha">
              <span>{g.nome}</span>
              <span className="quadro-atraso-dias">
                {g.bloqueado ? '🔒 mais tarde' : <>{g.atrasado ? '⚠️ ' : g.dias === null ? '' : '✓ '}{g.dias === null ? (g.atrasado ? 'ainda não treinou' : 'ainda sem registo') : textoDias(g.dias)}</>}
              </span>
            </div>
            {g.bloqueado && <span className="quadro-atraso-prazo">{g.bloqueado}</span>}
            {g.etapa && !g.atrasado && <span className="quadro-atraso-etapa">{g.etapa}</span>}
            {g.atrasado && g.sugestoes.length > 0 && !jaNoProximo.has(g.nome) && <span className="quadro-atraso-sugeridos">Experimente: {g.sugestoes.join(' · ')}</span>}
            {g.atrasado && <span className="quadro-atraso-prazo">Ideal: de {g.prazo} em {g.prazo} dias</span>}
          </li>
        ))}
      </ul>
      {grupos.length > mostrar.length && <button type="button" className="link quadro-atraso-mais" onClick={() => setTudo(true)}>Ver tudo ({grupos.length})</button>}
      {tudo && <button type="button" className="link quadro-atraso-mais" onClick={() => setTudo(false)}>Ver menos</button>}
    </aside>
  )
}
