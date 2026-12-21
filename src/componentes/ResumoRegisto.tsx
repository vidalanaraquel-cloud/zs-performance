import { somarDias } from '../lib/datas'
import type { Cao } from '../lib/tipos'
import { estiloCao, nomeBolinha } from './FiltroCaes'
import { DiasRapidos } from './DiasRapidos'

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
export function ResumoRegisto({ caes, data, hoje, extra, aoMudar, escolher, planear }: {
  caes: Cao[]
  data: string
  hoje: string
  extra?: string | null
  aoMudar?: () => void
  /** Registo novo: os cães como bolinhas, um toque põe/tira o cão (pedido da Ana, 18/12: "mais fast e clean") */
  escolher?: { todos: Cao[]; escolhidos: string[]; aoMudar: (ids: string[]) => void }
  /** Planear (21/12): o dia escolhe-se aqui mesmo, Hoje · Amanhã · Outro dia */
  planear?: { aoEscolher: (d: string) => void; fitness?: boolean }
}) {
  return (
    <div className="resumo-registo">
      <span className="resumo-texto">
        {escolher ? escolher.todos.map((c) => {
          const sim = escolher.escolhidos.includes(c.id)
          return (
            <button type="button" key={c.id} role="checkbox" aria-checked={sim} className={`bolinha-cao ${sim ? 'ativo' : ''}`}
              style={estiloCao(c, sim)}
              onClick={() => {
                const novo = sim ? escolher.escolhidos.filter((x) => x !== c.id) : escolher.todos.map((x) => x.id).filter((x) => x === c.id || escolher.escolhidos.includes(x))
                if (novo.length) escolher.aoMudar(novo)
              }}>{nomeBolinha(c, sim)}</button>
          )
        }) : caes.map((c, i) => (
          <span key={c.id}>{i > 0 && (i === caes.length - 1 ? ' e ' : ', ')}<strong style={{ color: c.cor_calendario }}>{c.nome}</strong></span>
        ))}
        {!planear && (escolher || caes.length > 0) && <span className="resumo-dia">{escolher ? '' : ' · '}{textoDia(data, hoje)}{extra ? ` · ${extra}` : ''}</span>}
      </span>
      {planear && <DiasRapidos atual={data} hoje={hoje} aoEscolher={planear.aoEscolher} fitness={planear.fitness} outro />}
      {aoMudar && <button type="button" className="link resumo-mudar" onClick={aoMudar}>✏️ mudar</button>}
    </div>
  )
}
