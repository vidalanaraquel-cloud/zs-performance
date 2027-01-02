import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { esquecerPorGuardar, useNavegarGuardado, usePorGuardar } from '../lib/saida'
import { hojeISO, somarDias } from '../lib/datas'
import type { Epoca } from '../lib/tipos'
import { Carregando, Erro, traduzirErro } from '../componentes/Comuns'
import { IcVoltar } from '../componentes/Icones'

/** Sugestão para a próxima época: a seguir à última, ou a época em curso (de 1 de setembro a 31 de agosto). */
function sugestao(epocas: Epoca[]) {
  const ultima = [...epocas].sort((a, b) => b.fim.localeCompare(a.fim))[0]
  const inicio = ultima ? somarDias(ultima.fim, 1) : (() => { const h = hojeISO(); const a = Number(h.slice(0, 4)); return `${Number(h.slice(5, 7)) >= 9 ? a : a - 1}-09-01` })()
  const a = Number(inicio.slice(0, 4))
  const fim = somarDias(`${a + 1}${inicio.slice(4)}`, -1)
  return { nome: `Época ${a}/${a + 1}`, inicio, fim }
}

/** Criar ou mudar uma época: nome e datas. */
export default function EpocaForm() {
  const { id } = useParams()
  const navegar = useNavegarGuardado()
  const [f, setF] = useState<{ nome: string; inicio: string; fim: string } | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [aGuardar, setAGuardar] = useState(false)
  usePorGuardar(f)

  useEffect(() => {
    if (id) {
      supabase.from('epocas').select('*').eq('id', id).single().then(({ data, error }) => {
        if (error) setErro(traduzirErro(error))
        if (data) setF({ nome: data.nome, inicio: data.inicio, fim: data.fim })
      })
    } else {
      supabase.from('epocas').select('*').then(({ data }) => setF(sugestao((data as Epoca[]) ?? [])))
    }
  }, [id])

  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (!f) return
    if (!f.nome.trim()) return setErro('Escreva o nome da época.')
    if (f.fim < f.inicio) return setErro('A data de fim tem de ser depois do início.')
    setAGuardar(true); setErro(null)
    const dados = { nome: f.nome.trim(), inicio: f.inicio, fim: f.fim }
    const { data, error } = id
      ? await supabase.from('epocas').update(dados).eq('id', id).select('id').single()
      : await supabase.from('epocas').insert(dados).select('id').single()
    if (error) { setErro(traduzirErro(error)); setAGuardar(false); return }
    navegar(`/provas/epoca/${data.id}`, { replace: true })
  }

  async function apagar() {
    if (!id || !window.confirm('Apagar esta época? As provas e os treinos não são apagados.')) return
    const { error } = await supabase.from('epocas').delete().eq('id', id)
    if (error) return setErro(traduzirErro(error))
    navegar('/provas', { replace: true })
  }

  return (
    <div className="pagina estreita tema-provas">
      <Link to={id ? `/provas/epoca/${id}` : '/provas'} className="voltar"><IcVoltar tamanho={18} /> {id ? 'Época' : 'Provas'}</Link>
      <h1 className="titulo-pagina cor-texto-agility">{id ? 'Mudar época' : 'Nova época'}</h1>
      {!f ? <Carregando /> : (
        <form className="formulario" onSubmit={guardar}>
          <section className="cartao formulario">
            <label>Nome *
              <input required value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} placeholder="Ex.: Época 2026/2027" />
            </label>
            <div className="duas-colunas">
              <label>Começa a
                <input type="date" required value={f.inicio} onChange={(e) => setF({ ...f, inicio: e.target.value })} />
              </label>
              <label>Acaba a
                <input type="date" required value={f.fim} onChange={(e) => setF({ ...f, fim: e.target.value })} />
              </label>
            </div>
            <p className="detalhe">Todas as provas e treinos entre estas duas datas ficam nesta época.</p>
          </section>
          <Erro mensagem={erro} />
          <div className="acoes barra-acoes">
            <button className="botao botao-agility" disabled={aGuardar}>{aGuardar ? 'A guardar…' : 'Guardar'}</button>
            <Link to={id ? `/provas/epoca/${id}` : '/provas'} className="botao botao-secundario" onClick={esquecerPorGuardar}>Voltar sem guardar</Link>
            {id && <button type="button" className="link perigo" onClick={apagar}>Apagar época</button>}
          </div>
        </form>
      )}
    </div>
  )
}
