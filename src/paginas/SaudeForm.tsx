import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import type { Cao } from '../lib/tipos'
import { formatarData, hojeISO, somarDias } from '../lib/datas'
import { QUAIS, REPETIR, REPETIR_PRE, TIPOS_SAUDE, chaveSaude, nomeRepetir, proximaData, type RegistoSaude, type TipoSaude } from '../lib/saude'
import { Carregando, Erro, traduzirErro } from '../componentes/Comuns'
import { IcLixo, IcVoltar } from '../componentes/Icones'

/** Registar (ou corrigir) uma vacina, desparasitação, fisioterapia… só com toques. */
export default function SaudeForm() {
  const { id, rid } = useParams()
  const navegar = useNavigate()
  const [pesquisa] = useSearchParams()
  const fisio = !rid && pesquisa.get('fisio') === '1'
  const hoje = hojeISO()
  const [cao, setCao] = useState<Cao | null>(null)
  const [todos, setTodos] = useState<RegistoSaude[] | null>(null)
  const [original, setOriginal] = useState<RegistoSaude | null>(null)
  const [tipo, setTipo] = useState<TipoSaude>(fisio ? 'fisioterapia' : 'vacina')
  const [nome, setNome] = useState(QUAIS[fisio ? 'fisioterapia' : 'vacina'][0])
  const [escrever, setEscrever] = useState(false)
  const [data, setData] = useState(hoje)
  const [outroDia, setOutroDia] = useState(fisio)
  const [repetir, setRepetir] = useState(REPETIR_PRE[fisio ? 'fisioterapia' : 'vacina'])
  const [nota, setNota] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [aGuardar, setAGuardar] = useState(false)

  useEffect(() => {
    supabase.from('caes').select('*').eq('id', id!).single().then(({ data: c }) => setCao(c as Cao))
    supabase.from('saude_registos').select('*').eq('cao_id', id!).order('data', { ascending: false }).then(({ data: d, error }) => {
      if (error) setErro(traduzirErro(error))
      const lista = (d as RegistoSaude[]) ?? []
      setTodos(lista)
      const r = rid ? lista.find((x) => x.id === rid) : null
      if (r) {
        setOriginal(r); setTipo(r.tipo); setNome(r.nome); setData(r.data); setRepetir(r.repetir); setNota(r.nota ?? '')
        setEscrever(!QUAIS[r.tipo].includes(r.nome) && !lista.some((x) => x.id !== r.id && x.tipo === r.tipo && x.nome === r.nome))
        if (r.data !== hoje && r.data !== somarDias(hoje, -1)) setOutroDia(true)
      }
    })
  }, [id, rid, hoje])

  if (!cao || !todos) return <div className="pagina"><Carregando /></div>

  // Sugestões: as da lista + as que já usou para este cão
  const usados = todos.filter((r) => r.tipo === tipo).map((r) => r.nome)
  const sugestoes = [...new Set([...QUAIS[tipo], ...usados])]
  const proxima = proximaData(data, repetir)
  const anteriores = original ? todos.filter((r) => r.id !== original.id && chaveSaude(r) === chaveSaude(original)) : []

  function mudarTipo(t: TipoSaude) {
    setTipo(t); setRepetir(REPETIR_PRE[t]); setEscrever(false)
    setNome(QUAIS[t][0] ?? '')
    if (QUAIS[t].length === 0) setEscrever(true)
  }

  async function guardar() {
    if (!nome.trim()) return setErro('Escreva o que foi.')
    setAGuardar(true); setErro(null)
    const linha = { cao_id: cao!.id, tipo, nome: nome.trim(), data, repetir, nota: nota.trim() || null }
    const { error } = original
      ? await supabase.from('saude_registos').update(linha).eq('id', original.id)
      : await supabase.from('saude_registos').insert(linha)
    setAGuardar(false)
    if (error) return setErro(traduzirErro(error))
    navegar(`/agility/${cao!.id}`, { replace: true })
  }

  async function apagar() {
    if (!original || !window.confirm('Apagar este registo?')) return
    const { error } = await supabase.from('saude_registos').delete().eq('id', original.id)
    if (error) return setErro(traduzirErro(error))
    navegar(`/agility/${cao!.id}`, { replace: true })
  }

  return (
    <div className="pagina estreita">
      <Link to={`/agility/${cao.id}`} className="voltar"><IcVoltar tamanho={18} /> {cao.nome}</Link>
      <h1 className="titulo-pagina cor-texto-agility">{original ? 'Saúde' : 'Registar saúde'}</h1>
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
                <button key={q} type="button" aria-pressed={!escrever && nome === q} className={`chip ${!escrever && nome === q ? 'ativo' : ''}`} onClick={() => { setEscrever(false); setNome(q) }}>{q}</button>
              ))}
              <button type="button" aria-pressed={escrever} className={`chip ${escrever ? 'ativo' : ''}`} onClick={() => { setEscrever(true); setNome('') }}>+ outra</button>
            </div>
            {escrever && <input autoFocus value={nome} onChange={(e) => setNome(e.target.value)} placeholder={tipo === 'outro' ? 'Ex.: análises, dentes' : 'Escreva o nome'} />}
          </fieldset>

          <fieldset><legend>Quando?</legend>
            <div className="chips">
              <button type="button" aria-pressed={!outroDia && data === hoje} className={`chip ${!outroDia && data === hoje ? 'ativo' : ''}`} onClick={() => { setOutroDia(false); setData(hoje) }}>Hoje</button>
              <button type="button" aria-pressed={!outroDia && data === somarDias(hoje, -1)} className={`chip ${!outroDia && data === somarDias(hoje, -1) ? 'ativo' : ''}`} onClick={() => { setOutroDia(false); setData(somarDias(hoje, -1)) }}>Ontem</button>
              <button type="button" aria-pressed={outroDia} className={`chip ${outroDia ? 'ativo' : ''}`} onClick={() => setOutroDia(true)}>Outro dia</button>
            </div>
            {outroDia && <input type="date" value={data} onChange={(e) => e.target.value && setData(e.target.value)} />}
          </fieldset>

          <fieldset><legend>Repetir a cada</legend>
            <div className="chips">
              {[...new Set([...REPETIR[tipo], repetir])].map((r) => (
                <button key={r || 'nao'} type="button" aria-pressed={repetir === r} className={`chip ${repetir === r ? 'ativo' : ''}`} onClick={() => setRepetir(r)}>{nomeRepetir(r, true)}</button>
              ))}
            </div>
            {proxima && <p className="saude-proxima">🔔 Próxima: <b>{formatarData(proxima)}</b> (aviso na A Team)</p>}
          </fieldset>

          <label>Nota (opcional)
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
