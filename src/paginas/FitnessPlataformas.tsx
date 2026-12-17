import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { usePlataformas } from '../lib/fitness'
import type { Plataforma } from '../lib/tipos'
import { Carregando, Erro, traduzirErro } from '../componentes/Comuns'
import { IcVoltar } from '../componentes/Icones'

/** A lista de plataformas que aparece debaixo de cada exercício. Mudar o nome, esconder ou acrescentar. */
export default function FitnessPlataformas() {
  const [versao, setVersao] = useState(0)
  const lista = usePlataformas(versao)
  const [nova, setNova] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [guardado, setGuardado] = useState<string | null>(null)

  async function mudar(p: Plataforma, dados: Partial<Plataforma>) {
    setErro(null)
    const { error } = await supabase.from('fitness_plataformas').update(dados).eq('id', p.id)
    if (error) return setErro(traduzirErro(error))
    setGuardado(p.id)
    setVersao((v) => v + 1)
  }
  async function acrescentar(e: FormEvent) {
    e.preventDefault()
    const nome = nova.trim()
    if (!nome || !lista) return
    const ordem = lista.reduce((m, p) => Math.max(m, p.ordem), 0) + 1
    const { error } = await supabase.from('fitness_plataformas').insert({ nome, ordem })
    if (error) return setErro(traduzirErro(error))
    setNova('')
    setVersao((v) => v + 1)
  }

  if (!lista) return <div className="pagina"><Carregando /></div>
  return (
    <div className="pagina estreita">
      <Link to="/fitness/exercicios" className="voltar"><IcVoltar tamanho={18} /> Fichas dos exercícios</Link>
      <h1 className="titulo-pagina cor-texto-fitness">Plataformas</h1>
      <p className="subtitulo">Aparecem debaixo de cada exercício para escolheres as que usaste. Para mudar um nome, escreve e sai da caixa (guarda sozinho).</p>
      <Erro mensagem={erro} />
      <section className="cartao formulario">
        <ul className="lista-plataformas">
          {lista.map((p) => (
            <li key={p.id} className={p.ativo ? '' : 'inativo'}>
              <input defaultValue={p.nome} aria-label={`Nome da plataforma ${p.nome}`}
                onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== p.nome) mudar(p, { nome: v }) }} />
              <label className="caixa"><input type="checkbox" checked={p.ativo} onChange={(e) => mudar(p, { ativo: e.target.checked })} /> Mostrar</label>
              {guardado === p.id && <span className="guardado">Guardado</span>}
            </li>
          ))}
        </ul>
        <form className="acrescentar-plataforma" onSubmit={acrescentar}>
          <input value={nova} onChange={(e) => setNova(e.target.value)} placeholder="Nova plataforma (ex.: Disco de equilíbrio)" aria-label="Nova plataforma" />
          <button className="botao botao-fitness" disabled={!nova.trim()}>Acrescentar</button>
        </form>
      </section>
    </div>
  )
}
