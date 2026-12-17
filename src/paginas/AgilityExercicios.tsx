import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useCaes, useCompetencias } from '../lib/dados'
import { hojeISO } from '../lib/datas'
import { diasEntre, haQuanto } from '../lib/evolucao'
import type { Cao, Competencia } from '../lib/tipos'
import { Carregando, Vazio } from '../componentes/Comuns'
import { FiltroCaes, useFiltroCao } from '../componentes/FiltroCaes'
import { IcVoltar } from '../componentes/Icones'

/**
 * Lista dos exercícios de Agility, só para consultar (pedido da Ana, 17/12): igual às fichas do Fitness,
 * para ver o que pode treinar sem ter de fingir que está a registar um treino.
 * Lê a mesma árvore de escolhas do registo (competencias): o que se acrescentar lá aparece aqui sozinho.
 * Em cada linha, quando foi a última vez que cada cão treinou isso (ela própria ou uma sub-escolha).
 */

type Ultimas = Map<string, Map<string, string>> // competencia_id → cão → última data

function useUltimas(): Ultimas | null {
  const [res, setRes] = useState<Ultimas | null>(null)
  useEffect(() => {
    supabase.from('treinos_agility').select('cao_id, data, treino_competencias(competencia_id)')
      .eq('estado', 'realizado').eq('categoria', 'treino').lte('data', hojeISO()).order('data', { ascending: false }).limit(2000)
      .then(({ data }) => {
        const m: Ultimas = new Map()
        for (const t of (data ?? []) as { cao_id: string; data: string; treino_competencias: { competencia_id: string }[] | null }[]) {
          for (const tc of t.treino_competencias ?? []) {
            const porCao = m.get(tc.competencia_id) ?? new Map<string, string>()
            if (!porCao.has(t.cao_id)) porCao.set(t.cao_id, t.data)
            m.set(tc.competencia_id, porCao)
          }
        }
        setRes(m)
      })
  }, [])
  return res
}

export default function AgilityExercicios() {
  const todas = useCompetencias()
  const caes = useCaes(true)
  const ultimas = useUltimas()
  const [filtro, setFiltro] = useFiltroCao()
  if (!caes || todas.length === 0) return <div className="pagina estreita"><Carregando /></div>

  const ativas = todas.filter((c) => c.ativa)
  const filhos = (id: string) => ativas.filter((c) => c.pai_id === id)
  const raizes = ativas.filter((c) => !c.pai_id)
  const tecnica = raizes.find((r) => /t[eé]cnica/i.test(r.nome))
  // Secções: cada parte da Técnica (Salto, Passarela…) e, no fim, as outras escolhas (Mini Sequência, Pista completa…)
  const grupos = tecnica ? filhos(tecnica.id) : []
  const outras = raizes.filter((r) => r !== tecnica)
  const caesVer = caes.filter((c) => !filtro || c.id === filtro)
  const hoje = hojeISO()
  const irPara = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  /** Última data de cada cão nesta escolha ou em qualquer sub-escolha. */
  function ultimaDe(id: string, cao: string): string | null {
    let melhor = ultimas?.get(id)?.get(cao) ?? null
    for (const f of filhos(id)) { const d = ultimaDe(f.id, cao); if (d && (!melhor || d > melhor)) melhor = d }
    return melhor
  }

  function Quando({ id }: { id: string }) {
    if (!ultimas) return null
    return (
      <span className="ex-ag-quando">
        {caesVer.map((c: Cao) => {
          const d = ultimaDe(id, c.id)
          return <span key={c.id} className={d ? '' : 'nunca'}><b style={{ color: c.cor_calendario }}>{c.nome}</b> {d ? haQuanto(diasEntre(d, hoje)) : 'nunca'}</span>
        })}
      </span>
    )
  }

  function Item({ c, nivel }: { c: Competencia; nivel: number }) {
    const sub = filhos(c.id)
    return (
      <li className={`ex-ag-item nivel-${Math.min(nivel, 3)}`}>
        <span className="ex-ag-nome">{c.nome}{c.com_texto && <small> · com nota</small>}</span>
        <Quando id={c.id} />
        {sub.length > 0 && <ul>{sub.map((s) => <Item key={s.id} c={s} nivel={nivel + 1} />)}</ul>}
      </li>
    )
  }

  return (
    <div className="pagina estreita">
      <Link to="/agility" className="voltar"><IcVoltar tamanho={18} /> Agility</Link>
      <h1 className="titulo-pagina cor-texto-agility">Fichas dos exercícios</h1>
      <FiltroCaes caes={caes} atual={filtro} aoMudar={setFiltro} />
      {ativas.length === 0 ? <Vazio titulo="Ainda sem exercícios" /> : (
        <>
          <nav className="ex-ag-atalhos" aria-label="Ir para">
            {grupos.map((g) => <button key={g.id} type="button" onClick={() => irPara(`ex-${g.id}`)}>{g.nome}</button>)}
            {outras.length > 0 && <button type="button" onClick={() => irPara('ex-outros')}>Outros</button>}
            <Link to="/agility/grids/fichas" className="grids">Grids</Link>
          </nav>
          {grupos.map((g) => (
            <section key={g.id} id={`ex-${g.id}`} className="cartao ex-ag-grupo">
              <h2>{g.nome}</h2>
              <Quando id={g.id} />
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
