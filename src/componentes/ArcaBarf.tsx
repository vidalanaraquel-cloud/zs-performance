import { useState } from 'react'
import { somarDias } from '../lib/datas'
import { textoDia } from './ResumoRegisto'
import { IcAgility } from './Icones'

const GAVETAS = 3
const DIAS = 7

/**
 * Arca congeladora com 3 gavetas (ideia da Ana, 30/12). Cada gaveta é uma semana de comida e vai baixando todos
 * os dias, a começar pela de cima: verde com 3 gavetas, amarelo com 2, vermelho na última semana.
 * De propósito não mostra embalagens: a Ana mistura grandes e pequenas (proteínas diferentes) e não quer apontar
 * o que gasta, por isso a app só sabe os quilos.
 */
export function ArcaBarf({ kg, gramas, hoje }: { kg: number; gramas: number; hoje: string }) {
  const [aberta, setAberta] = useState<number | null>(null)
  const dias = Math.floor((kg * 1000) / gramas + 1e-9)
  const cor = dias <= DIAS ? 'vermelha' : dias <= 2 * DIAS ? 'amarela' : 'verde'
  // i = 0 é a de cima, a primeira a acabar
  const gavetas = Array.from({ length: GAVETAS }, (_, i) => {
    const porBaixo = (GAVETAS - 1 - i) * DIAS
    return { cheia: Math.max(0, Math.min(1, ((kg * 1000) / gramas - porBaixo) / DIAS)), ate: somarDias(hoje, Math.max(0, dias - porBaixo)) }
  })
  const g = aberta === null ? null : gavetas[aberta]
  return (
    <div className={`arca arca-${cor}`}>
      <div className="arca-corpo">
        <div className="arca-topo"><IcAgility tamanho={16} /><span className="arca-luz" /></div>
        {gavetas.map((x, i) => (
          <button key={i} type="button" className={`arca-gaveta ${aberta === i ? 'aberta' : ''}`} aria-expanded={aberta === i}
            aria-label={`Gaveta ${i + 1}: ${x.cheia === 0 ? 'vazia' : `até ${textoDia(x.ate, hoje).toLowerCase()}`}`} onClick={() => setAberta(aberta === i ? null : i)}>
            {x.cheia > 0 && <span className="arca-nivel" style={{ height: `${Math.max(8, x.cheia * 100)}%`, animationDelay: `${(GAVETAS - 1 - i) * 200}ms` }} />}
            <span className="arca-puxador" />
          </button>
        ))}
      </div>
      <p className="arca-legenda" aria-live="polite">{!g ? 'Toque numa gaveta' : g.cheia === 0 ? 'Gaveta vazia' : `Até ${textoDia(g.ate, hoje).toLowerCase()}`}</p>
    </div>
  )
}
