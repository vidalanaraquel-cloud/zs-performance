import { useState } from 'react'
import { alturaSaltoJovem, useAtrasoAgility } from '../lib/agilityAtraso'
import { juntarGruposAgility, montarSessaoAgility, prepararPista, EXERCICIOS_SESSAO } from '../lib/agilitySugestao'
import { useFocosAtivos } from '../lib/foco'
import { useGrids } from '../lib/grids'
import type { Cao, Competencia } from '../lib/tipos'
import { ParaPreparar } from './MontarTreino'

/**
 * Ao planear uma sessão de Agility (registo novo, ainda sem exercícios): um treino já montado para esse dia,
 * a partir do que cada cão tem mais esquecido (contando com o que já está planeado nos dias antes),
 * do que foi escolhido depois da prova e das regras de idade. "Usar este treino" põe os exercícios no plano.
 */
export function SugestaoAgility({ caes, competencias, dia, aoUsar, titulo = true, rotuloUsar = 'Usar este treino', curto = false }: {
  caes: Cao[]
  competencias: Competencia[]
  dia: string
  aoUsar: (pontas: string[]) => void
  titulo?: boolean
  rotuloUsar?: string
  /** No Planear (18/12): só os nomes, "Ver porquê" abre o resto, e botões lado a lado */
  curto?: boolean
}) {
  const grids = useGrids()
  const atrasos = useAtrasoAgility(caes, competencias, grids, dia)
  const focos = useFocosAtivos(caes.map((c) => c.id))
  const [excluir, setExcluir] = useState<string[]>([])
  const [verMais, setVerMais] = useState(false)
  if (!atrasos) return titulo ? null : <p className="detalhe">A preparar…</p>
  const varios = caes.length > 1
  const grupos = juntarGruposAgility(caes.map((c) => ({ cao: c.nome, grupos: atrasos.get(c.id) ?? [] })))
  const quantos = EXERCICIOS_SESSAO
  const focosDosCaes = caes.flatMap((c) => { const f = focos.get(c.id); return f ? [{ ...f, cao: varios ? c.nome : undefined }] : [] })
  let lista = montarSessaoAgility(grupos, focosDosCaes, competencias, quantos, excluir, varios)
  // Já não há mais ideias: recomeça do princípio
  if (lista.length < quantos && excluir.length) lista = montarSessaoAgility(grupos, focosDosCaes, competencias, quantos, [], varios)
  if (lista.length === 0) return null
  const alturas = caes.flatMap((c) => { const a = alturaSaltoJovem(c.data_nascimento, dia); return a ? [`${c.nome}: ${a} cm`] : [] })
  const gridsAtraso = grupos.find((g) => g.nome === 'Grids' && g.atrasado)
  return (
    <div className="sugestao-agility">
      {titulo && <span className="quadro-atraso-titulo">💡 {curto ? 'Sugestão' : 'Treino sugerido'} para este dia</span>}
      {curto && !verMais ? (
        <ul className="sugestao-curta">{lista.map((x) => <li key={x.id}>{x.texto}</li>)}</ul>
      ) : <ol className="montar-lista">
        {lista.map((x) => (
          <li key={x.id}>
            <strong>{x.texto}</strong>
            {x.ideia && <span className="montar-desc">{x.ideia}</span>}
            <small className="montar-porque">{x.porque}</small>
          </li>
        ))}
      </ol>}
      {gridsAtraso && <p className="detalhe">Grids também em atraso{gridsAtraso.sugestoes[0] ? ` (${gridsAtraso.sugestoes[0]})` : ''}: registam-se à parte, em Grids.</p>}
      <ParaPreparar itens={prepararPista(lista, competencias, alturas)} titulo="🧰 Para montar na pista" />
      <div className={curto ? 'sugestao-botoes' : 'acoes montar-acoes'}>
        <button type="button" className="botao botao-agility" onClick={() => aoUsar(lista.map((x) => x.id))}>{rotuloUsar}</button>
        <button type="button" className="botao botao-secundario" onClick={() => setExcluir([...excluir, ...lista.map((x) => x.id)])}>🔄 {curto ? 'Outra' : 'Outras sugestões'}</button>
      </div>
      {curto && <button type="button" className="link" onClick={() => setVerMais(!verMais)}>{verMais ? 'Esconder porquê' : 'Ver porquê'}</button>}
    </div>
  )
}

/** Botão pequeno "💡 Sugestão para este dia": a sugestão só aparece quando se pede (pedido da Ana, 21/12). */
export function BotaoSugestao({ aoTocar, fitness = false }: { aoTocar: () => void; fitness?: boolean }) {
  return <button type="button" className={`botao-sugestao ${fitness ? 'fitness' : ''}`} onClick={aoTocar}>💡 Sugestão para este dia</button>
}
