import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useCaes, useCompetencias } from '../lib/dados'
import { useRegras } from '../lib/regras'
import { hojeISO } from '../lib/datas'
import { anoInteiro, epocaAtual, mesAtual } from '../lib/evolucao'
import type { Epoca } from '../lib/tipos'
import { SECCOES, type Seccao } from '../lib/relatorioSeccoes'
import { Carregando, Erro, Vazio, traduzirErro } from '../componentes/Comuns'
import { IcTransferir, IcVoltar } from '../componentes/Icones'
import { estiloCao, nomeBolinha } from '../componentes/FiltroCaes'

type TipoPeriodo = 'epoca' | 'ano' | 'mes' | 'datas'

/** Perfil › Exportar para PDF: escolher cão, período e o que entra. Um toque cria o PDF. */
export default function Exportar() {
  const caes = useCaes(true)
  const competencias = useCompetencias()
  const regras = useRegras()
  const hoje = hojeISO()
  const [epocas, setEpocas] = useState<Epoca[] | null>(null)
  const [cao, setCao] = useState('')
  const [tipo, setTipo] = useState<TipoPeriodo>('epoca')
  const [ano, setAno] = useState(Number(hoje.slice(0, 4)))
  const [mes, setMes] = useState(hoje.slice(0, 7))
  const [de, setDe] = useState(`${hoje.slice(0, 7)}-01`)
  const [ate, setAte] = useState(hoje)
  const [seccoes, setSeccoes] = useState<Seccao[]>(['resumo', 'agility', 'grids', 'fitness', 'provas'])
  const [aCriar, setACriar] = useState(false)
  const [feito, setFeito] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => { supabase.from('epocas').select('*').then(({ data }) => setEpocas((data as Epoca[]) ?? [])) }, [])

  if (!caes || !epocas) return <div className="pagina estreita"><Cabecalho /><Carregando /></div>
  if (caes.length === 0) return <div className="pagina estreita"><Cabecalho /><Vazio titulo="Ainda não tem cães registados" /></div>

  const epoca = epocaAtual(epocas, hoje)
  const anoHoje = Number(hoje.slice(0, 4))
  const anos = [anoHoje - 2, anoHoje - 1, anoHoje]
  const periodo = tipo === 'epoca' ? epoca : tipo === 'ano' ? anoInteiro(ano) : tipo === 'mes' ? (() => { const m = mesAtual(`${mes}-01`); return { ...m, nome: m.nome[0].toUpperCase() + m.nome.slice(1) } })()
    : { nome: 'Datas escolhidas', inicio: de, fim: ate }
  const escolhidos = cao ? caes.filter((c) => c.id === cao) : caes
  const alternar = (s: Seccao) => setSeccoes((l) => (l.includes(s) ? l.filter((x) => x !== s) : [...l, s]))
  const pode = seccoes.length > 0 && periodo.inicio <= periodo.fim && !aCriar

  async function criar() {
    setErro(null); setFeito(false); setACriar(true)
    try {
      const { exportarPDF } = await import('../lib/relatorio')
      await exportarPDF(escolhidos, periodo, SECCOES.map((s) => s.id).filter((s) => seccoes.includes(s)), competencias, regras)
      setFeito(true)
    } catch (e) {
      setErro(traduzirErro(e))
    } finally {
      setACriar(false)
    }
  }

  return (
    <div className="pagina estreita exportar">
      <Cabecalho />

      <section className="cartao exportar-passo">
        <h2><span className="exportar-num">1</span> Que cão?</h2>
        <div className="chips filtro-evolucao">
          {caes.length > 1 && <button type="button" className={`chip ${!cao ? 'ativo' : ''}`} onClick={() => setCao('')}>{caes.length === 2 ? 'Ambos' : 'Todos'}</button>}
          {caes.map((c) => { const a = cao === c.id || caes.length === 1; return <button type="button" key={c.id} className={`chip chip-cao ${a ? 'ativo' : ''}`} style={estiloCao(c, a)} onClick={() => setCao(c.id)}>{nomeBolinha(c, a)}</button> })}
        </div>
      </section>

      <section className="cartao exportar-passo">
        <h2><span className="exportar-num">2</span> Que período?</h2>
        <div className="chips filtro-evolucao">
          <button type="button" className={`chip ${tipo === 'epoca' ? 'ativo' : ''}`} onClick={() => setTipo('epoca')}>{epoca.nome}</button>
          <button type="button" className={`chip ${tipo === 'ano' ? 'ativo' : ''}`} onClick={() => setTipo('ano')}>Ano</button>
          <button type="button" className={`chip ${tipo === 'mes' ? 'ativo' : ''}`} onClick={() => setTipo('mes')}>Mês</button>
          <button type="button" className={`chip ${tipo === 'datas' ? 'ativo' : ''}`} onClick={() => setTipo('datas')}>Escolher datas</button>
        </div>
        {tipo === 'ano' && (
          <div className="chips escolher-periodo">
            {anos.map((a) => <button key={a} type="button" className={`chip chip-sub ${ano === a ? 'ativo' : ''}`} onClick={() => setAno(a)}>{a}</button>)}
          </div>
        )}
        {tipo === 'mes' && <label className="campo exportar-campo">Mês<input type="month" value={mes} max={hoje.slice(0, 7)} onChange={(e) => e.target.value && setMes(e.target.value)} /></label>}
        {tipo === 'datas' && (
          <div className="exportar-datas">
            <label className="campo">De<input type="date" value={de} onChange={(e) => e.target.value && setDe(e.target.value)} /></label>
            <label className="campo">Até<input type="date" value={ate} onChange={(e) => e.target.value && setAte(e.target.value)} /></label>
          </div>
        )}
      </section>

      <section className="cartao exportar-passo">
        <h2><span className="exportar-num">3</span> O que entra?</h2>
        <div className="exportar-seccoes">
          {SECCOES.map((s) => (
            <label key={s.id} className={`exportar-seccao ${seccoes.includes(s.id) ? 'ativo' : ''}`}>
              <input type="checkbox" checked={seccoes.includes(s.id)} onChange={() => alternar(s.id)} />
              <span><strong>{s.nome}</strong><small>{s.texto}</small></span>
            </label>
          ))}
        </div>
      </section>

      <Erro mensagem={erro} />
      <button className="botao botao-evolucao exportar-botao" disabled={!pode} onClick={criar}>
        <IcTransferir tamanho={20} /> {aCriar ? 'A criar o PDF…' : 'Criar PDF'}
      </button>
      {feito && <p className="exportar-feito" role="status">✓ PDF criado. Está nas Transferências do telemóvel.</p>}
    </div>
  )
}

function Cabecalho() {
  return (
    <>
      <Link to="/" className="voltar"><IcVoltar tamanho={18} /> A Team</Link>
      <h1 className="titulo-pagina cor-texto-evolucao">Exportar para PDF</h1>
    </>
  )
}
