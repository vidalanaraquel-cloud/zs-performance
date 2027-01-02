import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useVoltarFecha } from '../lib/saida'
import { hojeISO, somarDias } from '../lib/datas'
import { diaLeve, juntarAtrasos, montarTreino, paraPreparar, textoDias, useAtrasoFitness, type AtrasoCao, type ExercicioSugerido } from '../lib/fitnessAtraso'
import type { Cao, ExercicioFitness, Superficies } from '../lib/tipos'
import { NomeExercicio } from './Fitness'
import { estiloCao, nomeBolinha } from './FiltroCaes'

/** O que o botão "Usar este treino" passa ao registo: cães e exercícios já com as plataformas. */
export type SugestaoTreino = { caes: string[]; linhas: { exercicio_id: string; superficies: Superficies | null }[] }

/** Primeira frase da descrição da ficha (para saber logo o que é, sem abrir a ficha). */
const fraseCurta = (t: string | null) => {
  const l = (t ?? '').split('\n')[0].trim()
  const i = l.search(/[.!?](\s|$)/)
  return i > 0 ? l.slice(0, i + 1) : l
}

/**
 * "Não sei o que fazer" (pedido da Ana, 16/12): monta um treino de 4 exercícios equilibrado
 * (trás, frente, core e flexibilidade; leve no dia a seguir a força), já com as plataformas escolhidas e a
 * lista do que preparar. Pode ser para hoje ou para amanhã (prepara na véspera, no dia é só treinar).
 */
