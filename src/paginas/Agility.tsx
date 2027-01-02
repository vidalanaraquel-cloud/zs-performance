import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import type { Treino } from '../lib/tipos'
import { SELECAO_TREINO, useCaes, useCompetencias } from '../lib/dados'
import { hojeISO, semanaAtual } from '../lib/datas'
import { Carregando, FotoCao, LinkBotao, Vazio } from '../componentes/Comuns'
import { PlanoHoje, ResumoTreinosDia } from '../componentes/Treinos'
import { MontarTreinoAgility } from '../componentes/MontarTreinoAgility'
import type { MotivoTipo } from '../lib/motivos'
import { FiltroCaes, useFiltroCao } from '../componentes/FiltroCaes'
import { SeparadoresAgility } from '../componentes/SeparadoresAgility'
import { IcDiario, IcMais } from '../componentes/Icones'
import { QuadroAtrasoAgility } from '../componentes/QuadroAtrasoAgility'
import { useAtrasoAgility } from '../lib/agilityAtraso'
import { useGrids } from '../lib/grids'
import { useFocosAtivos } from '../lib/foco'
import { juntarTreinosDia } from '../lib/treinosDia'

export default function Agility() {
  const caes = useCaes(true)
  const [semanaT, setSemanaT] = useState<Treino[] | null>(null)
  const [recentes, setRecentes] = useState<Treino[] | null>(null)
  const [filtro, setFiltro] = useFiltroCao()
  const competencias = useCompetencias()
  const grids = useGrids()
  const atrasos = useAtrasoAgility(caes ?? [], competencias, grids)
  const focos = useFocosAtivos((caes ?? []).map((c) => c.id))
  const [montar, setMontar] = useState(false)
  const hoje = hojeISO()
  const semana = semanaAtual()
  const inicioSemana = semana[0].iso
  const fimSemana = semana[6].iso

  useEffect(() => {
    supabase.from('treinos_agility').select(SELECAO_TREINO).gte('data', inicioSemana).lte('data', fimSemana)
      .then(({ data }) => setSemanaT((data as Treino[]) ?? []))
  }, [inicioSemana, fimSemana])

  useEffect(() => {
    let q = supabase.from('treinos_agility').select(SELECAO_TREINO).eq('estado', 'realizado').neq('categoria', 'descanso')
    if (filtro) q = q.eq('cao_id', filtro)
    q.order('data', { ascending: false }).order('atualizado_em', { ascending: false }).limit(20)
      .then(({ data }) => setRecentes((data as Treino[]) ?? []))
  }, [filtro])

  async function cancelarTreino(id: string, motivo: MotivoTipo, texto: string) {
    const { error } = await supabase.from('treinos_agility').update({ estado: 'cancelado', motivo_tipo: motivo, observacoes: texto.trim() || null }).eq('id', id)
    if (error) { window.alert('Não foi possível guardar. Tente outra vez.'); return }
    setSemanaT((lista) => (lista ?? []).map((t) => (t.id === id ? { ...t, estado: 'cancelado' } : t)))
  }

  if (!caes) return <div className="pagina"><Carregando /></div>

  const caoDe = (id: string) => caes.find((c) => c.id === id)
  const sufixo = filtro ? `?cao=${filtro}` : ''

  function resumoHoje(caoId: string) {
    const doCao = (semanaT ?? []).filter((t) => t.cao_id === caoId)
    const deHoje = doCao.filter((t) => t.data === hoje)
    const feitos = doCao.filter((t) => t.estado === 'realizado' && t.categoria !== 'descanso').length
    const porFazer = doCao.filter((t) => t.estado === 'planeado' && t.categoria !== 'descanso').length
    let linhaHoje = 'Hoje ainda não treinou'
    if (deHoje.some((t) => t.categoria === 'descanso')) linhaHoje = 'Hoje: descanso ✓'
    else if (deHoje.some((t) => t.estado === 'realizado')) linhaHoje = 'Hoje: treino feito ✓'
    else if (deHoje.some((t) => t.estado === 'planeado')) linhaHoje = 'Hoje: planeado'
    // Treino planeado para hoje: mostra o plano (igual à A Team), com ✓ Foi isto / ✗ Mudou
    const planoHoje = deHoje.find((t) => t.estado === 'planeado' && t.categoria !== 'descanso')
    return { planoHoje, linhaHoje, semana: `Esta semana: ${feitos} ${feitos === 1 ? 'feito' : 'feitos'}, ${porFazer} por fazer`, feitoHoje: linhaHoje.endsWith('✓') }
  }

  return (
    <div className="pagina">
      <div className="cabecalho-pagina">
        <h1 className="titulo-pagina cor-texto-agility">Agility</h1>
        <div className="acoes">
          {/* Pedido da Ana (17/12): ver a lista de exercícios sem fingir um registo de treino (igual ao Fitness) */}
          <LinkBotao para="/agility/exercicios" cor="secundario"><IcDiario tamanho={18} /> Fichas dos exercícios</LinkBotao>
        </div>
      </div>

      <SeparadoresAgility atual="treinos" cao={filtro} />

      {caes.length === 0 ? (
        <Vazio titulo="Ainda não tem cães registados" acao={<LinkBotao para="/agility/novo"><IcMais tamanho={18} /> Criar o primeiro cão</LinkBotao>} />
      ) : (
        <>
          <FiltroCaes caes={caes} atual={filtro} aoMudar={setFiltro} />
          <button type="button" className="botao-nao-sei botao-nao-sei-agility" onClick={() => setMontar(true)}>🤔 Não sei o que fazer<small>Sugere um treino e o que montar na pista</small></button>
          <div className="grelha-caes">
            {caes.filter((c) => !filtro || c.id === filtro).map((c) => {
              const r = resumoHoje(c.id)
              return (
                <section key={c.id} className="cartao cartao-cao cartao-agility">
                  <Link to={`/agility/${c.id}`} aria-label={`Perfil de ${c.nome}`}><FotoCao caminho={c.foto_caminho} nome={c.nome} tamanho={72} /></Link>
                  <div>
                    <h2><Link to={`/agility/${c.id}`} style={{ color: c.cor_calendario }}>{c.nome}</Link></h2>
                    {semanaT && !r.planoHoje && <p className={r.feitoHoje ? 'feito-hoje' : ''}><strong>{r.linhaHoje}</strong></p>}
                    {semanaT && <p className="detalhe">{r.semana}</p>}
                    {r.planoHoje && <PlanoHoje t={r.planoHoje} competencias={competencias} aoCancelar={(m, texto) => cancelarTreino(r.planoHoje!.id, m, texto)} />}
                    <div className="acoes">
                      {!r.planoHoje && <Link to={`/agility/treino/novo?cao=${c.id}${filtro ? '&so=1' : ''}&data=${hoje}&estado=realizado`} className="botao botao-agility pequeno">Registar hoje</Link>}
                      {/* Pedido da Ana (17/12): igual ao Fitness, Planear em vez de Semana (a semana fica no Calendário filtrado pelo cão) */}
                      <Link to={`/agility/treino/novo?cao=${c.id}${filtro ? '&so=1' : ''}&data=${hoje}&estado=planeado`} className="botao botao-secundario pequeno">Planear</Link>
                    </div>
                  </div>
                  <QuadroAtrasoAgility grupos={atrasos?.get(c.id)} foco={focos.get(c.id)} competencias={competencias} />
                </section>
              )
            })}
          </div>

          {montar && <MontarTreinoAgility caes={caes} primeiro={filtro || null} competencias={competencias}
            comTreinoHoje={(semanaT ?? []).filter((t) => t.data === hoje && t.categoria === 'treino' && t.estado !== 'cancelado').map((t) => t.cao_id)} aoFechar={() => setMontar(false)} />}
          <section className="secao">
            <div className="cabecalho-secao">
              <h2>Últimos treinos</h2>
              <Link to={`/agility/diario${sufixo}`} className="link">Ver todos</Link>
            </div>
            {recentes === null ? <Carregando /> : recentes.length === 0 ? (
              <Vazio titulo="Ainda sem treinos registados" texto="Registe o primeiro em Registar hoje, ou planeie em Planear." />
            ) : (
              <div className="lista-treinos">{juntarTreinosDia(recentes).slice(0, 3).map((ts) => <ResumoTreinosDia key={ts[0].id} ts={ts} cao={caoDe(ts[0].cao_id)} competencias={competencias} mostrarCao={!filtro} />)}</div>
            )}
          </section>
        </>
      )}
    </div>
  )
}
