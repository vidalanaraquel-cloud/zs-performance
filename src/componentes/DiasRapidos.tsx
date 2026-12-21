import { useState } from 'react'
import { somarDias } from '../lib/datas'
import { textoDia } from './ResumoRegisto'

/**
 * Atalhos "Hoje · Amanhã · Outro dia" ao planear (regra da Ana, 17/12: planear pode ser para hoje, à noite,
 * ou dias seguintes; 21/12: Planear abre em Hoje, com Amanhã e Outro dia à vista).
 */
export function DiasRapidos({ atual, hoje, aoEscolher, fitness = false, outro = false }: { atual: string; hoje: string; aoEscolher: (d: string) => void; fitness?: boolean; outro?: boolean }) {
  const dias = [{ n: 'Hoje', d: hoje }, { n: 'Amanhã', d: somarDias(hoje, 1) }]
  const outroDia = !dias.some((x) => x.d === atual)
  const [abrir, setAbrir] = useState(false)
  return (
    <div className={`chips dias-rapidos ${fitness ? 'filtro-fitness' : ''}`}>
      {dias.map((x) => (
        <button key={x.n} type="button" aria-pressed={atual === x.d} className={`chip ${atual === x.d ? 'ativo' : ''}`} onClick={() => { setAbrir(false); aoEscolher(x.d) }}>{x.n}</button>
      ))}
      {outro && (abrir
        ? <input type="date" className="outro-dia" value={atual} min={hoje} autoFocus aria-label="Outro dia"
            onFocus={(e) => { try { e.currentTarget.showPicker?.() } catch { /* nem todos os navegadores deixam */ } }} onChange={(e) => e.target.value && aoEscolher(e.target.value)} />
        : <button type="button" aria-pressed={outroDia} className={`chip ${outroDia ? 'ativo' : ''}`} onClick={() => setAbrir(true)}>{outroDia ? textoDia(atual, hoje) : 'Outro dia'}</button>)}
    </div>
  )
}
