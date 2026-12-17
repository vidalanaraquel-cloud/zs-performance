import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useCaes, useCompetencias } from '../lib/dados'
import type { Cao, Competencia } from '../lib/tipos'
import { Carregando, Vazio } from '../componentes/Comuns'
import { IcVoltar } from '../componentes/Icones'

/**
 * Lista dos exercícios de Agility, só para consultar (pedido da Ana, 17/12): igual às fichas do Fitness,
 * para ver o que pode treinar sem ter de fingir que está a registar um treino.
 * Lê a mesma árvore de escolhas do registo (competencias): o que se acrescentar lá aparece aqui sozinho.
 * Sem datas de último treino (escolha da Ana, 17/12): só os nomes.
 * Critério (ideia D, escolhida pela Ana a 17/12) e comando verbal (pedido da Ana, 17/12; igual para os dois ou um por cão)
 * em cada exercício (competencias.criterio / competencias.comandos), escritos ao tocar no nome. Vazios não aparecem (app limpa).
 */

/** Comandos: { todos: "Tátá" } (igual para os dois) ou { <id do cão>: "…" } (um por cão). */
type Comandos = Record<string, string>
type Notas = { criterio: string; comandos: Comandos }

/** Nome do exercício + o comando e o critério da Ana; tocar abre a caixa para escrever. */
function NomeComNotas({ c, notas, caes, aoGuardar, titulo }: { c: Competencia; notas: Notas; caes: Cao[]; aoGuardar: (n: Notas) => Promise<boolean>; titulo?: boolean }) {
  const [aberto, setAberto] = useState(false)
  const [criterio, setCriterio] = useState('')
  const [porCao, setPorCao] = useState(false)
  const [todos, setTodos] = useState('')
  const [deCada, setDeCada] = useState<Comandos>({})
  const [aGuardar, setAGuardar] = useState(false)
  const separado = caes.some((k) => notas.comandos[k.id])
  function abrir() {
    setCriterio(notas.criterio)
    setPorCao(separado)
    setTodos(notas.comandos.todos ?? '')
    setDeCada(Object.fromEntries(caes.map((k) => [k.id, notas.comandos[k.id] ?? notas.comandos.todos ?? ''])))
    setAberto(true)
  }
  async function guardar() {
    setAGuardar(true)
    const comandos: Comandos = {}
    if (porCao) caes.forEach((k) => { const v = (deCada[k.id] ?? '').trim(); if (v) comandos[k.id] = v })
    else if (todos.trim()) comandos.todos = todos.trim()
    if (await aoGuardar({ criterio: criterio.trim(), comandos })) setAberto(false)
    setAGuardar(false)
  }
  const nome = titulo ? <h2>{c.nome}</h2> : <span className="ex-ag-nome">{c.nome}{c.com_texto && <small> · com nota</small>}</span>
  const linhaComando = separado
    ? caes.filter((k) => notas.comandos[k.id]).map((k, i) => <span key={k.id}>{i > 0 && ' · '}<b style={{ color: k.cor_calendario }}>{k.nome}</b> {notas.comandos[k.id]}</span>)
    : notas.comandos.todos
  return (
    <>
      <button type="button" className="ex-ag-tocar" onClick={abrir} aria-label={`Notas de ${c.nome}`}>
        {nome}
        {!aberto && linhaComando && <span className="ex-ag-comando">🗣 {linhaComando}</span>}
        {!aberto && notas.criterio && <span className="ex-ag-criterio">📝 {notas.criterio}</span>}
      </button>
      {aberto && (
        <div className="ex-ag-editar">
          <label>🗣 Comando</label>
          {!porCao ? (
            <input autoFocus value={todos} onChange={(e) => setTodos(e.target.value)} placeholder="Ex.: Tátá" />
          ) : caes.map((k) => (
            <div key={k.id} className="ex-ag-cao">
              <b style={{ color: k.cor_calendario }}>{k.nome}</b>
              <input value={deCada[k.id] ?? ''} onChange={(e) => setDeCada({ ...deCada, [k.id]: e.target.value })} placeholder="Comando" />
            </div>
          ))}
          {caes.length > 1 && (
            <button type="button" className="link ex-ag-trocar" onClick={() => {
              if (!porCao) setDeCada(Object.fromEntries(caes.map((k) => [k.id, deCada[k.id] || todos])))
              else setTodos(todos || Object.values(deCada).find((v) => v) || '')
              setPorCao(!porCao)
            }}>{porCao ? 'Igual para os dois' : 'Diferente para cada cão'}</button>
          )}
          <label>📝 O meu critério</label>
          <input value={criterio} onChange={(e) => setCriterio(e.target.value)} placeholder="Ex.: 2 patas fora, espera o OK" />
          <div className="acoes">
            <button type="button" className="botao botao-agility pequeno" onClick={guardar} disabled={aGuardar}>Guardar</button>
            <button type="button" className="botao botao-secundario pequeno" onClick={() => setAberto(false)}>Cancelar</button>
          </div>
        </div>
      )}
    </>
  )
}

