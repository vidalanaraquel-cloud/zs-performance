import { useSearchParams } from 'react-router-dom'
import type { CSSProperties } from 'react'
import type { Cao } from '../lib/tipos'

/**
 * Botão de escolher um cão, igual em toda a app (pedido da Ana, 18/12, "como o Strava"): escolhido =
 * fundo clarinho e contorno na cor do cão, com ✓; não escolhido = branco. Só onde se escolhe o cão.
 */
export function estiloCao(c: Pick<Cao, 'cor_calendario'>, ativo: boolean): CSSProperties {
  const cor = c.cor_calendario || '#0f766e'
  return ativo
    ? { background: `${cor}1f`, borderColor: cor, color: cor, fontWeight: 700 }
    : { background: '#fff', borderColor: '#cbd5e1', color: 'var(--texto)', fontWeight: 600 }
}
export const nomeBolinha = (c: Pick<Cao, 'nome'>, ativo: boolean) => `${ativo ? '✓ ' : ''}${c.nome}`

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
        <button type="button" role="radio" aria-checked={atual === c.id} key={c.id} className={`chip chip-cao ${atual === c.id ? 'ativo' : ''}`} style={estiloCao(c, atual === c.id)} onClick={() => aoMudar(c.id)}>{nomeBolinha(c, atual === c.id)}</button>
      ))}
    </div>
  )
}

/** Registo novo: escolher um ou mais cães (por defeito todos os ativos). */
export function EscolherCaes({ caes, escolhidos, aoMudar, cor = 'agility' }: { caes: Cao[]; escolhidos: string[]; aoMudar: (ids: string[]) => void; cor?: string }) {
  const ativos = caes.filter((c) => c.ativo)
  const alternar = (id: string) => {
    const novo = escolhidos.includes(id) ? escolhidos.filter((x) => x !== id) : [...escolhidos, id]
    aoMudar(novo)
  }
  return (
    <fieldset className={`escolher-caes filtro-${cor}`}>
      <legend>{ativos.length > 1 ? 'Cães * (o mesmo registo para cada um)' : 'Cão *'}</legend>
      <div className="chips">
        {ativos.map((c) => (
          <button type="button" key={c.id} role="checkbox" aria-checked={escolhidos.includes(c.id)} className={`chip chip-cao ${escolhidos.includes(c.id) ? 'ativo' : ''}`} style={estiloCao(c, escolhidos.includes(c.id))} onClick={() => alternar(c.id)}>
            {nomeBolinha(c, escolhidos.includes(c.id))}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

/** Escolher um só cão com botões (um toque), em vez de uma lista. */
export function EscolherUmCao({ caes, atual, aoMudar, cor = 'agility', titulo = 'Cão *' }: { caes: Cao[]; atual: string; aoMudar: (id: string) => void; cor?: string; titulo?: string }) {
  return (
    <fieldset className={`escolher-caes filtro-${cor}`}>
      <legend>{titulo}</legend>
      <div className="chips" role="radiogroup" aria-label="Cão">
        {caes.map((c) => (
          <button type="button" key={c.id} role="radio" aria-checked={atual === c.id} className={`chip chip-cao ${atual === c.id ? 'ativo' : ''}`} style={estiloCao(c, atual === c.id)} onClick={() => aoMudar(c.id)}>{nomeBolinha(c, atual === c.id)}</button>
        ))}
      </div>
    </fieldset>
  )
}

/**
 * Ordem inicial: o cão de onde se veio primeiro, depois os outros ativos.
 * `so` (?so=1): a pergunta era só sobre esse cão, ou a Ana está a ver só esse cão; fica só ele (2/1/2027).
 */
export function caesIniciais(caes: Cao[], primeiro: string | null, so = false): string[] {
  const ativos = caes.filter((c) => c.ativo).map((c) => c.id)
  if (so && primeiro && ativos.includes(primeiro)) return [primeiro]
  return primeiro && ativos.includes(primeiro) ? [primeiro, ...ativos.filter((x) => x !== primeiro)] : ativos
}
