import { somarDias } from '../lib/datas'
import type { Cao } from '../lib/tipos'

const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
/** "Hoje, sex 18/12", "Amanhã, sáb 19/12", "Ontem, …" ou só "qua 16/12". */
export function textoDia(data: string, hoje: string): string {
  const [a, m, d] = data.slice(0, 10).split('-').map(Number)
  const curta = `${DIAS[new Date(Date.UTC(a, m - 1, d)).getUTCDay()]} ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`
  if (data === hoje) return `Hoje, ${curta}`
  if (data === somarDias(hoje, 1)) return `Amanhã, ${curta}`
  if (data === somarDias(hoje, -1)) return `Ontem, ${curta}`
  return curta
}

/**
 * Topo curto dos registos (pedido da Ana, 18/12: "pouco intuitivo"): em vez dos botões dos cães e da
 * caixa da data, uma linha "Zybú e Z'Otto · Hoje, Sexta 18/12 ✏️ mudar". Tocar em "mudar" abre tudo.
 */
export function ResumoRegisto({ caes, data, hoje, extra, aoMudar }: {
  caes: Cao[]
  data: string
  hoje: string
  extra?: string | null
  aoMudar?: () => void
}) {
  return (
    <div className="resumo-registo">
      <span>
        {caes.map((c, i) => (
          <span key={c.id}>{i > 0 && (i === caes.length - 1 ? ' e ' : ', ')}<strong style={{ color: c.cor_calendario }}>{c.nome}</strong></span>
        ))}
        {caes.length > 0 && ' · '}{textoDia(data, hoje)}{extra ? ` · ${extra}` : ''}
      </span>
      {aoMudar && <button type="button" className="link resumo-mudar" onClick={aoMudar}>✏️ mudar</button>}
    </div>
  )
}
