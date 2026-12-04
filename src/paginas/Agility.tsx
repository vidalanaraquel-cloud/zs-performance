import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import type { Cao, Competicao, Epoca, Treino } from '../lib/tipos'
import { SELECAO_TREINO, useCompetencias } from '../lib/dados'
import { formatarData, hojeISO, semanaAtual } from '../lib/datas'
import { Carregando, LinkBotao, Vazio } from '../componentes/Comuns'
import { ResumoTreino } from '../componentes/Treinos'
import { ResumoCompeticao, SELECAO_COMPETICAO } from '../componentes/Competicoes'
import { FiltroCaes, useFiltroCao } from '../componentes/FiltroCaes'
import { IcDiario, IcMais, IcTrofeu } from '../componentes/Icones'

export default function Agility() {
  const [caes, setCaes] = useState<Cao[] | null>(null)
  const [epocas, setEpocas] = useState<Epoca[] | null>(null)
  const [semanaT, setSemanaT] = useState<Treino[] | null>(null)
  const [recentes, setRecentes] = useState<Treino[] | null>(null)
  const [proximas, setProximas] = useState<Competicao[] | null>(null)
  const [filtro, setFiltro] = useFiltroCao()
  const competencias = useCompetencias()
  const hoje = hojeISO()
  const semana = semanaAtual()
  const inicioSemana = semana[0].iso
  const fimSemana = semana[6].iso

  useEffect(() => {
    supabase.from('caes').select('*').eq('ativo', true).order('criado_em').then(({ data }) => setCaes(data ?? []))
    supabase.from('epocas').select('*').order('inicio', { ascending: false }).then(({ data }) => setEpocas((data as Epoca[]) ?? []))
    supabase.from('treinos_agility').select(SELECAO_TREINO).gte('data', inicioSemana).lte('data', fimSemana).order('data').order('criado_em')
      .then(({ data }) => setSemanaT((data as Treino[]) ?? []))
    supabase.from('competicoes').select(SELECAO_COMPETICAO).in('estado', ['planeada', 'inscrita']).gte('data', hojeISO()).order('data').limit(20)
      .then(({ data }) => setProximas((data as Competicao[]) ?? []))
  }, [inicioSemana, fimSemana])

  useEffect(() => {
    let q = supabase.from('treinos_agility').select(SELECAO_TREINO).eq('estado', 'realizado').neq('categoria', 'descanso')
    if (filtro) q = q.eq('cao_id', filtro)
    q.order('data', { ascending: false }).order('atualizado_em', { ascending: false }).limit(8)
      .then(({ data }) => setRecentes((data as Treino[]) ?? []))
  }, [filtro])

  const caoDe = (id: string) => caes?.find((c) => c.id === id)
  const doFiltro = <T extends { cao_id: string }>(l: T[]) => l.filter((x) => !filtro || x.cao_id === filtro)
  const porFazer = doFiltro(semanaT ?? []).filter((t) => t.estado === 'planeado' && t.categoria !== 'descanso')
  const feitosSemana = doFiltro(semanaT ?? []).filter((t) => t.estado === 'realizado' && t.categoria !== 'descanso').length
  const provas = doFiltro(proximas ?? []).slice(0, 5)
  const mostrarCao = !filtro
  const sufixo = filtro ? `?cao=${filtro}` : ''
  const novoTreino = `/agility/treino/novo?estado=realizado&data=${hoje}${filtro ? `&cao=${filtro}` : ''}`

  if (!caes) return <div className="pagina"><Carregando /></div>

  return (
    <div className="pagina">
      <div className="cabecalho-pagina">
        <h1 className="titulo-pagina cor-texto-agility">Agility</h1>
        {caes.length > 0 && (
          <div className="acoes">
            <LinkBotao para={`/agility/competicoes${sufixo}`} cor="secundario"><IcTrofeu tamanho={18} /> Competições</LinkBotao>
            <LinkBotao para={`/agility/diario${sufixo}`} cor="secundario"><IcDiario tamanho={18} /> Diário de treinos</LinkBotao>
            <LinkBotao para="/agility/grids" cor="secundario">Grids</LinkBotao>
            <LinkBotao para={novoTreino}><IcMais tamanho={18} /> Registar treino</LinkBotao>
          </div>
        )}
      </div>
      <p className="subtitulo">Treinos e provas dos seus cães.</p>

      {caes.length === 0 ? (
        <Vazio titulo="Ainda não tem cães registados" acao={<LinkBotao para="/agility/novo"><IcMais tamanho={18} /> Criar o primeiro cão</LinkBotao>} />
      ) : (
        <>
          <FiltroCaes caes={caes} atual={filtro} aoMudar={setFiltro} />

          <div className="grelha-painel">
            <section className="cartao painel">
              <div className="cabecalho-secao">
                <h2>Por fazer esta semana</h2>
                <span className="detalhe">feitos: <strong>{feitosSemana}</strong></span>
              </div>
              {semanaT === null ? null : porFazer.length === 0 ? (
                <Vazio titulo="Nada por fazer esta semana" texto="Planeie na semana de cada cão."
                  acao={<div className="acoes centro">{caes.filter((c) => !filtro || c.id === filtro).map((c) => <Link key={c.id} to={`/agility/${c.id}/semana`} className="botao botao-secundario pequeno">Semana de {c.nome}</Link>)}</div>} />
              ) : (
                <div className="lista-treinos">{porFazer.map((t) => <ResumoTreino key={t.id} t={t} cao={caoDe(t.cao_id)} competencias={competencias} mostrarCao={mostrarCao} />)}</div>
              )}
            </section>
            <section className="cartao painel">
              <div className="cabecalho-secao">
                <h2><IcTrofeu tamanho={20} /> Próximas provas</h2>
                <Link to={`/agility/competicoes${sufixo}`} className="link">Ver todas</Link>
              </div>
              {proximas === null ? null : provas.length === 0 ? (
                <Vazio titulo="Sem provas marcadas" acao={<Link to={`/agility/competicao/nova${sufixo}`} className="botao botao-agility pequeno">Marcar prova</Link>} />
              ) : (
                <div className="lista-treinos">{provas.map((p) => <ResumoCompeticao key={p.id} c={p} cao={caoDe(p.cao_id)} mostrarCao={mostrarCao} />)}</div>
              )}
            </section>
          </div>

          <section className="secao">
            <div className="cabecalho-secao">
              <h2>Últimos treinos</h2>
              <Link to={`/agility/diario${sufixo}`} className="link">Abrir o diário</Link>
            </div>
            {recentes === null ? <Carregando /> : recentes.length === 0 ? (
              <Vazio titulo="Ainda sem treinos registados" acao={<Link to={novoTreino} className="botao botao-agility pequeno">Registar treino</Link>} />
            ) : (
              <div className="lista-treinos">{recentes.map((t) => <ResumoTreino key={t.id} t={t} cao={caoDe(t.cao_id)} competencias={competencias} mostrarCao={mostrarCao} />)}</div>
            )}
          </section>
        </>
      )}

      {caes.length > 0 && epocas && (
        <section className="secao">
          <h2>Épocas</h2>
          <p className="detalhe">Cada época junta todas as provas e treinos desse período, com os pontos de cada cão.</p>
          <div className="separadores-epocas">
            {epocas.map((e) => {
              const atual = e.inicio <= hoje && hoje <= e.fim
              return (
                <Link key={e.id} to={`/agility/epoca/${e.id}${sufixo}`} className={`separador-epoca ${atual ? 'atual' : ''}`}>
                  <strong>{e.nome}</strong>
                  <span className="detalhe">{formatarData(e.inicio)} a {formatarData(e.fim)}{atual ? ' · atual' : ''}</span>
                </Link>
              )
            })}
            <Link to="/agility/epoca/nova" className="separador-epoca nova"><IcMais tamanho={18} /> Nova época</Link>
          </div>
        </section>
      )}
    </div>
  )
}
