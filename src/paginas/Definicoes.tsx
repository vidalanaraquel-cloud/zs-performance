import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { ordenarCompetencias } from '../lib/dados'
import type { Competencia } from '../lib/tipos'
import { Carregando, Erro, traduzirErro } from '../componentes/Comuns'
import { IcBaixo, IcCima, IcMais } from '../componentes/Icones'

type Acoes = {
  mudar: (c: Competencia, dados: Partial<Competencia>) => void
  mover: (c: Competencia, dir: -1 | 1) => void
  acrescentar: (nome: string, pai_id: string | null) => Promise<boolean>
}

function NovaOpcao({ pai_id, rotulo, aoFechar, acrescentar }: { pai_id: string | null; rotulo: string; aoFechar?: () => void; acrescentar: Acoes['acrescentar'] }) {
  const [nome, setNome] = useState('')
  return (
    <form className="acrescentar" onSubmit={async (e) => { e.preventDefault(); if (await acrescentar(nome, pai_id)) { setNome(''); aoFechar?.() } }}>
      <input autoFocus={Boolean(aoFechar)} value={nome} onChange={(e) => setNome(e.target.value)} placeholder={rotulo} aria-label={rotulo} />
      <button className="botao botao-agility" disabled={!nome.trim()}>Acrescentar</button>
      {aoFechar && <button type="button" className="botao botao-secundario" onClick={aoFechar}>Cancelar</button>}
    </form>
  )
}

/** Uma opção e, por baixo, as suas sub-opções (balões dentro de balões). */
function Ramo({ c, lista, primeira, ultima, acoes }: { c: Competencia; lista: Competencia[]; primeira: boolean; ultima: boolean; acoes: Acoes }) {
  const [nome, setNome] = useState(c.nome)
  const [aAcrescentar, setAAcrescentar] = useState(false)
  useEffect(() => setNome(c.nome), [c.nome])
  const filhos = lista.filter((x) => x.pai_id === c.id)
  return (
    <li className="ramo">
      <div className={`linha-competencia ${c.ativa ? '' : 'inativa'}`}>
        <div className="ordem">
          <button className="botao-icone" disabled={primeira} onClick={() => acoes.mover(c, -1)} aria-label="Subir"><IcCima tamanho={18} /></button>
          <button className="botao-icone" disabled={ultima} onClick={() => acoes.mover(c, 1)} aria-label="Descer"><IcBaixo tamanho={18} /></button>
        </div>
        <input value={nome} aria-label="Nome da opção" onChange={(e) => setNome(e.target.value)}
          onBlur={() => { const n = nome.trim(); if (n && n !== c.nome) acoes.mudar(c, { nome: n }); else setNome(c.nome) }}
          onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} />
        <button className="botao-icone" aria-label={`Acrescentar dentro de ${c.nome}`} title="Acrescentar uma opção dentro desta" onClick={() => setAAcrescentar(true)}><IcMais tamanho={18} /></button>
      </div>
      <div className="ramo-opcoes">
        <label className="interruptor"><input type="checkbox" checked={c.ativa} onChange={(e) => acoes.mudar(c, { ativa: e.target.checked })} /> <span>Ativa</span></label>
        <label className="interruptor"><input type="checkbox" checked={c.com_texto} onChange={(e) => acoes.mudar(c, { com_texto: e.target.checked })} /> <span>Linha para escrever</span></label>
      </div>
      {(filhos.length > 0 || aAcrescentar) && (
        <ul className="lista-competencias sub">
          {filhos.map((f, i) => <Ramo key={f.id} c={f} lista={lista} primeira={i === 0} ultima={i === filhos.length - 1} acoes={acoes} />)}
          {aAcrescentar && <li><NovaOpcao pai_id={c.id} rotulo={`Nova opção dentro de ${c.nome}`} aoFechar={() => setAAcrescentar(false)} acrescentar={acoes.acrescentar} /></li>}
        </ul>
      )}
    </li>
  )
}

export default function Definicoes() {
  const { utilizador } = useAuth()
  const [lista, setLista] = useState<Competencia[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [guardado, setGuardado] = useState(false)

  function carregar() {
    supabase.from('competencias').select('id,nome,ordem,ativa,pai_id,com_texto').order('ordem').order('criado_em').then(({ data, error }) => {
      if (error) setErro(traduzirErro(error))
      setLista(ordenarCompetencias(data ?? []))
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
    const grupo = lista.filter((x) => x.pai_id === c.pai_id).sort((a, b) => a.ordem - b.ordem)
    const i = grupo.findIndex((x) => x.id === c.id)
    const j = i + dir
    if (j < 0 || j >= grupo.length) return
    const nova = [...grupo]
    ;[nova[i], nova[j]] = [nova[j], nova[i]]
    const renumerada = nova.map((x, k) => ({ ...x, ordem: k + 1 }))
    setLista(ordenarCompetencias([...lista.filter((x) => x.pai_id !== c.pai_id), ...renumerada]))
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

  const acoes: Acoes = { mudar, mover, acrescentar }
  const raizes = (lista ?? []).filter((c) => !c.pai_id && c.ativa)
  const antigas = (lista ?? []).filter((c) => !c.pai_id && !c.ativa)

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
          <h2>Escolhas do treino de Agility</h2>
          {guardado && <span className="guardado" role="status">✓ Guardado</span>}
        </div>
        <p className="detalhe">
          São os balões que aparecem no plano da sessão. Para mudar um nome, toque no texto. As setas mudam a ordem.
          O <strong>+</strong> acrescenta uma opção dentro de outra (ex.: dentro de Passarela). Uma opção desativada deixa de aparecer, mas os treinos antigos mantêm-se.
        </p>
        <Erro mensagem={erro} />
        {!lista ? <Carregando /> : (
          <ul className="lista-competencias">
            {raizes.map((c, i) => <Ramo key={c.id} c={c} lista={lista} primeira={i === 0} ultima={i === raizes.length - 1} acoes={acoes} />)}
          </ul>
        )}
        <NovaOpcao pai_id={null} rotulo="Novo tipo de treino" acrescentar={acrescentar} />
        {lista && antigas.length > 0 && (
          <details className="antigas">
            <summary>Opções desativadas ({antigas.length})</summary>
            <p className="detalhe">Não aparecem nos treinos. Para voltar a usar uma, marque "Ativa".</p>
            <ul className="lista-competencias">
              {antigas.map((c, i) => <Ramo key={c.id} c={c} lista={lista} primeira={i === 0} ultima={i === antigas.length - 1} acoes={acoes} />)}
            </ul>
          </details>
        )}
      </section>
    </div>
  )
}
