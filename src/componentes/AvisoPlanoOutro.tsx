import type { OutroCao } from '../lib/planoOutros'

/** Ao confirmar um plano para vários cães: avisa quando o plano do outro cão era diferente (fica igual ao que se está a gravar). */
export function AvisoPlanoOutro<T>({ outros, escolhidos }: { outros: OutroCao<T>[]; escolhidos: string[] }) {
  if (escolhidos.length < 2) return null
  return outros.filter((o) => o.plano && !o.igual && escolhidos.includes(o.cao.id))
    .map((o) => <p key={o.cao.id} className="detalhe">O plano do {o.cao.nome} era outro: fica igual a este.</p>)
}

/** Ao alterar um treino guardado: avisa quando o cão escolhido não tinha este treino. */
export function AvisoTreinoGuardado<T>({ outros, escolhidos, dono }: { outros: OutroCao<T>[]; escolhidos: string[]; dono: string }) {
  return outros.filter((o) => !o.plano && escolhidos.includes(o.cao.id))
    .map((o) => <p key={o.cao.id} className="detalhe">{escolhidos.includes(dono) ? `O ${o.cao.nome} não tinha este treino: fica com um igual.` : `Este treino passa a ser do ${o.cao.nome}.`}</p>)
}
