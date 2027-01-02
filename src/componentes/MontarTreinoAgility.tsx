import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useVoltarFecha } from '../lib/saida'
import { hojeISO, somarDias } from '../lib/datas'
import type { Cao, Competencia } from '../lib/tipos'
import { SugestaoAgility } from './SugestaoAgility'
import { estiloCao, nomeBolinha } from './FiltroCaes'

/** O que "Usar este treino" passa ao registo de Agility: cães e as escolhas da árvore. */
export type SugestaoAgilityEstado = { caes: string[]; pontas: string[] }

/**
 * "Não sei o que fazer" no Agility (pedido da Ana, 16/12, igual ao do Fitness): escolhe o cão e
 * Hoje/Amanhã e mostra uma sessão já montada com o que montar na pista. Fica planeada; no dia é só
 * tocar em ✓ Foi isto.
 */
export function MontarTreinoAgility({ caes, primeiro, competencias, comTreinoHoje, aoFechar }: {
  caes: Cao[]
  primeiro: string | null
  competencias: Competencia[]
  /** Cães que já têm treino (planeado ou feito) hoje: aí a sugestão abre em Amanhã. */
  comTreinoHoje: string[]
  aoFechar: () => void
}) {
  const navegar = useNavigate()
  useVoltarFecha(aoFechar)
  const hoje = hojeISO()
  const ativos = caes.filter((c) => c.ativo)
  const [escolhidos, setEscolhidos] = useState<string[]>(primeiro ? [primeiro] : ativos.map((c) => c.id))
  const [quando, setQuando] = useState<'hoje' | 'amanha'>(() => (primeiro ? [primeiro] : ativos.map((c) => c.id)).every((id) => comTreinoHoje.includes(id)) ? 'amanha' : 'hoje')
  const jaHoje = quando === 'hoje' && escolhidos.some((id) => comTreinoHoje.includes(id))
  const dia = quando === 'amanha' ? somarDias(hoje, 1) : hoje

  function mudarCao(id: string) {
    const novo = escolhidos.includes(id) ? escolhidos.filter((x) => x !== id) : ativos.map((c) => c.id).filter((x) => x === id || escolhidos.includes(x))
    if (novo.length) setEscolhidos(novo)
  }
  function usar(pontas: string[]) {
    const sugestao: SugestaoAgilityEstado = { caes: escolhidos, pontas }
    navegar(`/agility/treino/novo?cao=${escolhidos[0]}&data=${dia}&estado=planeado&sugestao=1`, { state: { sugestao } })
  }

  return (
    <div className="folha-fundo" onClick={aoFechar}>
      <div className="folha folha-agility" role="dialog" aria-label="Montar um treino de Agility" onClick={(e) => e.stopPropagation()}>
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
              <button type="button" key={q} role="radio" aria-checked={quando === q} className={`cat-treino ${quando === q ? 'ativo' : ''}`} onClick={() => setQuando(q)}>
                {q === 'hoje' ? 'Hoje' : 'Amanhã'}
              </button>
            ))}
          </div>
          {jaHoje && <p className="detalhe">Hoje já há um treino planeado ou feito. Este fica como mais um.</p>}
          <SugestaoAgility key={dia + escolhidos.join()} caes={escolhidos.map((id) => ativos.find((c) => c.id === id)).filter((c) => c !== undefined)}
            competencias={competencias} dia={dia} aoUsar={usar} titulo={false} rotuloUsar={quando === 'hoje' ? 'Fazer este treino' : 'Planear para amanhã'} />
        </div>
      </div>
    </div>
  )
}