export default function AgilityExercicios() {
  const todas = useCompetencias()
  const caes = useCaes(true) ?? []
  const [notas, setNotas] = useState<Record<string, Notas>>({})
  const [erro, setErro] = useState('')
  useEffect(() => {
    supabase.from('competencias').select('id,criterio,comandos').or('criterio.not.is.null,comandos.not.is.null').then(({ data }) =>
      setNotas(Object.fromEntries((data ?? []).map((r) => [r.id as string, { criterio: (r.criterio as string) ?? '', comandos: (r.comandos as Comandos) ?? {} }]))))
  }, [])
  async function guardarNotas(id: string, n: Notas) {
    const { error } = await supabase.from('competencias').update({ criterio: n.criterio || null, comandos: Object.keys(n.comandos).length ? n.comandos : null }).eq('id', id)
    if (error) { setErro('Não foi possível guardar. Tente outra vez.'); return false }
    setErro('')
    setNotas((atual) => ({ ...atual, [id]: n }))
    return true
  }
  const vazio: Notas = { criterio: '', comandos: {} }
  const nome = (c: Competencia, titulo = false) => <NomeComNotas c={c} titulo={titulo} caes={caes} notas={notas[c.id] ?? vazio} aoGuardar={(n) => guardarNotas(c.id, n)} />
  if (todas.length === 0) return <div className="pagina estreita"><Carregando /></div>

  const ativas = todas.filter((c) => c.ativa)
  const filhos = (id: string) => ativas.filter((c) => c.pai_id === id)
  const raizes = ativas.filter((c) => !c.pai_id)
  const tecnica = raizes.find((r) => /t[eé]cnica/i.test(r.nome))
  // Secções: cada parte da Técnica (Salto, Passarela…) e, no fim, as outras escolhas (Mini Sequência, Pista completa…)
  const grupos = tecnica ? filhos(tecnica.id) : []
  const outras = raizes.filter((r) => r !== tecnica)
  const irPara = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  function Item({ c, nivel }: { c: Competencia; nivel: number }) {
    const sub = filhos(c.id)
    return (
      <li className={`ex-ag-item nivel-${Math.min(nivel, 3)}`}>
        {nome(c)}
        {sub.length > 0 && <ul>{sub.map((s) => <Item key={s.id} c={s} nivel={nivel + 1} />)}</ul>}
      </li>
    )
  }

  return (
    <div className="pagina estreita">
      <Link to="/agility" className="voltar"><IcVoltar tamanho={18} /> Agility</Link>
      <h1 className="titulo-pagina cor-texto-agility">Fichas dos exercícios</h1>
      <p className="detalhe">Toque num exercício para escrever o comando e o seu critério.</p>
      {erro && <p className="erro">{erro}</p>}
      {ativas.length === 0 ? <Vazio titulo="Ainda sem exercícios" /> : (
        <>
          <nav className="ex-ag-atalhos" aria-label="Ir para">
            {grupos.map((g) => <button key={g.id} type="button" onClick={() => irPara(`ex-${g.id}`)}>{g.nome}</button>)}
            {outras.length > 0 && <button type="button" onClick={() => irPara('ex-outros')}>Outros</button>}
            <Link to="/agility/grids/fichas" className="grids">Grids</Link>
          </nav>
          {grupos.map((g) => (
            <section key={g.id} id={`ex-${g.id}`} className="cartao ex-ag-grupo">
              {nome(g, true)}
              {filhos(g.id).length > 0 && <ul>{filhos(g.id).map((c) => <Item key={c.id} c={c} nivel={1} />)}</ul>}
            </section>
          ))}
          {outras.length > 0 && (
            <section id="ex-outros" className="cartao ex-ag-grupo">
              <h2>Outros</h2>
              <ul>{outras.map((c) => <Item key={c.id} c={c} nivel={1} />)}</ul>
            </section>
          )}
          <Link to="/agility/grids/fichas" className="cartao ex-ag-grupo ex-ag-grids">
            <h2>Grids</h2>
            <span className="detalhe">Ver os esquemas com distâncias e alturas ›</span>
          </Link>
        </>
      )}
    </div>
  )
}
