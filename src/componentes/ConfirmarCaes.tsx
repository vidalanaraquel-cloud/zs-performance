import { useState } from 'react'
import type { Cao } from '../lib/tipos'
import { useVoltarFecha } from '../lib/saida'

/** O que a Ana escolheu na pergunta "Igual para os dois?". */
export type RespostaCaes = { caes: string[]; ajustar?: string }

export const juntarNomes = (nomes: string[]) => (nomes.length <= 1 ? nomes.join('') : `${nomes.slice(0, -1).join(', ')} e o ${nomes[nomes.length - 1]}`)

/**
 * Antes de gravar um registo novo para vários cães: pergunta se é mesmo igual para todos.
 * ✓ grava para todos · ✗ deixa gravar só para um, ou para todos e depois ajustar um deles.
 */
export function ConfirmarCaes({ caes, cor = 'agility', aoResponder, aoFechar }: {
  caes: Cao[]; cor?: string; aoResponder: (r: RespostaCaes) => void; aoFechar: () => void
}) {
  const [nao, setNao] = useState(false)
  useVoltarFecha(aoFechar)
  const nomes = caes.map((c) => c.nome)
  return (
    <div className="confirmar-fundo" onClick={aoFechar}>
      <div className={`confirmar-caixa filtro-${cor}`} role="dialog" aria-modal="true" aria-labelledby="confirmar-titulo" onClick={(e) => e.stopPropagation()}>
        {!nao ? (
          <>
            <h2 id="confirmar-titulo">Igual para o {juntarNomes(nomes)}?</h2>
            <p className="detalhe">Vai ficar o mesmo registo para {caes.length === 2 ? 'os dois' : 'todos'}.</p>
            <div className="confirmar-botoes">
              <button type="button" className={`botao botao-${cor} confirmar-grande`} onClick={() => aoResponder({ caes: caes.map((c) => c.id) })}>✓ Sim, igual</button>
              <button type="button" className="botao botao-secundario confirmar-grande" onClick={() => setNao(true)}>✗ Não</button>
            </div>
          </>
        ) : (
          <>
            <h2 id="confirmar-titulo">Então, para quem é?</h2>
            <p className="confirmar-sub">Só para um cão</p>
            <div className="confirmar-botoes">
              {caes.map((c) => (
                <button key={c.id} type="button" className={`botao botao-${cor} confirmar-grande`} onClick={() => aoResponder({ caes: [c.id] })}>Só o {c.nome}</button>
              ))}
            </div>
            <p className="confirmar-sub">Para {caes.length === 2 ? 'os dois' : 'todos'}, mas há coisas diferentes</p>
            <div className="confirmar-botoes">
              {caes.map((c) => (
                <button key={c.id} type="button" className="botao botao-secundario confirmar-grande" onClick={() => aoResponder({ caes: caes.map((x) => x.id), ajustar: c.id })}>Mudar o do {c.nome}</button>
              ))}
            </div>
            <p className="detalhe">"Mudar o do…" grava e abre logo o registo desse cão para mudar o que é diferente.</p>
          </>
        )}
        <button type="button" className="link confirmar-voltar" onClick={aoFechar}>Voltar ao registo</button>
      </div>
    </div>
  )
}

/** Mensagem no topo do registo aberto para ajustar um cão. */
export function AvisoAjustar({ nome }: { nome?: string }) {
  return <p className="aviso aviso-ajustar">Agora muda o que é diferente para o <strong>{nome ?? 'cão'}</strong> e carrega em Guardar.</p>
}
