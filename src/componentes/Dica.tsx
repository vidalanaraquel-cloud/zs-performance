import { useState, type ReactNode } from 'react'

/**
 * Explicação escondida atrás de um "ⓘ" (pedido da Ana, 18/12: menos texto nos cartões e avisos;
 * a frase comprida só aparece se tocar).
 */
export function Dica({ children, rotulo = 'Como funciona' }: { children: ReactNode; rotulo?: string }) {
  const [aberta, setAberta] = useState(false)
  return (
    <span className="dica">
      <button type="button" className="dica-botao" aria-expanded={aberta} aria-label={rotulo} title={rotulo} onClick={() => setAberta(!aberta)}>ⓘ</button>
      {aberta && <span className="dica-texto">{children}</span>}
    </span>
  )
}
