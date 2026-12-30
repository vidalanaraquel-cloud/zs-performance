import { useState } from 'react'
import { somarDias } from '../lib/datas'
import { KG_EMBALAGEM, embalagens } from '../lib/barf'
import { textoDia } from './ResumoRegisto'
import { IcAgility } from './Icones'

const GAVETAS = 3
const POR_GAVETA = 5
const KG_GAVETA = POR_GAVETA * KG_EMBALAGEM

/**
 * Arca congeladora com 3 gavetas de 5 embalagens de 2 kg (ideia da Ana, 30/12). Gasta-se de cima para baixo
 * e a embalagem aberta vai esvaziando. A cor vem dos dias de comida: vermelho na última semana, amarelo até
 * duas semanas, verde daí para cima. Tocar numa gaveta diz quantas embalagens tem e até quando chega.
 */
export function ArcaBarf({ kg, gramas, hoje }: { kg: number; gramas: number; hoje: string }) {
  const [aberta, setAberta] = useState<number | null>(null)
  const diasPara = (k: number) => Math.floor((k * 1000) / gramas + 1e-9)
  const dias = diasPara(kg)
  const cor = dias <= 7 ? 'vermelha' : dias <= 14 ? 'amarela' : 'verde'
  // i = 0 é a de cima, a primeira a acabar
  const gavetas = Array.from({ length: GAVETAS }, (_, i) => {
    const porBaixo = (GAVETAS - 1 - i) * KG_GAVETA
    const tem = Math.max(0, Math.min(KG_GAVETA, kg - porBaixo))
    return { tem, n: embalagens(tem), ate: somarDias(hoje, Math.max(0, diasPara(kg - porBaixo))) }
  })
  const nome = (n: number) => (n === 0 ? 'Gaveta vazia' : `${n} ${n === 1 ? 'embalagem' : 'embalagens'}`)
  const g = aberta === null ? null : gavetas[aberta]
  return (
    <div className={`arca arca-${cor}`}>
      <div className="arca-corpo">
        <div className="arca-topo"><IcAgility tamanho={16} /><span className="arca-luz" /></div>
        {gavetas.map((x, i) => (
          <button key={i} type="button" className={`arca-gaveta ${x.n === 0 ? 'vazia' : ''} ${aberta === i ? 'aberta' : ''}`} aria-expanded={aberta === i}
            aria-label={`Gaveta ${i + 1}: ${nome(x.n)}`} onClick={() => setAberta(aberta === i ? null : i)}>
            <span className="arca-embalagens">
              {Array.from({ length: POR_GAVETA }, (_, n) => {
                const cheia = Math.max(0, Math.min(1, x.tem / KG_EMBALAGEM - n))
                return (
                  <span key={n} className={`arca-embalagem ${cheia > 0 ? 'cheia' : ''}`}>
                    {cheia > 0 && <span style={{ height: `${Math.max(12, cheia * 100)}%`, animationDelay: `${((GAVETAS - 1 - i) * POR_GAVETA + n) * 35}ms` }} />}
                  </span>
                )
              })}
            </span>
            <span className="arca-puxador" />
          </button>
        ))}
      </div>
      <p className="arca-legenda" aria-live="polite">{g ? <>{nome(g.n)}{g.n > 0 && <><br />até {textoDia(g.ate, hoje).toLowerCase()}</>}</> : <>Cada embalagem<br />tem {KG_EMBALAGEM} kg</>}</p>
    </div>
  )
}
