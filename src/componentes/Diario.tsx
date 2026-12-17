import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { dataCurta, hojeISO } from '../lib/datas'
import type { Cao } from '../lib/tipos'

/**
 * Peças comuns aos diários (Agility e Fitness), para o Calendário poder
 * juntar os dois mais tarde com o mesmo aspeto.
 */

/** Uma linha do diário: um registo, de um ou mais cães (quando fizeram o mesmo). */
export type LinhaAgrupada<T> = { item: T; itens: T[]; caes: string[] }

/**
 * Agrupa por dia (pela ordem em que vêm) e junta numa só linha os registos
 * iguais de cães diferentes no mesmo dia. `chave` devolve null quando o
 * registo nunca se junta a outro.
 */
export function agruparPorDia<T extends { data: string; cao_id: string }>(lista: T[], chave: (t: T) => string | null): [string, LinhaAgrupada<T>[]][] {
  const mapa = new Map<string, LinhaAgrupada<T>[]>()
  for (const t of lista) {
    const linhas = mapa.get(t.data) ?? []
    const k = chave(t)
    const igual = k == null ? undefined : linhas.find((l) => chave(l.item) === k && !l.caes.includes(t.cao_id))
    if (igual) { igual.caes.push(t.cao_id); igual.itens.push(t) }
    else linhas.push({ item: t, itens: [t], caes: [t.cao_id] })
    mapa.set(t.data, linhas)
  }
  return [...mapa.entries()]
}

export function contagem(n: number, um: string, varios: string) { return `${n} ${n === 1 ? um : varios}` }

/** O bloco de um dia: "Hoje" ou a data, com as linhas por baixo. */
export function DiaDiario({ data, children }: { data: string; children: ReactNode }) {
  return (
    <section className="diario-dia">
      <h3>{data === hojeISO() ? 'Hoje' : dataCurta(data)}</h3>
      <div className="cartao diario-linhas">{children}</div>
    </section>
  )
}

/** Nomes dos cães com a cor de cada um: "Zybú e Otto". */
export function NomesCaes({ ids, caes }: { ids: string[]; caes: Cao[] }) {
  const nomes = caes.filter((c) => ids.includes(c.id))
  return (
    <span className="linha-caes">
      {nomes.map((c, i) => <span key={c.id}>{i > 0 && <span className="detalhe"> e </span>}<strong style={{ color: c.cor_calendario }}>{c.nome}</strong></span>)}
    </span>
  )
}

export function LinhaDiario({ para, caoIds, caes, etiqueta, classeEtiqueta, classe = '', cancelado = false, planeado = false, texto, fim, aoTocar, extra, soLer = false }: {
  para: string; caoIds: string[]; caes: Cao[]; etiqueta: string; classeEtiqueta: string; classe?: string; cancelado?: boolean; planeado?: boolean; texto: ReactNode; fim?: ReactNode
  /** Só consultar: tocar abre/fecha o que está em `extra`, sem ir para o registo (para mudar vai-se à página do Fitness). */
  aoTocar?: () => void; extra?: ReactNode
  /** Só ler (Calendário, pedido da Ana 17/12): sem tocar e sem abrir o registo; para mudar vai-se ao Agility/Fitness. */
  soLer?: boolean
}) {
  // Planeado vê-se pela caixa tracejada; não é preciso escrever "planeado".
  if (planeado && !cancelado) fim = undefined
  const classes = `linha-diario ${classe} ${cancelado ? 'cancelada' : ''} ${planeado ? 'planeada' : ''}`
  const dentro = (
    <>
      <NomesCaes ids={caoIds} caes={caes} />
      <span className={`etiqueta ${classeEtiqueta}`}>{cancelado ? 'Cancelado' : etiqueta}</span>
      <span className="linha-texto">{texto}</span>
      {!cancelado && fim}
      {extra && <span className="linha-extra">{extra}</span>}
    </>
  )
  if (aoTocar) return <button type="button" className={`${classes} linha-consulta`} onClick={aoTocar}>{dentro}</button>
  if (soLer) return <div className={classes}>{dentro}</div>
  return <Link to={para} className={classes}>{dentro}</Link>
}
