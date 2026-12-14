import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import type { Cao } from '../lib/tipos'
import { formatarData, hojeISO } from '../lib/datas'
import { FISIO, contarFisio, iconeSaude, itensSaude, nomeRepetir, textoPrazo, tituloSaude, type ItemSaude, type RegistoSaude } from '../lib/saude'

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

  // As sessões de fisio sem data marcada ficam só no quadro "Fisio" (contagem + um toque)
  const itens = registos ? itensSaude(registos, hoje).filter((i) => !(i.ultimo.tipo === 'fisioterapia' && i.estado === 'sem')) : []
  return (
    <section className="secao">
      <div className="cabecalho-secao">
        <h2>🩺 Saúde</h2>
        <Link to={`/agility/${cao.id}/saude/novo`} className="link">+ Registar</Link>
      </div>
      {registos && itens.length === 0 && (
        <Link to={`/agility/${cao.id}/saude/novo`} className="cartao vazio-saude">
          Ainda sem vacinas ou desparasitações. <b>Registar a primeira</b>
        </Link>
      )}
      {registos && <QuadroFisio cao={cao} registos={registos} aoMudar={() => setVersao((v) => v + 1)} />}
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

/**
 * Quadro "Fisio": um toque regista uma sessão de hoje (clínica, laser ou massagem em casa)
 * e mostra quantas vezes foi este mês e este ano. "Desfazer" apaga o que acabou de registar.
 */
function QuadroFisio({ cao, registos, aoMudar }: { cao: Cao; registos: RegistoSaude[]; aoMudar: () => void }) {
  const hoje = hojeISO()
  const contas = contarFisio(registos, hoje)
  const [aGuardar, setAGuardar] = useState<string | null>(null)
  const [feito, setFeito] = useState<{ id: string; curto: string } | null>(null)
  const ano = hoje.slice(0, 4)

  async function registar(nome: string, curto: string) {
    setAGuardar(nome)
    const { data, error } = await supabase.from('saude_registos')
      .insert({ cao_id: cao.id, tipo: 'fisioterapia', nome, repetir: contas[nome]?.ultimo?.repetir ?? '', data: hoje })
      .select('id').single()
    setAGuardar(null)
    if (error) return window.alert('Não foi possível guardar. Tente outra vez.')
    setFeito({ id: (data as { id: string }).id, curto })
    aoMudar()
  }
  async function desfazer() {
    if (!feito) return
    await supabase.from('saude_registos').delete().eq('id', feito.id)
    setFeito(null)
    aoMudar()
  }

  return (
    <div className="cartao fisio-quadro">
      <div className="fisio-cabecalho">
        <strong>🩺 Fisio</strong>
        <span>Toque para registar hoje</span>
      </div>
      <div className="fisio-botoes">
        {FISIO.map((f) => {
          const c = contas[f.nome]
          return (
            <button key={f.nome} type="button" className="fisio-botao" disabled={aGuardar != null} onClick={() => registar(f.nome, f.curto)}>
              <span className="fisio-icone" aria-hidden>{f.icone}</span>
              <span className="fisio-nome">{f.curto}</span>
              <span className="fisio-conta"><b>{c.mes}</b> este mês</span>
              <span className="fisio-conta">{c.ano} em {ano}</span>
            </button>
          )
        })}
      </div>
      {feito
        ? <p className="fisio-feito">✓ Registado hoje: {feito.curto}. <button type="button" className="link" onClick={desfazer}>Desfazer</button></p>
        : <p className="fisio-rodape">Foi noutro dia? <Link to={`/agility/${cao.id}/saude/novo?fisio=1`} className="link">Registar com data</Link>
          {FISIO.some((f) => contas[f.nome].ultimo) && <> · <Link to={`/agility/${cao.id}/saude/${(FISIO.map((f) => contas[f.nome].ultimo).filter(Boolean) as RegistoSaude[]).sort((a, b) => b.data.localeCompare(a.data))[0].id}`} className="link">Ver últimas</Link></>}
        </p>}
    </div>
  )
}
