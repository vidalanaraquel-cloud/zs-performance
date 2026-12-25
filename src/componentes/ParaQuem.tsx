import type { OutroCao } from '../lib/planoOutros'
import type { Cao } from '../lib/tipos'

/**
 * Ao confirmar um plano: "Os dois · Só o Zybú · Só o Z'Otto" (pedido da Ana, 25/12:
 * treinam quase sempre igual, assim grava-se uma vez só).
 */
export function ParaQuem<T>({ caes, outros, escolhidos, aoMudar }: {
  caes: Cao[]; outros: OutroCao<T>[]; escolhidos: string[]; aoMudar: (ids: string[]) => void
}) {
  const todos = escolhidos.length === caes.length
  const diferentes = outros.filter((o) => o.plano && !o.igual && escolhidos.includes(o.cao.id))
  return (
    <section className="cartao para-quem">
      <div className="segmentos" role="radiogroup" aria-label="Quem treinou?">
        <button type="button" role="radio" aria-checked={todos} className={todos ? 'ativo' : ''} onClick={() => aoMudar(caes.map((c) => c.id))}>{caes.length === 2 ? 'Os dois' : 'Todos'}</button>
        {caes.map((c) => {
          const so = !todos && escolhidos.includes(c.id)
          return <button type="button" key={c.id} role="radio" aria-checked={so} className={so ? 'ativo' : ''} onClick={() => aoMudar([c.id])}>Só o {c.nome}</button>
        })}
      </div>
      {todos && diferentes.map((o) => <p key={o.cao.id} className="detalhe">O plano do {o.cao.nome} era outro: fica igual a este.</p>)}
    </section>
  )
}
