import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useNavegarGuardado, usePorGuardar } from '../lib/saida'
import type { Cao } from '../lib/tipos'
import { formatarData, hojeISO, somarDias } from '../lib/datas'
import { FISIO, MINUTOS_FISIO, NA_CLINICA, QUAIS, REPETIR, REPETIR_PRE, TIPOS_SAUDE, ZONAS, chaveSaude, diaSemana, lerNotaFisio, nomeRepetir, notaFisio, podeIrAoSeguro, proximaData, restoNotaFisio, type RegistoSaude, type TipoSaude } from '../lib/saude'
import { CaixaSeguro, CaoZonas } from '../componentes/FichaFisio'
import { Voltar } from '../componentes/Voltar'
import { marcarProxima } from '../componentes/Saude'
import { Carregando, Erro, traduzirErro } from '../componentes/Comuns'
import { IcLixo } from '../componentes/Icones'

/** Registar (ou corrigir) uma vacina, desparasitação, fisioterapia… só com toques. */
export default function SaudeForm() {
  const { id, rid } = useParams()
  const navegar = useNavegarGuardado()
  const [pesquisa] = useSearchParams()
  const fisio = !rid && pesquisa.get('fisio') === '1'
  // O dia em que se abriu a página: passar da meia-noite com ela aberta não pode apagar o que já está escrito
  const [hoje] = useState(hojeISO)
  const [cao, setCao] = useState<Cao | null>(null)
  const [todos, setTodos] = useState<RegistoSaude[] | null>(null)
  const [original, setOriginal] = useState<RegistoSaude | null>(null)
  const [tipo, setTipo] = useState<TipoSaude>(fisio ? 'fisioterapia' : 'vacina')
  const [nome, setNome] = useState(fisio ? QUAIS.fisioterapia[0] : '')
  const [escrever, setEscrever] = useState(false)
  const [data, setData] = useState(hoje)
  const [outroDia, setOutroDia] = useState(fisio)
  const [repetir, setRepetir] = useState(REPETIR_PRE[fisio ? 'fisioterapia' : 'vacina'])
  const [nota, setNota] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  // Fisio: minutos, o que fez, zonas (no desenho do cão) e peso, para poder corrigir
  const [fMin, setFMin] = useState<number | null>(null)
  const [fZonas, setFZonas] = useState<string[]>([])
  const [fOQue, setFOQue] = useState<string[]>([])
  const [fPeso, setFPeso] = useState('')
  const [seguro, setSeguro] = useState(false)
  // Próxima vez numa data escolhida (em vez de "repetir a cada")
  const [escolher, setEscolher] = useState(false)
  const [dataProxima, setDataProxima] = useState('')
  const [aGuardar, setAGuardar] = useState(false)

  useEffect(() => {
    supabase.from('caes').select('*').eq('id', id!).single().then(({ data: c }) => setCao(c as Cao))
    supabase.from('saude_registos').select('*').eq('cao_id', id!).order('data', { ascending: false }).then(({ data: d, error }) => {
      if (error) setErro(traduzirErro(error))
      const lista = (d as RegistoSaude[]) ?? []
      setTodos(lista)
      const r = rid ? lista.find((x) => x.id === rid) : null
      if (fisio) {
        const t = 'fisioterapia'
        const m = lista.filter((x) => x.planeado && x.tipo === t && x.nome === QUAIS[t][0] && x.data > hoje).sort((a, b) => a.data.localeCompare(b.data))[0]
        if (m) { setEscolher(true); setDataProxima(m.data) }
      }
      if (r) {
        setOriginal(r); setTipo(r.tipo); setNome(r.nome); setData(r.data); setRepetir(r.repetir); setNota(r.nota ?? '')
        if (r.tipo === 'fisioterapia' && FISIO.some((f) => f.nome === r.nome)) {
          const f = lerNotaFisio(r.nota)
          setFMin(f.minutos); setFZonas(f.zonas); setFOQue(f.oQue); setNota(restoNotaFisio(r.nota))
        }
        setFPeso(r.peso != null ? String(r.peso).replace('.', ',') : '')
        setSeguro(r.seguro === true)
        const marcada = lista.find((x) => x.planeado && x.id !== r.id && chaveSaude(x) === chaveSaude(r))
        if (marcada && !r.planeado) { setEscolher(true); setDataProxima(marcada.data) }
        setEscrever(!QUAIS[r.tipo].includes(r.nome) && !lista.some((x) => x.id !== r.id && x.tipo === r.tipo && x.nome === r.nome))
        if (r.data !== hoje && r.data !== somarDias(hoje, -1)) setOutroDia(true)
      }
    })
  }, [id, rid, fisio, hoje])

  usePorGuardar(!cao || !todos ? null : [tipo, nome, data, repetir, nota, fMin, fZonas, fOQue, fPeso, seguro, escolher, dataProxima])

  if (!cao || !todos) return <div className="pagina"><Carregando /></div>

  // Sugestões: as da lista + as que já usou para este cão
  const usados = todos.filter((r) => r.tipo === tipo).map((r) => r.nome)
  const sugestoes = [...new Set([...QUAIS[tipo], ...usados])]
  const proxima = escolher ? (dataProxima || null) : proximaData(data, repetir)
  const marcada = original?.planeado === true
  const eFisio = tipo === 'fisioterapia' && FISIO.some((f) => f.nome === nome) && !marcada
  const clinica = nome === 'Na clínica'
  const pesoNum = Number(fPeso.replace(',', '.'))
  // Peso (opcional) quando se vai ao veterinário: Clínica, vacinas e exames
  const comPeso = !marcada && ((eFisio && clinica) || tipo === 'vacina' || tipo === 'exame')
  const comSeguro = !marcada && podeIrAoSeguro(tipo, nome)
  const anteriores = original ? todos.filter((r) => r.id !== original.id && chaveSaude(r) === chaveSaude(original)) : []

  /** Registo novo: se já há uma próxima vez marcada para isto, aparece escolhida (nunca se apaga sem a Ana ver). */
  function mostrarMarcada(t: TipoSaude, n: string) {
    if (original) return
    const m = (todos ?? []).filter((r) => r.planeado && r.tipo === t && r.nome === n.trim() && r.data > hoje).sort((a, b) => a.data.localeCompare(b.data))[0]
    setEscolher(Boolean(m)); setDataProxima(m?.data ?? '')
  }

  /** O que se escolheu traz o "repetir" da última vez deste cão (ex.: Raiva de 3 em 3 anos). */
  function escolherNome(q: string) {
    setEscrever(false); setNome(q); setErro(null); mostrarMarcada(tipo, q)
    if (!original) setRepetir((todos ?? []).find((r) => !r.planeado && r.tipo === tipo && r.nome === q && r.repetir)?.repetir ?? REPETIR_PRE[tipo])
  }

  function mudarTipo(t: TipoSaude) {
    mostrarMarcada(t, '')
    setTipo(t); setRepetir(REPETIR_PRE[t]); setEscrever(false)
    setNome('')
    if (QUAIS[t].length === 0) setEscrever(true)
  }

  async function guardar() {
    if (!nome.trim()) return setErro(escrever ? 'Escreva o que foi.' : 'Escolha qual foi.')
    // Uma coisa feita não pode ter data futura: contava como feita e o aviso seguinte só vinha um ano depois
    if (!marcada && data > hoje) return setErro('Esse dia ainda não chegou. Ponha o dia em que foi feito; a data que vem marca-se em "Próxima vez".')
    setAGuardar(true); setErro(null)
    const notaFinal = eFisio ? [notaFisio(fMin, fZonas, clinica ? fOQue : []), nota.trim()].filter(Boolean).join(' · ') : nota.trim()
    const linha = {
      cao_id: cao!.id, tipo, nome: nome.trim(), data, repetir: escolher ? '' : repetir, nota: notaFinal || null, seguro: comSeguro && seguro,
      ...(eFisio || comPeso ? { peso: comPeso && pesoNum > 0 && pesoNum < 150 ? Math.round(pesoNum * 10) / 10 : null } : {}),
    }
    const { error } = original
      ? await supabase.from('saude_registos').update(linha).eq('id', original.id)
      : await supabase.from('saude_registos').insert(linha)
    if (!error && !marcada) await marcarProxima({ cao_id: cao!.id, tipo, nome: nome.trim() }, escolher && dataProxima ? dataProxima : null, data)
    setAGuardar(false)
    if (error) return setErro(traduzirErro(error))
    navegar(`/agility/${cao!.id}`, { replace: true })
  }

  async function apagar() {
    if (!original || !window.confirm(marcada ? `Apagar a marcação de ${formatarData(original.data)}?` : `Apagar o registo de ${formatarData(original.data)}?`)) return
    const { error } = await supabase.from('saude_registos').delete().eq('id', original.id)
    if (error) return setErro(traduzirErro(error))
    navegar(`/agility/${cao!.id}`, { replace: true })
  }

  return (
    <div className="pagina estreita">
      <Voltar para={`/agility/${cao.id}`}>{cao.nome}</Voltar>
      <h1 className="titulo-pagina cor-texto-agility">{marcada ? '📅 Marcada' : original ? 'Saúde' : 'Registar saúde'}</h1>
      <div className="formulario">
        <section className="cartao formulario">
          <fieldset><legend>O quê?</legend>
            <div className="chips">
              {TIPOS_SAUDE.map((t) => (
                <button key={t.id} type="button" aria-pressed={tipo === t.id} className={`chip chip-grande ${tipo === t.id ? 'ativo' : ''}`} onClick={() => mudarTipo(t.id)}>{t.icone} {t.nome}</button>
              ))}
            </div>
          </fieldset>

          <fieldset><legend>Qual?</legend>
            <div className="chips">
              {sugestoes.map((q) => (
                <button key={q} type="button" aria-pressed={!escrever && nome === q} className={`chip ${!escrever && nome === q ? 'ativo' : ''}`} onClick={() => escolherNome(q)}>{q}</button>
              ))}
              <button type="button" aria-pressed={escrever} className={`chip ${escrever ? 'ativo' : ''}`} onClick={() => { setEscrever(true); setNome(''); mostrarMarcada(tipo, '') }}>+ outra</button>
            </div>
            {escrever && <input autoFocus value={nome} onChange={(e) => setNome(e.target.value)} placeholder={tipo === 'outro' ? 'Ex.: análises, dentes' : 'Escreva o nome'} />}
          </fieldset>

          <fieldset><legend>Quando?</legend>
            <div className="chips">
              <button type="button" aria-pressed={!outroDia && data === hoje} className={`chip ${!outroDia && data === hoje ? 'ativo' : ''}`} onClick={() => { setOutroDia(false); setData(hoje) }}>Hoje</button>
              <button type="button" aria-pressed={!outroDia && data === somarDias(hoje, -1)} className={`chip ${!outroDia && data === somarDias(hoje, -1) ? 'ativo' : ''}`} onClick={() => { setOutroDia(false); setData(somarDias(hoje, -1)) }}>Ontem</button>
              <button type="button" aria-pressed={outroDia} className={`chip ${outroDia ? 'ativo' : ''}`} onClick={() => setOutroDia(true)}>Outro dia</button>
            </div>
            {outroDia && <input type="date" value={data} max={marcada ? undefined : hoje} onChange={(e) => e.target.value && setData(e.target.value)} />}
          </fieldset>

          {eFisio && <>
            {clinica && (
              <fieldset><legend>O que fez?</legend>
                <div className="chips">
                  {NA_CLINICA.map((t) => (
                    <button key={t} type="button" aria-pressed={fOQue.includes(t)} className={`chip ${fOQue.includes(t) ? 'ativo' : ''}`}
                      onClick={() => setFOQue((l) => (l.includes(t) ? l.filter((x) => x !== t) : [...l, t]))}>{t}</button>
                  ))}
                </div>
              </fieldset>
            )}
            <fieldset><legend>Quantos minutos?</legend>
              <div className="chips">
                {[...new Set([...(MINUTOS_FISIO[nome] ?? []), ...(fMin ? [fMin] : [])])].sort((a, b) => a - b).map((m) => (
                  <button key={m} type="button" aria-pressed={fMin === m} className={`chip ${fMin === m ? 'ativo' : ''}`} onClick={() => setFMin(fMin === m ? null : m)}>{m} min</button>
                ))}
              </div>
            </fieldset>
            <fieldset><legend>Onde? Toque no {cao.nome}</legend>
              <CaoZonas escolhidas={fZonas} aoTocar={(z) => setFZonas((l) => (l.includes(z) ? l.filter((x) => x !== z) : [...l, z]))} cor={nome === 'Laser em casa' ? '#ef4444' : '#14b8a6'} />
              <p className="fisio-zonas-texto">{fZonas.length ? ZONAS.filter((z) => fZonas.includes(z)).join(', ') : 'Corpo todo (ou toque nas zonas)'}</p>
            </fieldset>
          </>}

          {comPeso && (
            <label className="fisio-peso">⚖️ Peso <span>(opcional)</span>
              <input type="text" inputMode="decimal" value={fPeso} onChange={(e) => setFPeso(e.target.value.replace(/[^0-9.,]/g, ''))} placeholder="kg" />
              <span>kg</span>
            </label>
          )}

          {comSeguro && <CaixaSeguro valor={seguro} aoMudar={setSeguro} />}

          {!marcada && (
            <fieldset><legend>{tipo === 'fisioterapia' ? 'Próxima sessão' : 'Próxima vez'}</legend>
              <div className="chips">
                {[...new Set([...REPETIR[tipo], repetir])].map((r) => (
                  <button key={r || 'nao'} type="button" aria-pressed={!escolher && repetir === r} className={`chip ${!escolher && repetir === r ? 'ativo' : ''}`} onClick={() => { setEscolher(false); setRepetir(r) }}>{r ? `A cada ${nomeRepetir(r, true)}` : 'Não marcar'}</button>
                ))}
                <button type="button" aria-pressed={escolher} className={`chip ${escolher ? 'ativo' : ''}`}
                  onClick={() => { setEscolher(true); if (!dataProxima) setDataProxima(proximaData(data, repetir || REPETIR_PRE[tipo] || '1m') ?? somarDias(hoje, 7)) }}>📅 Escolher data</button>
              </div>
              {escolher && <input type="date" value={dataProxima} min={somarDias(hoje, 1)} onChange={(e) => e.target.value && setDataProxima(e.target.value)} />}
              {proxima && <p className="saude-proxima">🔔 Próxima: <b>{diaSemana(proxima)} {formatarData(proxima)}</b> (aviso na A Team)</p>}
            </fieldset>
          )}

          <label>{eFisio ? 'Mais alguma nota? (opcional)' : 'Nota (opcional)'}
            <input value={nota} onChange={(e) => setNota(e.target.value)} placeholder={tipo === 'fisioterapia' ? 'Ex.: ombro esquerdo, 10 min' : tipo === 'exame' ? 'Ex.: tudo normal, anca esquerda' : 'Ex.: marca, veterinário'} />
          </label>
        </section>

        <Erro mensagem={erro} />
        <div className="acoes">
          <button type="button" className="botao botao-agility" disabled={aGuardar} onClick={guardar}>Guardar</button>
          {original && <button type="button" className="botao botao-perigo" onClick={apagar}><IcLixo tamanho={16} /> Apagar</button>}
        </div>

        {anteriores.length > 0 && (
          <section className="cartao">
            <h3 className="titulo-bloco">Vezes anteriores</h3>
            <ul className="lista-anteriores">
              {anteriores.map((r) => <li key={r.id}><Link to={`/agility/${cao.id}/saude/${r.id}`}>{formatarData(r.data)}{r.nota ? ` · ${r.nota}` : ''}</Link></li>)}
            </ul>
          </section>
        )}
      </div>
    </div>
  )
}
