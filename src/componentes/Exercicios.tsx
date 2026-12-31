import type { ReactNode } from 'react'
import type { Competencia } from '../lib/tipos'
import { caminho, pontas } from '../lib/dados'
import { Estrelas, EstrelasPorCao } from './Treinos'
import { IcLixo } from './Icones'

/** Um exercício do treino = um caminho na árvore (ex.: Técnica › Salto › Direcionais). */
export type ExercicioTreino = { chave: string; caminho: string[]; aberto: boolean }

export const novoExercicio = (): ExercicioTreino => ({ chave: crypto.randomUUID(), caminho: [], aberto: true })

/** Reconstrói a lista de exercícios a partir das escolhas guardadas (uma por "ponta"). */
export function exerciciosDe(lista: Competencia[], ids: string[]): ExercicioTreino[] {
  return pontas(lista, ids).map((id) => ({ chave: crypto.randomUUID(), caminho: caminho(lista, id).map((c) => c.id), aberto: false }))
}

/** Todas as escolhas (nós) usadas pelos exercícios, sem repetir. */
export const nosDe = (exs: ExercicioTreino[]) => [...new Set(exs.flatMap((e) => e.caminho))]

const filhosAtivos = (lista: Competencia[], pai: string | null, manter: string[] = []) =>
  lista.filter((c) => (pai ? c.pai_id === pai : !c.pai_id) && (c.ativa || manter.includes(c.id)))

type Props = {
  n: number
  ex: ExercicioTreino
  competencias: Competencia[]
  aoMudar: (ex: ExercicioTreino) => void
  aoTirar: () => void
  nota: (id: string) => string
  mudarNota: (id: string, v: string) => void
  /** Quando o treino está feito: estrelas do exercício (na última escolha). */
  estrelas?: { valor: number | null; aoMudar: (v: number | null) => void }
  /** Registo para vários cães: estrelas de cada um (os desempenhos podem ser diferentes). */
  estrelasCaes?: Parameters<typeof EstrelasPorCao>[0]['linhas']
  /** Conteúdo extra quando a última escolha é esta (ex.: lista de Grids). */
  extra?: (idAtual: string) => ReactNode
  temExtra?: (id: string) => boolean
}

