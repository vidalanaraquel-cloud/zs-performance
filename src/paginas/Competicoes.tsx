import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useCaes } from '../lib/dados'
import { hojeISO } from '../lib/datas'
import { porAcontecer, type Competicao, type EstadoCompeticao } from '../lib/tipos'
import { Carregando, Erro, LinkBotao, Vazio, traduzirErro } from '../componentes/Comuns'
import { QuadroPontos, ResumoProva, SELECAO_COMPETICAO, penalizacao } from '../componentes/Competicoes'
import { IcMais } from '../componentes/Icones'
import { SeparadoresAgility } from '../componentes/SeparadoresAgility'
import { formatarData } from '../lib/datas'
import type { Epoca } from '../lib/tipos'

export default function Competicoes() {
  const [params, setParams] = useSearchParams()
  const filtroCao = params.get('cao') ?? ''
  const caes = useCaes()
  const [provas, setProvas] = useState<Competicao[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [epocas, setEpocas] = useState<Epoca[] | null>(null)
  const hoje = hojeISO()

  useEffect(() => {
    supabase.from('epocas').select('*').order('inicio', { ascending: false }).then(({ data }) => setEpocas((data as Epoca[]) ?? []))
  }, [])

  useEffect(() => {
    supabase.from('competicoes').select(SELECAO_COMPETICAO).order('data', { ascending: false }).limit(2000).then(({ data, error }) => {
      if (error) setErro(traduzirErro(error))
      setProvas((data as Competicao[]) ?? [])
    })
  }, [])

  const lista = useMemo(() => (provas ?? []).filter((p) => !filtroCao || p.cao_id === filtroCao), [provas, filtroCao])
  // Cada prova (com todas as suas datas) fica numa só secção
  const eventos = agrupar(lista).map((g) => [...g].sort((a, b) => a.data.localeCompare(b.data)))
  const porRegistar = eventos.filter((g) => g.some((d) => porAcontecer(d.estado) && d.data < hoje))
  const proximas = eventos.filter((g) => !porRegistar.includes(g) && g.some((d) => porAcontecer(d.estado))).sort((a, b) => a[0].data.localeCompare(b[0].data))
  const anteriores = eventos.filter((g) => !porRegistar.includes(g) && !proximas.includes(g)).sort((a, b) => b[b.length - 1].data.localeCompare(a[a.length - 1].data))

  // Pequeno balanço do ano (base para a etapa Evolução)
  const ano = hoje.slice(0, 4)
  const doAno = lista.filter((p) => p.estado === 'realizada' && p.data.startsWith(ano))
  const mangas = doAno.flatMap((p) => p.competicao_mangas ?? [])
  const limpas = mangas.filter((m) => !m.eliminado && penalizacao(m) === 0).length
  const excelentes = mangas.filter((m) => m.qualificacao?.startsWith('excelente')).length
  const eliminados = mangas.filter((m) => m.eliminado).length
  // Um toque no visto: inscrita (ou volta a planeada), em todos os dias do evento ainda por acontecer
  async function alternarInscrita(dias: Competicao[]) {
    const alvo = dias.filter((d) => porAcontecer(d.estado))
    const novo: EstadoCompeticao = alvo.every((d) => d.estado === 'inscrita') ? 'planeada' : 'inscrita'
    const ids = alvo.map((d) => d.id)
    const { error } = await supabase.from('competicoes').update({ estado: novo }).in('id', ids)
    if (error) return setErro(traduzirErro(error))
    setProvas((ps) => (ps ?? []).map((x) => (ids.includes(x.id) ? { ...x, estado: novo } : x)))
  }
  /** Junta os dias do mesmo evento (o mesmo fim de semana de provas) e o mesmo cão. */
  function agrupar(l: Competicao[]): Competicao[][] {
    const grupos = new Map<string, Competicao[]>()
    for (const p of l) {
      const chave = p.evento_id ? `${p.evento_id}-${p.cao_id}` : p.id
      grupos.set(chave, [...(grupos.get(chave) ?? []), p])
    }
    return [...grupos.values()]
  }
  function Grupo({ dias }: { dias: Competicao[] }) {
    const inscrita = dias.every((d) => d.estado === 'inscrita')
    return (
      <div className="grupo-prova">
        <button type="button" className={`visto ${inscrita ? 'feito' : ''}`} aria-pressed={inscrita} onClick={() => alternarInscrita(dias)}
          title={inscrita ? 'Inscrita (toque para desfazer)' : 'Toque quando se inscrever'}>
          <span className="visto-caixa">{inscrita ? '✓' : ''}</span>
          <span className="visto-texto">{inscrita ? 'Inscrita' : 'Inscrever'}</span>
        </button>
        <div className="grupo-dias"><ResumoProva dias={dias} cao={caoDe(dias[0].cao_id)} mostrarCao={!filtroCao} /></div>
      </div>
    )
  }
  const caoDe = (id: string) => caes?.find((c) => c.id === id)
  const novaLigacao = `/agility/competicao/nova${filtroCao ? `?cao=${filtroCao}` : ''}`

  return (
    <div className="pagina">
      <div className="cabecalho-pagina">
        <h1 className="titulo-pagina cor-texto-agility">Agility</h1>
        <div className="acoes">
          <LinkBotao para={novaLigacao}><IcMais tamanho={18} /> Nova prova</LinkBotao>
        </div>
      </div>

      <SeparadoresAgility atual="competicoes" cao={filtroCao} />

      {caes && caes.length > 1 && (
        <div className="chips filtros-caes">
          <button type="button" className={`chip ${!filtroCao ? 'ativo' : ''}`} onClick={() => setParams({}, { replace: true })}>Todos</button>
          {caes.map((c) => (
            <button type="button" key={c.id} className={`chip ${filtroCao === c.id ? 'ativo' : ''}`} onClick={() => setParams({ cao: c.id }, { replace: true })}>{c.nome}</button>
          ))}
        </div>
      )}

      <Erro mensagem={erro} />
      {!provas ? <Carregando /> : (
        <>
          {doAno.length > 0 && (
            <section className="cartao">
              <h2>Em {ano}</h2>
              <div className="contadores">
                <span><strong>{doAno.length}</strong> {doAno.length === 1 ? 'prova' : 'provas'}</span>
                <span><strong>{mangas.length}</strong> {mangas.length === 1 ? 'manga' : 'mangas'}</span>
                <span><strong>{limpas}</strong> {limpas === 1 ? 'limpa' : 'limpas'}</span>
                <span><strong>{excelentes}</strong> {excelentes === 1 ? 'Excelente' : 'Excelentes'}</span>
                <span><strong>{eliminados}</strong> {eliminados === 1 ? 'eliminação' : 'eliminações'}</span>
              </div>
            </section>
          )}

          {caes && lista.some((p) => p.estado === 'realizada') && (
            <section className="cartao">
              <h2>Pontos (todas as provas)</h2>
              <div className="grelha-pontos">
                {caes.filter((c) => (!filtroCao || c.id === filtroCao) && lista.some((p) => p.cao_id === c.id && p.estado === 'realizada')).map((c) => (
                  <QuadroPontos key={c.id} provas={lista.filter((p) => p.cao_id === c.id)} titulo={c.nome} />
                ))}
              </div>
              <p className="detalhe">Para ver só os pontos de uma época, abra a época no fim desta página.</p>
            </section>
          )}

          {porRegistar.length > 0 && (
            <section className="secao">
              <h2>Por registar</h2>
              <p className="detalhe">Toque na prova para pôr os resultados de cada data, ou dizer que foi cancelada ou que não foi.</p>
              <div className="lista-treinos">{porRegistar.map((g) => <ResumoProva key={g[0].id} dias={g} cao={caoDe(g[0].cao_id)} mostrarCao={!filtroCao} />)}</div>
            </section>
          )}

          <section className="secao">
            <h2>Próximas provas</h2>
            {proximas.length === 0 ? <Vazio titulo="Sem provas marcadas" texto="Ponha aqui todas as provas que pretende fazer (por exemplo, o calendário do ano). Quando se inscrever, toque no visto ao lado da prova." acao={<LinkBotao para={novaLigacao}><IcMais tamanho={18} /> Marcar prova</LinkBotao>} /> : (
              <div className="lista-treinos">{proximas.map((g) => <Grupo key={g[0].id} dias={g} />)}</div>
            )}
          </section>

          <section className="secao">
            <h2>Provas anteriores</h2>
            {anteriores.length === 0 ? <Vazio titulo="Ainda sem provas registadas" /> : (
              <div className="lista-treinos">{anteriores.map((g) => <ResumoProva key={g[0].id} dias={g} cao={caoDe(g[0].cao_id)} mostrarCao={!filtroCao} />)}</div>
            )}
          </section>

          {epocas && (
            <section className="secao">
              <h2>Épocas</h2>
              <p className="detalhe">Cada época junta todas as provas e treinos desse período, com os pontos de cada cão.</p>
              <div className="separadores-epocas">
                {epocas.map((e) => {
                  const atual = e.inicio <= hoje && hoje <= e.fim
                  return (
                    <Link key={e.id} to={`/agility/epoca/${e.id}${filtroCao ? `?cao=${filtroCao}` : ''}`} className={`separador-epoca ${atual ? 'atual' : ''}`}>
                      <strong>{e.nome}</strong>
                      <span className="detalhe">{formatarData(e.inicio)} a {formatarData(e.fim)}{atual ? ' · atual' : ''}</span>
                    </Link>
                  )
                })}
                <Link to="/agility/epoca/nova" className="separador-epoca nova"><IcMais tamanho={18} /> Nova época</Link>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  )
}
