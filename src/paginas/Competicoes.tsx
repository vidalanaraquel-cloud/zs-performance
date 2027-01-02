import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useCaes } from '../lib/dados'
import { hojeISO } from '../lib/datas'
import { naoAconteceu, porAcontecer, type Competicao, type EstadoCompeticao } from '../lib/tipos'
import { Carregando, Erro, LinkBotao, Vazio, traduzirErro } from '../componentes/Comuns'
import { ResultadosEpoca, ResumoProva, SELECAO_COMPETICAO } from '../componentes/Competicoes'
import { epocaAtual } from '../lib/evolucao'
import { IcMais } from '../componentes/Icones'
import { formatarData } from '../lib/datas'
import type { Epoca } from '../lib/tipos'
import { estiloCao, nomeBolinha } from '../componentes/FiltroCaes'

export default function Competicoes() {
  const [params, setParams] = useSearchParams()
  const filtroCao = params.get('cao') ?? ''
  const caes = useCaes()
  const [provas, setProvas] = useState<Competicao[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [epocas, setEpocas] = useState<Epoca[] | null>(null)
  const hoje = hojeISO()
  const [verTodasProximas, setVerTodasProximas] = useState(false)
  const [verTodasAnteriores, setVerTodasAnteriores] = useState(false)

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
  // Provas futuras ficam nas próximas mesmo marcadas "Não vou" (só passam a anteriores quando a data passar)
  const proximas = eventos.filter((g) => !porRegistar.includes(g) && g.some((d) => porAcontecer(d.estado) || d.data >= hoje)).sort((a, b) => a[0].data.localeCompare(b[0].data))
  const anteriores = eventos.filter((g) => !porRegistar.includes(g) && !proximas.includes(g)).sort((a, b) => b[b.length - 1].data.localeCompare(a[a.length - 1].data))

  // Um toque no visto: inscrita (ou volta a planeada), em todos os dias do evento ainda por acontecer
  async function alternarInscrita(dias: Competicao[]) {
    const alvo = dias.filter((d) => porAcontecer(d.estado))
    const novo: EstadoCompeticao = alvo.every((d) => d.estado === 'inscrita') ? 'planeada' : 'inscrita'
    const ids = alvo.map((d) => d.id)
    const { error } = await supabase.from('competicoes').update({ estado: novo }).in('id', ids)
    if (error) return setErro(traduzirErro(error))
    setProvas((ps) => (ps ?? []).map((x) => (ids.includes(x.id) ? { ...x, estado: novo } : x)))
  }
  async function alternarImportante(dias: Competicao[]) {
    const novo = !dias.some((d) => d.importante)
    const ids = dias.map((d) => d.id)
    setProvas((ps) => (ps ?? []).map((x) => (ids.includes(x.id) ? { ...x, importante: novo } : x)))
    const { error } = await supabase.from('competicoes').update({ importante: novo }).in('id', ids)
    if (error) setErro(traduzirErro(error))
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
    // Conta como inscrita se está inscrita nos dias em que vai (os dias "Não vou" ou cancelados não contam)
    const vai = dias.filter((d) => !naoAconteceu(d.estado))
    const importante = dias.some((d) => d.importante)
    const inscrita = vai.length > 0 && vai.every((d) => d.estado === 'inscrita' || d.estado === 'realizada') && vai.some((d) => d.estado === 'inscrita')
    return (
      <div className="grupo-prova">
        {vai.length === 0 ? (
          // "Não vou" em todos os dias: sem visto para inscrever (fica o espaço para alinhar)
          <span className="visto" aria-hidden="true" style={{ visibility: 'hidden' }}><span className="visto-caixa" /><span className="visto-texto">Inscrever</span></span>
        ) : (
        <button type="button" className={`visto ${inscrita ? 'feito' : ''}`} aria-pressed={inscrita} onClick={() => alternarInscrita(dias)}
          title={inscrita ? 'Inscrita (toque para desfazer)' : 'Toque quando se inscrever'}>
          <span className="visto-caixa">{inscrita ? '✓' : ''}</span>
          <span className="visto-texto">{inscrita ? 'Inscrita' : 'Inscrever'}</span>
        </button>
        )}
        <div className="grupo-dias">
          <ResumoProva dias={dias} cao={caoDe(dias[0].cao_id)} mostrarCao={!filtroCao} mostrarEstrela={false} />
          <button type="button" className={`prova-estrela ${importante ? 'ativa' : ''}`} aria-pressed={importante} onClick={() => alternarImportante(dias)}
            aria-label={importante ? 'Tirar a estrela' : 'Marcar como importante'} title={importante ? 'Importante (toque para tirar)' : 'Toque se vai mesmo fazer ou é muito importante'}>{importante ? '★' : '☆'}</button>
        </div>
      </div>
    )
  }
  const caoDe = (id: string) => caes?.find((c) => c.id === id)
  const novaLigacao = `/provas/nova${filtroCao ? `?cao=${filtroCao}` : ''}`

  return (
    <div className="pagina tema-provas">
      <div className="cabecalho-pagina">
        <h1 className="titulo-pagina cor-texto-provas">Provas</h1>
        <div className="acoes">
          <LinkBotao para={novaLigacao}><IcMais tamanho={18} /> Nova prova</LinkBotao>
          <LinkBotao para="/provas/kit" cor="secundario">Kit de prova</LinkBotao>
        </div>
      </div>


      {caes && caes.length > 1 && (
        <div className="chips filtros-caes">
          <button type="button" className={`chip ${!filtroCao ? 'ativo' : ''}`} onClick={() => setParams({}, { replace: true })}>Todos</button>
          {caes.map((c) => (
            <button type="button" key={c.id} className={`chip chip-cao ${filtroCao === c.id ? 'ativo' : ''}`} style={estiloCao(c, filtroCao === c.id)} onClick={() => setParams({ cao: c.id }, { replace: true })}>{nomeBolinha(c, filtroCao === c.id)}</button>
          ))}
        </div>
      )}

      <Erro mensagem={erro} />
      {!provas ? <Carregando /> : (
        <>
          {caes && <ResultadosEpoca caes={caes.filter((c) => !filtroCao || c.id === filtroCao)} provas={lista} epoca={epocaAtual(epocas ?? [], hoje)} />}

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
              <div className="lista-treinos">
                {(verTodasProximas ? proximas : proximas.slice(0, 4)).map((g) => <Grupo key={g[0].id} dias={g} />)}
                {!verTodasProximas && proximas.length > 4 && <button type="button" className="botao botao-secundario" onClick={() => setVerTodasProximas(true)}>Ver mais ({proximas.length - 4})</button>}
              </div>
            )}
          </section>

          <section className="secao">
            <h2>Provas anteriores</h2>
            {anteriores.length === 0 ? <Vazio titulo="Ainda sem provas registadas" /> : (
              <div className="lista-treinos">
                {(verTodasAnteriores ? anteriores : anteriores.slice(0, 4)).map((g) => <ResumoProva key={g[0].id} dias={g} cao={caoDe(g[0].cao_id)} mostrarCao={!filtroCao} />)}
                {!verTodasAnteriores && anteriores.length > 4 && <button type="button" className="botao botao-secundario" onClick={() => setVerTodasAnteriores(true)}>Ver mais ({anteriores.length - 4})</button>}
              </div>
            )}
          </section>

          {epocas && (
            <section className="secao">
              <h2>Épocas</h2>
              <div className="separadores-epocas">
                {epocas.map((e) => {
                  const atual = e.inicio <= hoje && hoje <= e.fim
                  return (
                    <Link key={e.id} to={`/provas/epoca/${e.id}${filtroCao ? `?cao=${filtroCao}` : ''}`} className={`separador-epoca ${atual ? 'atual' : ''}`}>
                      <strong>{e.nome}</strong>
                      <span className="detalhe">{formatarData(e.inicio)} a {formatarData(e.fim)}{atual ? ' · atual' : ''}</span>
                    </Link>
                  )
                })}
                <Link to="/provas/epoca/nova" className="separador-epoca nova"><IcMais tamanho={18} /> Nova época</Link>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  )
}
