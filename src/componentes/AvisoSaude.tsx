import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { esquecerPacote, pacote } from '../lib/pacote'
import type { Cao } from '../lib/tipos'
import { hojeISO } from '../lib/datas'
import { DIAS_ADIAR, adiados, adiar, chaveSaude, itensSaude, textoPrazo, tituloSaude, type RegistoSaude } from '../lib/saude'
import { feitoHoje } from './Saude'

/**
 * Aviso "🩺 Saúde" na A Team: sessões de fisio marcadas (3 dias antes), vacinas e exames a vencer (10 dias antes) e desparasitações / fisioterapia
 * (3 dias antes) ou em atraso. "✓ Feito hoje" regista com um toque; ✕ esconde o aviso uns dias.
 */
export function AvisoSaude({ caes }: { caes: Cao[] }) {
  const hoje = hojeISO()
  const [registos, setRegistos] = useState<RegistoSaude[] | null>(null)
  const [versao, setVersao] = useState(0)
  const [aGuardar, setAGuardar] = useState(false)
  const chave = caes.map((c) => c.id).join(',')

  useEffect(() => {
    pacote().then((db) => db.from('saude_registos').select('*').in('cao_id', caes.map((c) => c.id)).order('data', { ascending: false }))
      .then(({ data }) => setRegistos((data as RegistoSaude[]) ?? []))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, versao])

  if (!registos) return null
  const escondidos = adiados(hoje)
  const linhas = itensSaude(registos, hoje).filter((i) => (i.estado === 'atraso' || i.estado === 'breve') && !escondidos[chaveSaude(i.ultimo)])
  if (linhas.length === 0) return null

  return (
    <section className="aviso-saude" role="alert">
      <h2>🩺 Saúde</h2>
      <div className="aviso-saude-linhas">
        {linhas.map((i) => {
          const cao = caes.find((c) => c.id === i.ultimo.cao_id)
          return (
            <div key={i.ultimo.id} className="aviso-saude-item" style={{ borderLeftColor: cao?.cor_calendario }}>
              <Link to={`/agility/${i.ultimo.cao_id}`} className="aviso-saude-texto">
                <strong><span style={{ color: cao?.cor_calendario }}>{cao?.nome}</span> · {tituloSaude(i.ultimo)}</strong>
                <span className={i.estado === 'atraso' ? 'saude-vermelho' : ''}>{textoPrazo(i)}</span>
              </Link>
              {(!i.marcado || (i.dias ?? 0) <= 0) && <button type="button" className="botao botao-agility" disabled={aGuardar} onClick={async () => { setAGuardar(true); if (await feitoHoje(i.ultimo, i.marcado)) { esquecerPacote(); setVersao((v) => v + 1) } setAGuardar(false) }}>✓ Feito hoje</button>}
              <button type="button" className="aviso-inscricao-x" aria-label={`Lembrar daqui a ${DIAS_ADIAR} dias`} title={`Lembrar daqui a ${DIAS_ADIAR} dias`}
                onClick={() => { adiar(i.ultimo, hoje); setVersao((v) => v + 1) }}>✕</button>
            </div>
          )
        })}
      </div>
    </section>
  )
}
