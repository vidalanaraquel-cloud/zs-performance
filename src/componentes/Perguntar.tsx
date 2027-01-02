import type { ReactNode } from 'react'
import { useVoltarFecha } from '../lib/saida'

/** Uma pergunta antes de fazer alguma coisa, com o aspeto de "Igual para os dois?". */
export function Perguntar({ titulo, texto, children, aoFechar }: { titulo: string; texto?: ReactNode; children: ReactNode; aoFechar: () => void }) {
  useVoltarFecha(aoFechar)
  return (
    <div className="confirmar-fundo" onClick={aoFechar}>
      <div className="confirmar-caixa" role="dialog" aria-modal="true" aria-labelledby="perguntar-titulo" onClick={(e) => e.stopPropagation()}>
        <h2 id="perguntar-titulo">{titulo}</h2>
        {texto && <p className="detalhe">{texto}</p>}
        <div className="confirmar-botoes">{children}</div>
      </div>
    </div>
  )
}

/** Guardar um treino sem exercícios: avisa, porque contava como feito sem dizer o quê (Ana, 2/1/2027). */
export function SemExercicios({ cor, aoEscolher, aoGuardar }: { cor: string; aoEscolher: () => void; aoGuardar: () => void }) {
  return (
    <Perguntar titulo="Falta escolher os exercícios" texto="Assim o treino fica vazio." aoFechar={aoEscolher}>
      <button type="button" className={`botao botao-${cor} confirmar-grande`} onClick={aoEscolher}>Escolher</button>
      <button type="button" className="botao botao-secundario confirmar-grande" onClick={aoGuardar}>Guardar assim</button>
    </Perguntar>
  )
}
