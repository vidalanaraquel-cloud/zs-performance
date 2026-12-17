import { somarDias } from '../lib/datas'

/** Atalhos "Hoje" e "Amanhã" ao planear (regra da Ana, 17/12: planear pode ser para hoje, à noite, ou dias seguintes). */
export function DiasRapidos({ atual, hoje, aoEscolher, fitness = false }: { atual: string; hoje: string; aoEscolher: (d: string) => void; fitness?: boolean }) {
  const dias = [{ n: 'Hoje', d: hoje }, { n: 'Amanhã', d: somarDias(hoje, 1) }]
  return (
    <div className={`chips dias-rapidos ${fitness ? 'filtro-fitness' : ''}`}>
      {dias.map((x) => (
        <button key={x.n} type="button" aria-pressed={atual === x.d} className={`chip ${atual === x.d ? 'ativo' : ''}`} onClick={() => aoEscolher(x.d)}>{x.n}</button>
      ))}
    </div>
  )
}