export function MontarTreino({ caes, primeiro, exercicios, aoFechar }: {
  caes: Cao[]
  primeiro: string | null
  exercicios: ExercicioFitness[]
  aoFechar: () => void
}) {
  const navegar = useNavigate()
  useVoltarFecha(aoFechar)
  const hoje = hojeISO()
  const ativos = caes.filter((c) => c.ativo)
  const [escolhidos, setEscolhidos] = useState<string[]>(primeiro ? [primeiro] : ativos.map((c) => c.id))
  const [quando, setQuando] = useState<'hoje' | 'amanha'>('hoje')
  const [excluir, setExcluir] = useState<string[]>([])
  // Para amanhã: conta o que já está feito ou planeado para hoje (não repete as mesmas partes)
  const atrasos = useAtrasoFitness(escolhidos, exercicios, quando === 'amanha' ? somarDias(hoje, 1) : undefined)
  const atraso = atrasos ? juntarAtrasos(escolhidos.map((id) => atrasos.get(id)).filter((a) => a !== undefined)) : null
  const ativas = exercicios.filter((e) => e.ativo)
  const dia = quando === 'amanha' ? somarDias(hoje, 1) : hoje
  let treino = atraso ? montarTreino(atraso, ativas, dia, excluir) : []
  // Já não há exercícios novos para propor: recomeça do princípio
  if (atraso && treino.length < 3 && excluir.length) treino = montarTreino(atraso, ativas, dia)
  const preparar = paraPreparar(treino.map((x) => ({ e: x.e, superficies: x.superficies })))

  function mudarCao(id: string) {
    const novo = escolhidos.includes(id) ? escolhidos.filter((x) => x !== id) : ativos.map((c) => c.id).filter((x) => x === id || escolhidos.includes(x))
    if (novo.length) { setEscolhidos(novo); setExcluir([]) }
  }

  function usar() {
    const data = quando === 'hoje' ? hoje : somarDias(hoje, 1)
    const estado = quando === 'hoje' ? 'realizado' : 'planeado'
    const sugestao: SugestaoTreino = { caes: escolhidos, linhas: treino.map((x) => ({ exercicio_id: x.e.id, superficies: x.superficies })) }
    navegar(`/fitness/sessao/nova?cao=${escolhidos[0]}&data=${data}&estado=${estado}&sugestao=1`, { state: { sugestao } })
  }

  return (
    <div className="folha-fundo" onClick={aoFechar}>
      <div className="folha" role="dialog" aria-label="Montar um treino" onClick={(e) => e.stopPropagation()}>
        <div className="folha-topo">
          <strong>💡 Treino sugerido</strong>
          <button type="button" className="botao botao-secundario pequeno" onClick={aoFechar}>Fechar</button>
        </div>
        <div className="folha-lista montar-treino">
          {ativos.length > 1 && (
            <div className="chips" role="group" aria-label="Para que cão">
              {ativos.map((c) => (
                <button type="button" key={c.id} aria-pressed={escolhidos.includes(c.id)} className={`chip chip-cao ${escolhidos.includes(c.id) ? 'ativo' : ''}`} style={estiloCao(c, escolhidos.includes(c.id))} onClick={() => mudarCao(c.id)}>{nomeBolinha(c, escolhidos.includes(c.id))}</button>
              ))}
            </div>
          )}
          <div className="segmentos" role="radiogroup" aria-label="Para quando">
            {(['hoje', 'amanha'] as const).map((q) => (
              <button type="button" key={q} role="radio" aria-checked={quando === q} className={`catf-treino ${quando === q ? 'ativo' : ''}`} onClick={() => { setQuando(q); setExcluir([]) }}>
                {q === 'hoje' ? 'Hoje' : 'Amanhã'}
              </button>
            ))}
          </div>

          {!atraso ? <p className="detalhe">A preparar…</p> : treino.length === 0 ? <p className="detalhe">Ainda não há fichas com "O que trabalha" preenchido.</p> : (
            <>
              <NotaLeve leve={diaLeve(atraso, dia)} />
              <ListaSugerida treino={treino} />
              <ParaPreparar itens={preparar} />
              <div className="acoes montar-acoes">
                <button type="button" className="botao botao-fitness" onClick={usar}>{quando === 'hoje' ? 'Fazer este treino' : 'Planear para amanhã'}</button>
                <button type="button" className="botao botao-secundario" onClick={() => setExcluir([...excluir, ...treino.map((x) => x.e.id)])}>🔄 Outras sugestões</button>
              </div>
              <p className="detalhe">No registo ainda pode trocar plataformas, tirar ou acrescentar exercícios.</p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

/** Caixa "Para preparar" no registo (ex.: treino planeado para amanhã). */
export function ParaPreparar({ itens, titulo = '🧰 Para preparar' }: { itens: string[]; titulo?: string }) {
  if (!itens.length) return null
  return (
    <div className="para-preparar">
      <strong>{titulo}</strong>
      <ul>{itens.map((p) => <li key={p}>{p}</li>)}</ul>
    </div>
  )
}

/** Uma linha a dizer porque é que o treino sugerido não tem força. */
function NotaLeve({ leve }: { leve: boolean }) {
  return leve ? <p className="detalhe">Dia leve: descansa da força do último treino.</p> : null
}

/** Os exercícios sugeridos, com a frase curta da ficha e as plataformas escolhidas. */
function ListaSugerida({ treino }: { treino: ExercicioSugerido[] }) {
  return (
    <ol className="montar-lista">
      {treino.map((x) => (
        <li key={x.e.id}>
          <div className="montar-nome">{x.e.codigo && <span className="ficha-fit-codigo">{x.e.codigo}</span>}<NomeExercicio nome={x.e.nome} /></div>
          {fraseCurta(x.e.descricao) && <p className="montar-desc">{fraseCurta(x.e.descricao)}</p>}
          {(x.e.escolhas ?? []).filter((c) => x.superficies?.[c.chave]).map((c) => (
            <p key={c.chave} className="montar-sup">{c.rotulo}: <strong>{x.superficies![c.chave]}</strong></p>
          ))}
          <small className="montar-porque">{x.zona} · {x.dias === null ? 'nunca feito' : `feito ${textoDias(x.dias)}`}</small>
        </li>
      ))}
    </ol>
  )
}

/**
 * Ao planear um dia (registo novo, ainda sem exercícios): treino sugerido para esse dia, que já
 * conta com o que está planeado nos dias antes (pedido da Ana, 16/12: planear a semana e preparar
 * as plataformas na véspera). 18/12: caixa curta (só os nomes; "Ver porquê" abre o resto) e um só
 * botão "Planear isto", que põe os exercícios no plano e guarda.
 */
export function CaixaTreinoSugerido({ atraso, exercicios, dia, aoUsar, rotulo = 'Planear isto' }: {
  atraso: AtrasoCao
  rotulo?: string
  exercicios: ExercicioFitness[]
  dia: string
  aoUsar: (linhas: SugestaoTreino['linhas']) => void
}) {
  const [excluir, setExcluir] = useState<string[]>([])
  const [verMais, setVerMais] = useState(false)
  const ativas = exercicios.filter((e) => e.ativo)
  let treino = montarTreino(atraso, ativas, dia, excluir)
  if (treino.length < 3 && excluir.length) treino = montarTreino(atraso, ativas, dia)
  if (treino.length === 0) return null
  return (
    <div className="sugestoes-fitness caixa-treino-sugerido">
      <span className="quadro-atraso-titulo">💡 Sugestão para este dia</span>
      <NotaLeve leve={diaLeve(atraso, dia)} />
      {verMais ? <ListaSugerida treino={treino} /> : (
        <ul className="sugestao-curta">
          {treino.map((x) => <li key={x.e.id}><NomeExercicio nome={x.e.nome} semAntes /></li>)}
        </ul>
      )}
      <ParaPreparar itens={paraPreparar(treino.map((x) => ({ e: x.e, superficies: x.superficies })))} />
      <div className="sugestao-botoes">
        <button type="button" className="botao botao-fitness" onClick={() => aoUsar(treino.map((x) => ({ exercicio_id: x.e.id, superficies: x.superficies })))}>{rotulo}</button>
        <button type="button" className="botao botao-secundario" onClick={() => setExcluir([...excluir, ...treino.map((x) => x.e.id)])}>🔄 Outra</button>
      </div>
      <button type="button" className="link" onClick={() => setVerMais(!verMais)}>{verMais ? 'Esconder porquê' : 'Ver porquê e plataformas'}</button>
    </div>
  )
}
