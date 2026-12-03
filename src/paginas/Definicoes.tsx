import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import type { Competencia } from '../lib/tipos'
import { Carregando, Erro, traduzirErro } from '../componentes/Comuns'
import { IcBaixo, IcCima } from '../componentes/Icones'

function LinhaCompetencia({ c, primeira, ultima, aoMudar, aoMover }: { c: Competencia; primeira: boolean; ultima: boolean; aoMudar: (c: Competencia, dados: Partial<Competencia>) => void; aoMover: (c: Competencia, dir: -1 | 1) => void }) {
  const [nome, setNome] = useState(c.nome)
  useEffect(() => setNome(c.nome), [c.nome])
  return (
    <li className={`linha-competencia ${c.ativa ? '' : 'inativa'}`}>
      <div className="ordem">
        <button className="botao-icone" disabled={primeira} onClick={() => aoMover(c, -1)} aria-label="Subir"><IcCima tamanho={18} /></button>
        <button className="botao-icone" disabled={ultima} onClick={() => aoMover(c, 1)} aria-label="Descer"><IcBaixo tamanho={18} /></button>
      </div>
      <input value={nome} aria-label="Nome da competência" onChange={(e) => setNome(e.target.value)}
        onBlur={() => { const n = nome.trim(); if (n && n !== c.nome) aoMudar(c, { nome: n }); else setNome(c.nome) }}
        onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} />
      <label className="interruptor">
        <input type="checkbox" checked={c.ativa} onChange={(e) => aoMudar(c, { ativa: e.target.checked })} />
        <span>{c.ativa ? 'Ativa' : 'Inativa'}</span>
      </label>
    </li>
  )
}

function NovaSub({ aoAcrescentar }: { aoAcrescentar: (nome: string) => Promise<boolean> }) {
  const [nome, setNome] = useState('')
  return (
    <form className="acrescentar" onSubmit={async (e) => { e.preventDefault(); if (await aoAcrescentar(nome)) setNome('') }}>
      <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nova sub-escolha" aria-label="Nova sub-escolha" />
      <button className="botao botao-agility" disabled={!nome.trim()}>Acrescentar</button>
    </form>
  )
}

export default function Definicoes() {
  const { utilizador } = useAuth()
  const [lista, setLista] = useState<Competencia[] | null>(null)
  const [nova, setNova] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [guardado, setGuardado] = useState(false)

  function carregar() {
    supabase.from('competencias').select('id,nome,ordem,ativa,pai_id').order('ordem').order('criado_em').then(({ data, error }) => {
      if (error) setErro(traduzirErro(error))
      setLista(data ?? [])
    })
  }
  useEffect(carregar, [])

  function confirmar() {
    setGuardado(true)
    window.setTimeout(() => setGuardado(false), 1500)
  }

  async function mudar(c: Competencia, dados: Partial<Competencia>) {
    setErro(null)
    const { error } = await supabase.from('competencias').update(dados).eq('id', c.id)
    if (error) return setErro(traduzirErro(error))
    setLista((l) => l!.map((x) => (x.id === c.id ? { ...x, ...dados } : x)))
    confirmar()
  }

  async function mover(c: Competencia, dir: -1 | 1) {
    if (!lista) return
    const grupo = lista.filter((x) => x.pai_id === c.pai_id)
    const i = grupo.findIndex((x) => x.id === c.id)
    const j = i + dir
    const nova = [...grupo]
    ;[nova[i], nova[j]] = [nova[j], nova[i]]
    const renumerada = nova.map((x, k) => ({ ...x, ordem: k + 1 }))
    setLista([...lista.filter((x) => x.pai_id !== c.pai_id), ...renumerada])
    const mudadas = renumerada.filter((x) => grupo.find((y) => y.id === x.id)?.ordem !== x.ordem)
    const res = await Promise.all(mudadas.map((x) => supabase.from('competencias').update({ ordem: x.ordem }).eq('id', x.id)))
    const falha = res.find((r) => r.error)
    if (falha) { setErro(traduzirErro(falha.error)); carregar() } else confirmar()
  }

  async function acrescentar(nome: string, pai_id: string | null): Promise<boolean> {
    nome = nome.trim()
    if (!nome) return false
    const ordem = Math.max(0, ...(lista ?? []).filter((c) => c.pai_id === pai_id).map((c) => c.ordem)) + 1
    const { error } = await supabase.from('competencias').insert({ nome, ordem, pai_id })
    if (error) { setErro(traduzirErro(error)); return false }
    carregar()
    confirmar()
    return true
  }

  async function acrescentarPrincipal(e: FormEvent) {
    e.preventDefault()
    if (await acrescentar(nova, null)) setNova('')
  }

  const ordenar = (a: Competencia, b: Competencia) => a.ordem - b.ordem
  const principais = (lista ?? []).filter((c) => !c.pai_id).sort(ordenar)
  const comSub = principais.filter((p) => (lista ?? []).some((c) => c.pai_id === p.id))

  return (
    <div className="pagina estreita">
      <h1 className="titulo-pagina">Definições</h1>

      <section className="cartao secao-cartao">
        <h2>A minha conta</h2>
        <p className="detalhe">Sessão iniciada como <strong>{utilizador?.email}</strong></p>
        <button className="botao botao-secundario" onClick={() => supabase.auth.signOut()}>Terminar sessão</button>
      </section>

      <section className="cartao secao-cartao">
        <div className="cabecalho-secao">
          <h2>Competências de Agility</h2>
          {guardado && <span className="guardado" role="status">✓ Guardado</span>}
        </div>
        <p className="detalhe">Mude o nome (clique no texto), a ordem (setas) ou desative as que não usa. As desativadas deixam de aparecer nos formulários, mas o histórico mantém-se.</p>
        <Erro mensagem={erro} />
        {!lista ? <Carregando /> : (
          <ul className="lista-competencias">
            {principais.map((c, i) => (
              <LinhaCompetencia key={c.id} c={c} primeira={i === 0} ultima={i === principais.length - 1} aoMudar={mudar} aoMover={mover} />
            ))}
          </ul>
        )}
        <form className="acrescentar" onSubmit={acrescentarPrincipal}>
          <input value={nova} onChange={(e) => setNova(e.target.value)} placeholder="Nova competência" aria-label="Nova competência" />
          <button className="botao botao-agility" disabled={!nova.trim()}>Acrescentar</button>
        </form>
      </section>

      {comSub.map((p) => {
        const subs = (lista ?? []).filter((c) => c.pai_id === p.id).sort(ordenar)
        return (
          <section key={p.id} className="cartao secao-cartao">
            <h2>Sub-escolhas de {p.nome}</h2>
            <p className="detalhe">Aparecem no treino quando escolhe {p.nome}, cada uma com as suas estrelas.</p>
            <ul className="lista-competencias">
              {subs.map((c, i) => (
                <LinhaCompetencia key={c.id} c={c} primeira={i === 0} ultima={i === subs.length - 1} aoMudar={mudar} aoMover={mover} />
              ))}
            </ul>
            <NovaSub aoAcrescentar={(nome) => acrescentar(nome, p.id)} />
          </section>
        )
      })}
    </div>
  )
}
