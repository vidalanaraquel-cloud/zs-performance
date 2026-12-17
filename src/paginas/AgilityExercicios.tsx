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

/**
 * Comandos: chave = quem ("todos" = igual para os dois, ou o id do cão) e, se tiver lados, ":dir" / ":esq" / ":frente".
 * Ex.: { todos: "Out" } · { "todos:dir": "Tátá", "todos:esq": "CheckCheck", "todos:frente": "…" } · { "<Zybú>:dir": "…", "<Otto>:dir": "…" }.
 */
type Comandos = Record<string, string>
type Notas = { criterio: string; comandos: Comandos }
/** ⬆ em frente (pedido da Ana, 17/12: o túnel também tem comando de frente); vazio não aparece. */
const LADOS = [['dir', '➡'], ['esq', '⬅'], ['frente', '⬆']] as const
/** Exercícios que, por defeito, têm um comando para cada lado (pedido da Ana, 17/12). */
const COM_LADOS = /direcion|recorte|sa[ií]da/i

/** Nome do exercício + o comando e o critério da Ana; tocar abre a caixa para escrever. */
function NomeComNotas({ c, notas, caes, aoGuardar, titulo, comFrente = false }: { c: Competencia; notas: Notas; caes: Cao[]; aoGuardar: (n: Notas) => Promise<boolean>; titulo?: boolean; comFrente?: boolean }) {
  const [aberto, setAberto] = useState(false)
  const [ver, setVer] = useState(false)
  const [criterio, setCriterio] = useState('')
  const [porCao, setPorCao] = useState(false)
  const [lados, setLados] = useState(false)
  const [valores, setValores] = useState<Comandos>({})
  const [aGuardar, setAGuardar] = useState(false)
  const chaves = Object.keys(notas.comandos)
  const temLados = chaves.some((k) => k.includes(':'))
  const separado = chaves.some((k) => !k.startsWith('todos'))
  const quem = (porC: boolean) => (porC ? caes.map((k) => k.id) : ['todos'])
  // ⬆ só no túnel (ou se já tiver um escrito), para não encher os outros
  const listaLados = comFrente || chaves.some((k) => k.endsWith(':frente')) ? LADOS : LADOS.slice(0, 2)
  const chavesDe = (porC: boolean, lad: boolean) => quem(porC).flatMap((q) => (lad ? listaLados.map(([l]) => `${q}:${l}`) : [q]))
  /** Valor para uma chave, aproveitando o que já existe noutra forma (ao trocar igual/diferente ou com/sem lados). */
  const procurar = (v: Comandos, chave: string) => {
    const [q, l] = chave.split(':')
    return v[chave] ?? v[l ? `todos:${l}` : 'todos'] ?? v[q] ?? (l ? undefined : v[`${q}:dir`] ?? v['todos:dir']) ?? ''
  }
  function mudar(porC: boolean, lad: boolean, base: Comandos) {
    setValores(Object.fromEntries(chavesDe(porC, lad).map((k) => [k, procurar(base, k)])))
    setPorCao(porC); setLados(lad)
  }
  function abrir() {
    setCriterio(notas.criterio)
    mudar(separado, chaves.length ? temLados : COM_LADOS.test(c.nome), notas.comandos)
    setAberto(true)
  }
  async function guardar() {
    setAGuardar(true)
    const comandos: Comandos = {}
    chavesDe(porCao, lados).forEach((k) => { const v = (valores[k] ?? '').trim(); if (v) comandos[k] = v })
    if (await aoGuardar({ criterio: criterio.trim(), comandos })) { setAberto(false); setVer(true) }
    setAGuardar(false)
  }
  const temNotas = chaves.length > 0 || Boolean(notas.criterio)
  const nome = titulo ? <h2>{c.nome}</h2> : <span className="ex-ag-nome">{c.nome}{c.com_texto && <small> · com nota</small>}</span>
  /** Texto de uma pessoa (todos ou um cão): "Tátá" ou "Dir. Tátá · Esq. CheckCheck". */
  const textoDe = (q: string) => temLados
    ? LADOS.filter(([l]) => notas.comandos[`${q}:${l}`]).map(([l, n]) => `${n} ${notas.comandos[`${q}:${l}`]}`).join('   ')
    : notas.comandos[q] ?? ''
  const linhas = separado
    ? caes.filter((k) => textoDe(k.id)).map((k) => <span key={k.id} className="ex-ag-comando">🗣 <b style={{ color: k.cor_calendario }}>{k.nome}</b> {textoDe(k.id)}</span>)
    : textoDe('todos') ? [<span key="t" className="ex-ag-comando">🗣 {textoDe('todos')}</span>] : []
  const campo = (k: string, rotulo?: string, cor?: string, foco?: boolean) => (
    <div key={k} className={rotulo ? 'ex-ag-cao' : undefined}>
      {rotulo && <b style={{ color: cor }}>{rotulo}</b>}
      <input autoFocus={foco} value={valores[k] ?? ''} onChange={(e) => setValores({ ...valores, [k]: e.target.value })} placeholder={rotulo === '⬆' ? 'Em frente (se tiver)' : 'Comando'} />
    </div>
  )
  return (
    <>
      {/* Pedido da Ana (17/12): escondido até tocar; só um ícone pequeno diz que há comando/critério */}
      <button type="button" className="ex-ag-tocar" onClick={() => (temNotas ? setVer(!ver) : abrir())} aria-label={`Notas de ${c.nome}`}>
        <span className="ex-ag-linha">{nome}{temNotas && <span className="ex-ag-icones">{linhas.length > 0 && '🗣'}{notas.criterio && '📝'}</span>}</span>
      </button>
      {ver && !aberto && (
        <div className="ex-ag-ver">
          {linhas}
          {notas.criterio && <span className="ex-ag-criterio">📝 {notas.criterio}</span>}
          <button type="button" className="ex-ag-lapis" onClick={abrir} aria-label="Mudar">✏️</button>
        </div>
      )}
      {aberto && (
        <div className="ex-ag-editar">
          <label>🗣 Comando</label>
          {quem(porCao).map((q, i) => {
            const cao = caes.find((k) => k.id === q)
            if (!lados) return campo(q, cao?.nome, cao?.cor_calendario, i === 0)
            return (
              <div key={q} className="ex-ag-grupo-lados">
                {cao && <b style={{ color: cao.cor_calendario }}>{cao.nome}</b>}
                {listaLados.map(([l, n], j) => campo(`${q}:${l}`, n, undefined, i === 0 && j === 0))}
              </div>
            )
          })}
          <div className="ex-ag-trocas">
            <button type="button" className={`ex-ag-chip${lados ? ' ativo' : ''}`} aria-pressed={lados} onClick={() => mudar(porCao, !lados, valores)}>⬅ ➡</button>
            {caes.length > 1 && <button type="button" className={`ex-ag-chip${porCao ? ' ativo' : ''}`} aria-pressed={porCao} onClick={() => mudar(!porCao, lados, valores)}>🐶 Cada cão</button>}
          </div>
          <label>📝 O meu critério</label>
          <input value={criterio} onChange={(e) => setCriterio(e.target.value)} placeholder="Ex.: 2 patas fora, espera o OK" />
          <div className="acoes">
            <button type="button" className="botao botao-agility pequeno" onClick={guardar} disabled={aGuardar}>Guardar</button>
            <button type="button" className="botao botao-secundario pequeno" onClick={() => { setAberto(false); setVer(false) }}>Cancelar</button>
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
  const noTunel = (c: Competencia) => [c, ativas.find((p) => p.id === c.pai_id)].some((x) => x && /t[uú]nel/i.test(x.nome))
  const nome = (c: Competencia, titulo = false) => <NomeComNotas c={c} titulo={titulo} comFrente={noTunel(c)} caes={caes} notas={notas[c.id] ?? vazio} aoGuardar={(n) => guardarNotas(c.id, n)} />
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
      <p className="detalhe">Toque num exercício para ver ou escrever o comando 🗣 e o critério 📝.</p>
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
