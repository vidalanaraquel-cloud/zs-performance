import { useState } from 'react'
import { somarDias } from '../lib/datas'
import { textoDia } from './ResumoRegisto'
import { IcAgility } from './Icones'

const GAVETAS = 3
const DIAS = 7

/**
 * Arca congeladora com 3 gavetas (ideia da Ana, 30/12). Cada gaveta é uma semana de comida e cada saco é um dia:
 * todos os dias desaparece um saco, a começar pela gaveta de cima.
 * Verde com 3 gavetas, amarelo com 2, vermelho na última semana. Tocar numa gaveta diz até quando ela chega.
 */
export function ArcaBarf({ dias, hoje }: { dias: number; hoje: string }) {
  const [aberta, setAberta] = useState<number | null>(null)
  const cor = dias <= DIAS ? 'vermelha' : dias <= 2 * DIAS ? 'amarela' : 'verde'
  // i = 0 é a de cima (a primeira a acabar); "porBaixo" são os dias guardados nas gavetas de baixo
  const gavetas = Array.from({ length: GAVETAS }, (_, i) => {
    const porBaixo = (GAVETAS - 1 - i) * DIAS
    const sacos = Math.max(0, Math.min(DIAS, dias - porBaixo))
    return { sacos, ate: somarDias(hoje, dias - porBaixo) }
  })
  const g = aberta === null ? null : gavetas[aberta]
  return (
    <div className={`arca arca-${cor}`}>
      <div className="arca-corpo">
        <div className="arca-topo"><IcAgility tamanho={16} /><span className="arca-luz" /></div>
        {gavetas.map((x, i) => (
          <button key={i} type="button" className={`arca-gaveta ${aberta === i ? 'aberta' : ''}`} aria-expanded={aberta === i}
            aria-label={`Gaveta ${i + 1}: ${x.sacos === 0 ? 'vazia' : `${x.sacos} ${x.sacos === 1 ? 'dia' : 'dias'} de comida`}`}
            onClick={() => setAberta(aberta === i ? null : i)}>
            <span className="arca-sacos">
              {Array.from({ length: DIAS }, (_, n) => <span key={n} className={`arca-saco ${n < x.sacos ? 'cheio' : ''}`} style={{ animationDelay: `${((GAVETAS - 1 - i) * DIAS + n) * 25}ms` }} />)}
            </span>
            <span className="arca-puxador" />
          </button>
        ))}
      </div>
      <p className="arca-legenda" aria-live="polite">{!g ? '1 saco = 1 dia' : g.sacos === 0 ? 'Gaveta vazia' : `Até ${textoDia(g.ate, hoje).toLowerCase()}`}</p>
    </div>
  )
}