/** "Exercício N": escolhe-se um passo de cada vez (Técnica → Salto → Direcionais). */
export function LinhaExercicio({ n, ex, competencias, aoMudar, aoTirar, nota, mudarNota, estrelas, estrelasCaes, extra, temExtra }: Props) {
  // "Técnica" não aparece (21/12): os obstáculos estão logo à vista; nos dados continua Técnica › Salto › …
  const tecnica = competencias.find((c) => !c.pai_id && c.nome === 'Técnica' && c.ativa)
  const visiveis = ex.caminho.map((id, i) => ({ id, i })).filter((x) => !(tecnica && x.id === tecnica.id && ex.caminho.length > 1))
  const nomes = visiveis.map((x) => competencias.find((c) => c.id === x.id)?.nome ?? '?')
  const atual = ex.caminho.length ? ex.caminho[ex.caminho.length - 1] : null
  const compAtual = competencias.find((c) => c.id === atual)
  // Já se pode classificar com o exercício aberto: não há mais nada para escolher, ou a sub-escolha é opcional
  // (o túnel sozinho; Confiança, Backsides, trabalho de saída…). As estrelas do exercício são as únicas do treino (31/12).
  const nomeAtual = compAtual?.nome.trim().toLowerCase()
  const semMais = Boolean(atual) && filhosAtivos(competencias, atual, ex.caminho).length === 0
  const bastaAssim = Boolean(tecnica && compAtual && (compAtual.pai_id === tecnica.id ? nomeAtual === 'túnel' : ex.caminho.length > 2 && nomeAtual !== 'passo a passo'))

  if (!ex.aberto) {
    return (
      <div className="exercicio fechado">
        <button type="button" className="exercicio-nome" onClick={() => aoMudar({ ...ex, aberto: true })} aria-label={`Mudar o exercício ${n}`}>
          <span className="exercicio-n">Exercício {n}</span>
          <strong>{nomes.join(' › ') || 'Escolher…'}</strong>
          {atual && nota(atual) && <span className="detalhe">{nota(atual)}</span>}
        </button>
        {estrelas && !estrelasCaes && <Estrelas valor={estrelas.valor} aoMudar={estrelas.aoMudar} tamanho={24} rotulo={`Estrelas do exercício ${n}`} />}
        <button type="button" className="botao-icone" aria-label={`Tirar o exercício ${n}`} onClick={aoTirar}><IcLixo tamanho={16} /></button>
        {estrelasCaes && <EstrelasPorCao linhas={estrelasCaes} tamanho={24} rotulo={`Estrelas do exercício ${n}`} />}
      </div>
    )
  }

  const opcoes = filhosAtivos(competencias, atual, ex.caminho)
  function escolher(c: Competencia, antes: string[] = []) {
    const caminhoNovo = [...ex.caminho, ...antes, c.id]
    const temMais = filhosAtivos(competencias, c.id).length > 0 || c.com_texto || Boolean(temExtra?.(c.id))
    aoMudar({ ...ex, caminho: caminhoNovo, aberto: temMais })
  }

  return (
    <div className="exercicio aberto">
      <div className="exercicio-topo">
        <span className="exercicio-n">Exercício {n}</span>
        <button type="button" className="botao-icone" aria-label={`Tirar o exercício ${n}`} onClick={aoTirar}><IcLixo tamanho={16} /></button>
      </div>
      {ex.caminho.length > 0 && (
        <div className="migalhas" aria-label="Escolhido até agora">
          {visiveis.map((x, k) => (
            <button type="button" key={x.id} className="migalha" title="Voltar a este passo"
              onClick={() => aoMudar({ ...ex, caminho: ex.caminho.slice(0, tecnica && ex.caminho[x.i - 1] === tecnica.id && x.i === 1 ? 0 : x.i), aberto: true })}>{nomes[k]} <span aria-hidden="true">✕</span></button>
          ))}
        </div>
      )}
      {!atual && tecnica && (
        <>
          <span className="sub-titulo">Obstáculos</span>
          <div className="chips">
            {filhosAtivos(competencias, tecnica.id).map((c) => <button type="button" key={c.id} className="chip" onClick={() => escolher(c, [tecnica.id])}>{c.nome}</button>)}
          </div>
          <span className="sub-titulo">Sequências</span>
          <div className="chips">
            {opcoes.filter((c) => c.id !== tecnica.id).map((c) => <button type="button" key={c.id} className="chip" onClick={() => escolher(c)}>{c.nome}</button>)}
          </div>
        </>
      )}
      {(bastaAssim || semMais) && (estrelasCaes ? <EstrelasPorCao linhas={estrelasCaes} tamanho={24} rotulo={`Estrelas do exercício ${n}`} />
        : estrelas && <div><Estrelas valor={estrelas.valor} aoMudar={estrelas.aoMudar} tamanho={24} rotulo={`Estrelas do exercício ${n}`} /></div>)}
      {opcoes.length > 0 && !(!atual && tecnica) && (
        <>
          <span className="sub-titulo">{atual ? `${compAtual?.nome}: ${bastaAssim ? 'mais alguma coisa? (opcional)' : 'qual?'}` : 'O que foi?'}</span>
          <div className="chips">
            {opcoes.map((c) => <button type="button" key={c.id} className="chip" onClick={() => escolher(c)}>{c.nome}</button>)}
          </div>
        </>
      )}
      {compAtual?.com_texto && (
        <input value={nota(compAtual.id)} onChange={(e) => mudarNota(compAtual.id, e.target.value)} placeholder="Escreva uma linha" aria-label={`Nota de ${compAtual.nome}`} />
      )}
      {atual && extra?.(atual)}
      {ex.caminho.length > 0 && (
        <button type="button" className="botao botao-agility pequeno exercicio-pronto" onClick={() => aoMudar({ ...ex, aberto: false })}>Pronto</button>
      )}
    </div>
  )
}
