import { useState } from 'react'
import { MOTIVOS, type MotivoTipo } from '../lib/motivos'

/**
 * Motivos de um toque. Dois usos:
 *  - rápido (aoEscolher): tocar num motivo guarda logo; "Outro" abre uma linha para escrever;
 *  - num formulário (valor + aoMudar, texto + aoMudarTexto): só marca o motivo; grava-se no Guardar do formulário.
 * "Outro" tem o mesmo aspeto nos dois (pedido da Ana, 22/12): abre a linha "Qual foi o motivo?" por baixo.
 */
export function EscolherMotivo({ valor, aoMudar, texto: textoForm, aoMudarTexto, aoEscolher, aGuardar, pergunta = 'Porquê?' }: {
  valor?: string | null
  aoMudar?: (m: MotivoTipo | null) => void
  texto?: string | null
  aoMudarTexto?: (texto: string) => void
  aoEscolher?: (m: MotivoTipo, texto: string) => void
  aGuardar?: boolean
  pergunta?: string
}) {
  const [outro, setOutro] = useState(false)
  const [texto, setTexto] = useState('')
  return (
    <div className="motivos">
      {pergunta && <span className="motivos-pergunta">{pergunta}</span>}
      <div className="motivos-botoes">
        {MOTIVOS.map((m) => {
          const ativo = valor === m.id || (aoEscolher && outro && m.id === 'outro')
          return (
            <button key={m.id} type="button" disabled={aGuardar} aria-pressed={Boolean(ativo)} className={`motivo ${ativo ? 'ativo' : ''}`}
              onClick={() => {
                if (aoMudar) { setOutro(m.id === 'outro'); return aoMudar(valor === m.id ? null : m.id) }
                if (m.id === 'outro') return setOutro(!outro)
                aoEscolher?.(m.id, '')
              }}>
              <span aria-hidden="true">{m.icone}</span> {m.nome}
            </button>
          )
        })}
      </div>
      {aoEscolher && outro && (
        <div className="motivo-outro">
          <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Qual foi o motivo?" aria-label="Outro motivo" autoFocus />
          <button type="button" className="botao botao-agility" disabled={aGuardar} onClick={() => aoEscolher('outro', texto)}>Guardar</button>
        </div>
      )}
      {/* Texto já escrito fica sempre à vista, mesmo com outro motivo; o teclado só abre ao tocar em "Outro" */}
      {aoMudarTexto && (valor === 'outro' || textoForm) && (
        <div className="motivo-outro">
          <input value={textoForm ?? ''} onChange={(e) => aoMudarTexto(e.target.value)} placeholder="Qual foi o motivo?" aria-label="Outro motivo" autoFocus={outro} />
        </div>
      )}
    </div>
  )
}
