import { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { SELECAO_TREINO, useCaes, useCompetencias } from '../lib/dados'
import { formatarData } from '../lib/datas'
import type { Competicao, Epoca as TEpoca, Treino } from '../lib/tipos'
import { Carregando, Erro, Vazio, traduzirErro } from '../componentes/Comuns'
import { QuadroPontos, ResumoProva, SELECAO_COMPETICAO, PaisesProvas, contarProvas } from '../componentes/Competicoes'
import { ResumoTreinosDia } from '../componentes/Treinos'
import { juntarTreinosDia } from '../lib/treinosDia'
import { IcVoltar } from '../componentes/Icones'
import { estiloCao, nomeBolinha } from '../componentes/FiltroCaes'

/** Uma época: todas as provas e treinos entre o início e o fim, com os pontos de cada cão. */
export default function Epoca() {
  const { id } = useParams()
  const [params, setParams] = useSearchParams()
  const filtroCao = params.get('cao') ?? ''
  const caes = useCaes()
  const competencias = useCompetencias()
  const [epoca, setEpoca] = useState<TEpoca | null>(null)
  const [provas, setProvas] = useState<Competicao[] | null>(null)
  const [treinos, setTreinos] = useState<Treino[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    let vivo = true
    ;(async () => {
      const { data: e, error } = await supabase.from('epocas').select('*').eq('id', id!).single()
      if (!vivo) return
      if (error || !e) { setErro(traduzirErro(error)); return }
      setEpoca(e as TEpoca)
      const [p, t] = await Promise.all([
        supabase.from('competicoes').select(SELECAO_COMPETICAO).gte('data', e.inicio).lte('data', e.fim).order('data').limit(2000),
        supabase.from('treinos_agility').select(SELECAO_TREINO).gte('data', e.inicio).lte('data', e.fim).order('data', { ascending: false }).limit(3000),
      ])
      if (!vivo) return
      if (p.error || t.error) setErro(traduzirErro(p.error ?? t.error))
      setProvas((p.data as Competicao[]) ?? [])
      setTreinos((t.data as Treino[]) ?? [])
    })()
    return () => { vivo = false }
  }, [id])

  const doCao = <T extends { cao_id: string }>(l: T[] | null) => (l ?? []).filter((x) => !filtroCao || x.cao_id === filtroCao)
  const listaProvas = useMemo(() => doCao(provas), [provas, filtroCao]) // eslint-disable-line react-hooks/exhaustive-deps
  const listaTreinos = useMemo(() => doCao(treinos), [treinos, filtroCao]) // eslint-disable-line react-hooks/exhaustive-deps
  const caoDe = (cid: string) => caes?.find((c) => c.id === cid)

  // Provas: os dias do mesmo fim de semana (e do mesmo cão) juntos
  const eventos = useMemo(() => {
    const g = new Map<string, Competicao[]>()
    for (const p of listaProvas) {
      const k = p.evento_id ? `${p.evento_id}-${p.cao_id}` : p.id
      g.set(k, [...(g.get(k) ?? []), p])
    }
    return [...g.values()].sort((a, b) => b[0].data.localeCompare(a[0].data))
  }, [listaProvas])

  const realizadas = listaProvas.filter((p) => p.estado === 'realizada')
  const contas = contarProvas(realizadas)
  const feitos = listaTreinos.filter((t) => t.estado === 'realizado' && t.categoria !== 'descanso')
  const descansos = listaTreinos.filter((t) => t.categoria === 'descanso').length
  const km = feitos.reduce((s, t) => s + Number(t.km ?? 0), 0)
  const caesComPontos = (caes ?? []).filter((c) => (!filtroCao || c.id === filtroCao) && (c.ativo || realizadas.some((p) => p.cao_id === c.id)))

  if (erro && !epoca) return <div className="pagina"><Erro mensagem={erro} /></div>
  if (!epoca || !provas || !treinos) return <div className="pagina"><Carregando /></div>

  return (
    <div className="pagina tema-provas">
      <Link to="/provas" className="voltar"><IcVoltar tamanho={18} /> Provas</Link>
      <div className="cabecalho-pagina">
        <h1 className="titulo-pagina cor-texto-agility">{epoca.nome}</h1>
        <div className="acoes"><Link to={`/provas/epoca/${epoca.id}/editar`} className="botao botao-secundario">Mudar nome ou datas</Link></div>
      </div>
      <p className="subtitulo">De {formatarData(epoca.inicio)} a {formatarData(epoca.fim)}</p>

      {caes && caes.length > 1 && (
        <div className="chips filtros-caes">
          <button type="button" className={`chip ${!filtroCao ? 'ativo' : ''}`} onClick={() => setParams({}, { replace: true })}>Todos</button>
          {caes.map((c) => (
            <button type="button" key={c.id} className={`chip chip-cao ${filtroCao === c.id ? 'ativo' : ''}`} style={estiloCao(c, filtroCao === c.id)} onClick={() => setParams({ cao: c.id }, { replace: true })}>{nomeBolinha(c, filtroCao === c.id)}</button>
          ))}
        </div>
      )}
      <Erro mensagem={erro} />

      <section className="cartao">
        <h2>Balanço da época</h2>
        <div className="contadores">
          <span><strong>{realizadas.length}</strong> {realizadas.length === 1 ? 'prova feita' : 'provas feitas'}</span>
          <span><strong>{contas.mangas}</strong> {contas.mangas === 1 ? 'manga' : 'mangas'}</span>
          <span><strong>{contas.zerados}</strong> {contas.zerados === 1 ? 'Excelente Zerado' : 'Excelentes Zerados'}</span>
          <span><strong>{contas.excelentes}</strong> {contas.excelentes === 1 ? 'Excelente' : 'Excelentes'}</span>
          <span><strong>{feitos.length}</strong> {feitos.length === 1 ? 'treino feito' : 'treinos feitos'}</span>
          <span><strong>{descansos}</strong> {descansos === 1 ? 'descanso' : 'descansos'}</span>
          {km > 0 && <span><strong>{String(Math.round(km * 10) / 10).replace('.', ',')}</strong> km de trilho</span>}
        </div>
        <PaisesProvas c={contas} />
        <div className="grelha-pontos">
          {caesComPontos.map((c) => (
            <QuadroPontos key={c.id} provas={realizadas.filter((p) => p.cao_id === c.id)} titulo={`Pontos de ${c.nome}`} />
          ))}
        </div>
      </section>

      <section className="secao">
        <h2>Provas</h2>
        {eventos.length === 0 ? <Vazio titulo="Sem provas nesta época" /> : (
          <div className="lista-treinos">{eventos.map((g) => <ResumoProva key={g[0].id} dias={g} cao={caoDe(g[0].cao_id)} mostrarCao={!filtroCao} />)}</div>
        )}
      </section>

      <section className="secao">
        <h2>Treinos</h2>
        {listaTreinos.length === 0 ? <Vazio titulo="Sem treinos nesta época" /> : (
          <div className="lista-treinos">{juntarTreinosDia(listaTreinos).map((ts) => <ResumoTreinosDia key={ts[0].id} ts={ts} cao={caoDe(ts[0].cao_id)} competencias={competencias} mostrarCao={!filtroCao} />)}</div>
        )}
      </section>
    </div>
  )
}
