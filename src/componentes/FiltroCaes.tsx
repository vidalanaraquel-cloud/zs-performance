import { useSearchParams } from 'react-router-dom'
import type { Cao } from '../lib/tipos'

/** Escolha Ambos / um cão, guardada no endereço (?cao=…). */
export function useFiltroCao(): [string, (id: string) => void] {
  const [params, setParams] = useSearchParams()
  const atual = params.get('cao') ?? ''
  return [atual, (id: string) => setParams(id ? { cao: id } : {}, { replace: true })]
}

export function FiltroCaes({ caes, atual, aoMudar, cor = 'agility' }: { caes: Cao[]; atual: string; aoMudar: (id: string) => void; cor?: string }) {
  if (caes.length < 2) return null
  return (
    <div className={`chips filtros-caes filtro-${cor}`} role="radiogroup" aria-label="Mostrar">
      <button type="button" role="radio" aria-checked={!atual} className={`chip ${!atual ? 'ativo' : ''}`} onClick={() => aoMudar('')}>{caes.length === 2 ? 'Ambos' : 'Todos'}</button>
      {caes.map((c) => (
        <button type="button" role="radio" aria-checked={atual === c.id} key={c.id} className={`chip ${atual === c.id ? 'ativo' : ''}`} onClick={() => aoMudar(c.id)}>{c.nome}</button>
      ))}
    </div>
  )
}
