import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import type { Treino } from '../lib/tipos'
import { SELECAO_TREINO, useCaes, useCompetencias } from '../lib/dados'
import { hojeISO, semanaAtual } from '../lib/datas'
import { Carregando, FotoCao, LinkBotao, Vazio } from '../componentes/Comuns'
import { ResumoTreino } from '../componentes/Treinos'
import { FiltroCaes, useFiltroCao } from '../componentes/FiltroCaes'
import { SeparadoresAgility } from '../componentes/SeparadoresAgility'
import { IcMais } from '../componentes/Icones'
import { QuadroAtrasoAgility } from '../componentes/QuadroAtrasoAgility'
import { useAtrasoAgility } from '../lib/agilityAtraso'
import { useGrids } from '../lib/grids'
import { useFocosAtivos } from '../lib/foco'

export default function Agility() {
  const caes = useCaes(true)
  const [semanaT, setSemanaT] = useState<Treino[] | null>(null)
  const [recentes, setRecentes] = useState<Treino[] | null>(null)
  const [filtro, setFiltro] = useFiltroCao()
  const competencias = useCompetencias()
  const grids = useGrids()
  const atrasos = useAtrasoAgility(caes ?? [], competencias, grids)
  const focos = useFocosAtivos((caes ?? []).map((c) => c.id))
  const hoje = hojeISO()
  const semana = semanaAtual()
  const inicioSemana = semana[0].iso
  const fimSemana = semana[6].iso

  useEffect(() => {
    supabase.from('treinos_agility').select('id, cao_id, data, estado, categoria').gte('data', inicioSemana).lte('data', fimSemana)
      .then(({ data }) => setSemanaT((data as Treino[]) ?? []))
  }, [inicioSemana, fimSemana])

  useEffect(() => {
    let q = supabase.from('treinos_agility').select(SELECAO_TREINO).eq('estado', 'realizado').neq('categoria', 'descanso')
    if (filtro) q = q.eq('cao_id', filtro)
    q.order('data', { ascending: false }).order('atualizado_em', { ascending: false }).limit(8)
      .then(({ data }) => setRecentes((data as Treino[]) ?? []))
  }, [filtro])

  if (!caes) return <div className="pagina"><Carregando /></div>

  const caoDe = (id: string) => caes.find((c) => c.id === id)
  const sufixo = filtro ? `?cao=${filtro}` : ''

  function resumoHoje(caoId: string) {
    const doCao = (semanaT ?? []).filter((t) => t.cao_id === caoId)
    const deHoje = doCao.filter((t) => t.data === hoje)
    const feitos = doCao.filter((t) => t.estado === 'realizado' && t.categoria !== 'descanso').length
    const porFazer = doCao.filter((t) => t.estado === 'planeado' && t.categoria !== 'descanso').length
    let linhaHoje = 'Hoje: ainda nada registado'
    if (deHoje.some((t) => t.categoria === 'descanso')) linhaHoje = 'Hoje: descanso ✓'
    else if (deHoje.some((t) => t.estado === 'realizado')) linhaHoje = 'Hoje: treino registado ✓'
    else if (deHoje.some((t) => t.estado === 'planeado')) linhaHoje = 'Hoje: há treino planeado'
    return { linhaHoje, semana: `Esta semana: ${feitos} ${feitos === 1 ? 'feito' : 'feitos'}, ${porFazer} por fazer`, feitoHoje: linhaHoje.endsWith('✓') }
  }

  return (
    <div className="pagina">
      <div className="cabecalho-pagina">
        <h1 className="titulo-pagina cor-texto-agility">Agility</h1>
      </div>

      <SeparadoresAgility atual="treinos" cao={filtro} />

      {caes.length === 0 ? (
        <Vazio titulo="Ainda não tem cães registados" acao={<LinkBotao para="/agility/novo"><IcMais tamanho={18} /> Criar o primeiro cão</LinkBotao>} />
      ) : (
        <>
          <FiltroCaes caes={caes} atual={filtro} aoMudar={setFiltro} />
          <div className="grelha-caes">
            {caes.filter((c) => !filtro || c.id === filtro).map((c) => {
              const r = resumoHoje(c.id)
              return (
                <section key={c.id} className="cartao cartao-cao cartao-agility">
                  <Link to={`/agility/${c.id}`} aria-label={`Perfil de ${c.nome}`}><FotoCao caminho={c.foto_caminho} nome={c.nome} tamanho={72} /></Link>
                  <div>
                    <h2><Link to={`/agility/${c.id}`} style={{ color: c.cor_calendario }}>{c.nome}</Link></h2>
                    {semanaT && <p className={r.feitoHoje ? 'feito-hoje' : ''}><strong>{r.linhaHoje}</strong></p>}
                    {semanaT && <p className="detalhe">{r.semana}</p>}
                    <div className="acoes">
                      <Link to={`/agility/treino/novo?cao=${c.id}&data=${hoje}&estado=realizado`} className="botao botao-agility pequeno">Registar hoje</Link>
                      <Link to={`/calendario?cao=${c.id}`} className="botao botao-secundario pequeno">Semana</Link>
                    </div>
                  </div>
                  <QuadroAtrasoAgility grupos={atrasos?.get(c.id)} cao={c} foco={focos.get(c.id)} competencias={competencias} />
                </section>
              )
            })}
          </div>

          <section className="secao">
            <div className="cabecalho-secao">
              <h2>Últimos treinos</h2>
              <Link to={`/agility/diario${sufixo}`} className="link">Ver todos</Link>
            </div>
            {recentes === null ? <Carregando /> : recentes.length === 0 ? (
              <Vazio titulo="Ainda sem treinos registados" texto="Registe o primeiro em Registar hoje, ou planeie na Semana de cada cão." />
            ) : (
              <div className="lista-treinos">{recentes.map((t) => <ResumoTreino key={t.id} t={t} cao={caoDe(t.cao_id)} competencias={competencias} mostrarCao={!filtro} />)}</div>
            )}
          </section>
        </>
      )}
    </div>
  )
}
