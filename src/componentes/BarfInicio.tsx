import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { pacote } from '../lib/pacote'
import { hojeISO } from '../lib/datas'
import { CONFIG_VAZIA, adiarBarf, barfAdiado, congelador, quilos, textoEncomendar, type CompraBarf, type ConfigBarf } from '../lib/barf'
import { textoDia } from './ResumoRegisto'

type Estado = ReturnType<typeof congelador>
function useCongelador() {
  const [e, setE] = useState<Estado | undefined>(undefined)
  useEffect(() => {
    pacote().then(async (db) => {
      const [c, l] = await Promise.all([db.from('barf_config').select('*'), db.from('barf_compras').select('*')])
      if (!c.data || !l.data) return
      setE(congelador((c.data[0] as unknown as ConfigBarf) ?? CONFIG_VAZIA, l.data as unknown as CompraBarf[], hojeISO()))
    })
  }, [])
  return e
}

/** Aviso na A Team só quando está a acabar. Nunca mostra euros. */
export function AvisoBarf() {
  const hoje = hojeISO()
  const e = useCongelador()
  const [escondido, setEscondido] = useState(() => barfAdiado(hoje))
  if (!e?.avisar || escondido) return null
  return (
    <section className="aviso-inscricao aviso-barf" role="alert">
      <h2>BARF: {textoEncomendar(e.comprarAte ?? hoje, hoje).toLowerCase()}</h2>
      <div className="aviso-inscricao-item" style={{ borderLeftColor: '#eab308' }}>
        <Link to="/barf" className="aviso-inscricao-texto">
          <strong>{e.dias === 0 ? 'Deve estar a acabar hoje' : `Dá para mais ${e.dias} ${e.dias === 1 ? 'dia' : 'dias'}`}</strong>
          <span className="detalhe">{e.ate && e.dias ? `Até ${textoDia(e.ate, hoje).toLowerCase()} · ` : ''}{quilos(e.kg)} no congelador</span>
        </Link>
        <Link to="/barf/compra/nova" className="botao botao-agility">Já encomendei</Link>
        <button type="button" className="aviso-inscricao-x" aria-label="Lembrar amanhã" title="Lembrar amanhã" onClick={() => { adiarBarf(hoje); setEscondido(true) }}>✕</button>
      </div>
    </section>
  )
}

/** Uma linha discreta na A Team para abrir a página da BARF. */
export function LinhaBarf() {
  const hoje = hojeISO()
  const e = useCongelador()
  if (e === undefined) return null
  return (
    <Link to="/barf" className="cartao linha-barf">
      <strong>BARF</strong>
      <span className="detalhe">{e ? `${quilos(e.kg)}${e.ate && e.dias ? ` · até ${textoDia(e.ate, hoje).toLowerCase()}` : ''}` : 'Dizer quanto há no congelador'}</span>
      <span className="linha-barf-seta" aria-hidden>›</span>
    </Link>
  )
}
