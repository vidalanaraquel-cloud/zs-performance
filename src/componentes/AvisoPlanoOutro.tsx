import type { OutroCao } from '../lib/planoOutros'

/** Ao confirmar um plano para vários cães: avisa quando o plano do outro cão era diferente (fica igual ao que se está a gravar). */
export function AvisoPlanoOutro<T>({ outros, escolhidos }: { outros: OutroCao<T>[]; escolhidos: string[] }) {
  if (escolhidos.length < 2) return null
  return outros.filter((o) => o.plano && !o.igual && escolhidos.includes(o.cao.id))
    .map((o) => <p key={o.cao.id} className="detalhe">O plano do {o.cao.nome} era outro: fica igual a este.</p>)
}
