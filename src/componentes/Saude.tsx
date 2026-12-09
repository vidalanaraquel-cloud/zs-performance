import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import type { Cao } from '../lib/tipos'
import { formatarData, hojeISO } from '../lib/datas'
import { iconeSaude, itensSaude, nomeRepetir, textoPrazo, tituloSaude, type ItemSaude, type RegistoSaude } from '../lib/saude'

/** "✓ Feito hoje": grava mais uma vez a mesma coisa, com a data de hoje. A próxima data é calculada sozinha. */
export async function feitoHoje(r: RegistoSaude): Promise<boolean> {
  const { error } = await supabase.from('saude_registos').insert({ cao_id: r.cao_id, tipo: r.tipo, nome: r.nome, repetir: r.repetir, data: hojeISO() })
  if (error) { window.alert('Não foi possível guardar. Tente outra vez.'); return false }
  return true
}

const ETIQUETA = { emdia: 'Em dia', sem: 'Não repete' }

/** Secção "Saúde" na página de cada cão: a última vez de cada coisa, a próxima e o estado. */
export function SecaoSaude({ cao }: { cao: Cao }) {
  const hoje = hojeISO()
  const [registos, setRegistos] = useState<RegistoSaude[] | null>(null)
  const [versao, setVersao] = useState(0)
  useEffect(() => {
    supabase.from('saude_registos').select('*').eq('cao_id', cao.id).order('data', { ascending: false })
      .then(({ data }) => setRegistos((data as RegistoSaude[]) ?? []))
  }, [cao.id, versao])

  const itens = registos ? itensSaude(registos, hoje) : []
  return (
    <section className="secao">
      <div className="cabecalho-secao">
        <h2>🩺 Saúde</h2>
        <Link to={`/agility/${cao.id}/saude/novo`} className="link">+ Registar</Link>
      </div>
      {registos && itens.length === 0 && (
        <Link to={`/agility/${cao.id}/saude/novo`} className="cartao vazio-saude">
          Ainda sem vacinas, desparasitações ou fisioterapia. <b>Registar a primeira</b>
        </Link>
      )}
      <div className="saude-lista">
        {itens.map((i) => <LinhaSaude key={i.ultimo.id} item={i} aoFazer={() => setVersao((v) => v + 1)} />)}
      </div>
    </section>
  )
}

function LinhaSaude({ item, aoFazer }: { item: ItemSaude; aoFazer: () => void }) {
  const r = item.ultimo
  const [aGuardar, setAGuardar] = useState(false)
  return (
    <div className={`cartao saude-item saude-${item.estado}`}>
      <Link to={`/agility/${r.cao_id}/saude/${r.id}`} className="saude-toque">
        <span className="saude-icone" aria-hidden>{iconeSaude(r.tipo)}</span>
        <span className="saude-texto">
          <strong>{tituloSaude(r)}</strong>
          <span>Última {formatarData(r.data).slice(0, 5)}{r.repetir ? ` · ${nomeRepetir(r.repetir)}` : ''}</span>
          {item.proxima && <span className={item.estado === 'atraso' ? 'saude-vermelho' : ''}>{item.estado === 'emdia' ? <>Próxima <b>{formatarData(item.proxima)}</b></> : textoPrazo(item)}</span>}
          {r.nota && <span>{r.nota}</span>}
        </span>
      </Link>
      {item.estado === 'atraso' || item.estado === 'breve'
        ? <button type="button" className="botao botao-agility saude-feito" disabled={aGuardar} onClick={async () => { setAGuardar(true); if (await feitoHoje(r)) aoFazer(); setAGuardar(false) }}>✓ Feito hoje</button>
        : <span className={`etiqueta saude-etiqueta ${item.estado === 'sem' ? 'cinza' : ''}`}>{ETIQUETA[item.estado]}</span>}
    </div>
  )
}
