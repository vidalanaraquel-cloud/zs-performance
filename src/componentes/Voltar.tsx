import { useMemo, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ecraAnterior } from '../lib/anterior'
import { esquecerPorGuardar } from '../lib/saida'
import { IcVoltar } from './Icones'

/** "‹ Voltar" no cimo de cada ecrã: vai para o ecrã de onde se veio e diz qual é. `para` só serve se a app abriu aqui. */
export function Voltar({ para, children }: { para: string; children: ReactNode }) {
  const navegar = useNavigate()
  const { key } = useLocation()
  // eslint-disable-next-line react-hooks/exhaustive-deps -- a chave muda quando se muda de ecrã
  const antes = useMemo(() => ecraAnterior(), [key])
  const nome = !antes || antes.caminho === para.split('?')[0] ? children : antes.nome ?? 'Voltar'
  return (
    <Link to={antes?.url ?? para} className="voltar" onClick={(e) => { if (antes) { e.preventDefault(); navegar(-antes.passos) } }}>
      <IcVoltar tamanho={18} /> {nome}
    </Link>
  )
}

export function VoltarSemGuardar({ para }: { para: string }) {
  const navegar = useNavigate()
  return (
    <Link to={para} className="botao botao-secundario" onClick={(e) => {
      esquecerPorGuardar()
      const antes = ecraAnterior()
      if (antes) { e.preventDefault(); navegar(-antes.passos) }
    }}>Voltar sem guardar</Link>
  )
}
