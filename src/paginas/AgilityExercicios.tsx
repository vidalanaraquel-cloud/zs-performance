import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useCompetencias } from '../lib/dados'
import type { Competencia } from '../lib/tipos'
import { Carregando, Vazio } from '../componentes/Comuns'
import { IcVoltar } from '../componentes/Icones'

/**
 * Lista dos exercícios de Agility, só para consultar (pedido da Ana, 17/12): igual às fichas do Fitness,
 * para ver o que pode treinar sem ter de fingir que está a registar um treino.
 * Lê a mesma árvore de escolhas do registo (competencias): o que se acrescentar lá aparece aqui sozinho.
 * Sem datas de último treino (escolha da Ana, 17/12): só os nomes.
 * Critério (ideia D, escolhida pela Ana a 17/12): uma linha dela em cada exercício (competencias.criterio),
 * escrita ao tocar no nome. Sem critério não aparece nada (app limpa).
 */

/** Nome do exercício + a linha de critério da Ana; tocar abre uma caixa para escrever. */
function NomeComCriterio({ c, criterio, aoGuardar, titulo }: { c: Competencia; criterio: string; aoGuardar: (t: string) => Promise<boolean>; titulo?: boolean }) {
  const [aberto, setAberto] = useState(false)
  const [texto, setTexto] = useState(criterio)
  const [aGuardar, setAGuardar] = useState(false)
  const abrir = () => { setTexto(criterio); setAberto(true) }
  async function guardar() {
    setAGuardar(true)
    if (await aoGuardar(texto.trim())) setAberto(false)
    setAGuardar(false)
  }
  const nome = titulo ? <h2>{c.nome}</h2> : <span className="ex-ag-nome">{c.nome}{c.com_texto && <small> · com nota</small>}</span>
  return (
    <>
      <button type="button" className="ex-ag-tocar" onClick={abrir} aria-label={`Critério de ${c.nome}`}>
        {nome}
        {criterio && !aberto && <span className="ex-ag-criterio">📝 {criterio}</span>}
      </button>
      {aberto && (
        <div className="ex-ag-editar">
          <input autoFocus value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="O meu critério (ex.: 2 patas fora, espera o OK)"
            onKeyDown={(e) => { if (e.key === 'Enter') guardar() }} />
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
  const [criterios, setCriterios] = useState<Record<string, string>>({})
  const [erro, setErro] = useState('')
  useEffect(() => {
    supabase.from('competencias').select('id,criterio').not('criterio', 'is', null).then(({ data }) =>
      setCriterios(Object.fromEntries((data ?? []).map((r) => [r.id as string, (r.criterio as string) ?? '']))))
  }, [])
  async function guardarCriterio(id: string, texto: string) {
    const { error } = await supabase.from('competencias').update({ criterio: texto || null }).eq('id', id)
    if (error) { setErro('Não foi possível guardar. Tente outra vez.'); return false }
    setErro('')
    setCriterios((atual) => ({ ...atual, [id]: texto }))
    return true
  }
  const nome = (c: Competencia, titulo = false) => <NomeComCriterio key={`${c.id}-${criterios[c.id] ?? ''}`} c={c} titulo={titulo} criterio={criterios[c.id] ?? ''} aoGuardar={(t) => guardarCriterio(c.id, t)} />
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
      <p className="detalhe">Toque num exercício para escrever o seu critério.</p>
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
