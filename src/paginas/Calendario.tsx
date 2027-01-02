import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { marcarDescansos } from '../lib/marcarDescanso'
import { SELECAO_TREINO, useCaes, useCompetencias } from '../lib/dados'
import { SELECAO_FITNESS, grupoDe, jumpBoxNoTreino, useExercicios } from '../lib/fitness'
import { DIAS_CURTOS, dataCurta, diasDaSemana, hojeISO, numeroSemana, segundaDe, somarDias } from '../lib/datas'
import { umPorCao } from '../lib/marcas'
import type { Cao, Competicao, SessaoFitness, Treino } from '../lib/tipos'
import { Carregando, Erro, traduzirErro } from '../componentes/Comuns'
import { Perguntar } from '../componentes/Perguntar'
import { juntarNomes } from '../componentes/ConfirmarCaes'
import { FiltroCaes } from '../componentes/FiltroCaes'
import { SELECAO_COMPETICAO } from '../componentes/Competicoes'
import { LinhaFitness, LinhaGrids, LinhaProva, LinhaTreino, agruparDiasFitness, agruparDiasGrids, agruparDiasProvas, agruparDiasTreino } from '../componentes/LinhasDiario'
import { useGrids } from '../lib/grids'
import type { TreinoGrid } from '../lib/gridsTreinos'
import { IcMontanha, IcTrofeu } from '../componentes/Icones'
import { FaixaSemana, VistaEpoca } from '../componentes/CargaProvas'
import { epocaAtual } from '../lib/evolucao'

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const diaMes = (iso: string) => `${Number(iso.slice(8, 10))} ${MESES_CURTOS[Number(iso.slice(5, 7)) - 1]}`

const LETRA: Record<string, string> = { treino: 'A', descanso: '–' }

type Dados = { treinos: Treino[]; fitness: SessaoFitness[]; provas: Competicao[]; grids: TreinoGrid[] }

/**
 * Calendário global: Agility, Fitness e Provas dos dois cães, passado e planeado.
 * Pensado primeiro para o telemóvel: semana em lista (por defeito) ou mês em grelha.
 */
export default function Calendario() {
  const [params, setParams] = useSearchParams()
  const caes = useCaes()
  const competencias = useCompetencias()
  const exerciciosGrids = useGrids()
  // Exercícios do Jump Box (grupo J das fichas): aparecem com letras JB e cor própria
  const fichasFitness = useExercicios()
  const idsJumpBox = useMemo(() => new Set((fichasFitness ?? []).filter((e) => grupoDe(e.codigo) === 'J').map((e) => e.id)), [fichasFitness])
  const hoje = hojeISO()
  const v = params.get('v')
  const vista = v === 'mes' ? 'mes' : v === 'epoca' ? 'epoca' : 'semana'
  const dia = params.get('d') ?? hoje
  const cao = params.get('cao') ?? ''

  function mudar(novos: Record<string, string>) {
    const p = new URLSearchParams(params)
    for (const [k, v] of Object.entries(novos)) { if (v) p.set(k, v); else p.delete(k) }
    setParams(p, { replace: true })
  }

  // Intervalo visível
  const inicioMes = dia.slice(0, 8) + '01'
  const fimMes = somarDias(somarDias(inicioMes, 31).slice(0, 8) + '01', -1)
  // Época: de 11 de junho a 10 de junho (só as provas)
  const epoca = epocaAtual([], dia)
  const de = vista === 'epoca' ? epoca.inicio : vista === 'mes' ? segundaDe(inicioMes) : segundaDe(dia)
  const ate = vista === 'epoca' ? epoca.fim : vista === 'mes' ? somarDias(segundaDe(fimMes), 6) : somarDias(segundaDe(dia), 6)

  const [dados, setDados] = useState<Dados | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [versao, setVersao] = useState(0)
  useEffect(() => {
    let vivo = true
    setDados(null)
    const so = vista === 'epoca'
    const nada = Promise.resolve({ data: [], error: null })
    Promise.all([
      so ? nada : supabase.from('treinos_agility').select(SELECAO_TREINO).gte('data', de).lte('data', ate).neq('estado', 'cancelado').order('data').order('criado_em'),
      so ? nada : supabase.from('sessoes_fitness').select(SELECAO_FITNESS).gte('data', de).lte('data', ate).neq('estado', 'cancelado').neq('categoria', 'descanso').order('data').order('criado_em'),
      supabase.from('competicoes').select(SELECAO_COMPETICAO).gte('data', de).lte('data', ate).in('estado', ['planeada', 'inscrita', 'realizada']).order('data'),
      so ? nada : supabase.from('treinos_grids').select('*').gte('data', de).lte('data', ate).neq('estado', 'cancelado').order('data').order('criado_em'),
    ]).then(([t, f, p, g]) => {
      if (!vivo) return
      const e = t.error ?? f.error ?? p.error ?? g.error
      if (e) setErro(traduzirErro(e))
      setDados({ treinos: (t.data as Treino[]) ?? [], fitness: (f.data as SessaoFitness[]) ?? [], provas: (p.data as Competicao[]) ?? [], grids: (g.data as TreinoGrid[]) ?? [] })
    })
    return () => { vivo = false }
  }, [de, ate, versao, vista])

  // Descanso: pergunta primeiro para quem é (Ana, 2/1/2027: gravava logo nos dois, mesmo num dia com treino)
  const [descanso, setDescanso] = useState<string | null>(null)
  async function marcarDescanso(iso: string, ids: string[]) {
    const estado = iso > hoje ? 'planeado' : 'realizado'
    const { error } = await marcarDescansos(ids.map((cao_id) => ({ cao_id, data: iso, estado })))
    setDescanso(null)
    if (error) return setErro(traduzirErro(error))
    setVersao((v) => v + 1)
  }

  const filtrados = useMemo<Dados | null>(() => dados && {
    treinos: dados.treinos.filter((t) => !cao || t.cao_id === cao),
    fitness: dados.fitness.filter((s) => !cao || s.cao_id === cao),
    provas: dados.provas.filter((p) => !cao || p.cao_id === cao),
    grids: dados.grids.filter((x) => !cao || x.cao_id === cao),
  }, [dados, cao])

  // As linhas de cada dia: provas, Agility, Fitness
  const linhasPorDia = useMemo(() => {
    const mapa = new Map<string, ReactNode[]>()
    if (!filtrados || !caes) return mapa
    const juntar = (d: string, n: ReactNode) => mapa.set(d, [...(mapa.get(d) ?? []), n])
    for (const [d, ls] of agruparDiasProvas(filtrados.provas)) ls.forEach((l) => juntar(d, <LinhaProva key={'p' + l.item.id} l={l} caes={caes} />))
    for (const [d, ls] of agruparDiasTreino(filtrados.treinos)) ls.forEach((l) => juntar(d, <LinhaTreino key={'t' + l.item.id} l={l} caes={caes} competencias={competencias} consulta />))
    for (const [d, ls] of agruparDiasGrids(filtrados.grids)) ls.forEach((l) => juntar(d, <LinhaGrids key={'g' + l.item.id} l={l} caes={caes} exercicios={exerciciosGrids} consulta />))
    for (const [d, ls] of agruparDiasFitness(filtrados.fitness)) ls.forEach((l) => juntar(d, <LinhaFitness key={'f' + l.item.id} l={l} caes={caes} curto jumpBox={jumpBoxNoTreino(l.item.sessao_fitness_linhas, idsJumpBox)} />))
    return mapa
  }, [filtrados, caes, competencias, exerciciosGrids, idsJumpBox])

  // No telemóvel, abrir a semana já no dia de hoje
  const rolou = useRef(false)
  useEffect(() => {
    if (rolou.current || !filtrados || vista !== 'semana' || window.innerWidth > 640) return
    rolou.current = true
    // Se veio para um dia escolhido (por exemplo, depois de guardar), abre nesse dia; senão, no de hoje
    const alvo = params.get('d') ? document.querySelector(`.cal-dia[data-dia="${dia}"]`) : null
    ;(alvo ?? document.querySelector('.cal-dia.e-hoje'))?.scrollIntoView({ block: 'start' })
  }, [filtrados, vista, params, dia])

  const passo = vista === 'mes' ? null : 7
  function andar(sentido: 1 | -1) {
    if (vista === 'epoca') return mudar({ d: sentido > 0 ? somarDias(epoca.fim, 1) : somarDias(epoca.inicio, -1) })
    if (passo) return mudar({ d: somarDias(dia, sentido * passo) })
    const [a, m] = inicioMes.split('-').map(Number)
    const nm = m + sentido
    const novo = nm < 1 ? `${a - 1}-12-01` : nm > 12 ? `${a + 1}-01-01` : `${a}-${String(nm).padStart(2, '0')}-01`
    mudar({ d: novo })
  }
  const semana = diasDaSemana(segundaDe(dia))
  const titulo = vista === 'epoca' ? epoca.nome : vista === 'mes'
    ? `${MESES[Number(inicioMes.slice(5, 7)) - 1]} ${inicioMes.slice(0, 4)}`
    : `${diaMes(semana[0].iso)} – ${diaMes(semana[6].iso)}`
  const estaNoHoje = vista === 'epoca' ? epocaAtual([], hoje).inicio === epoca.inicio : vista === 'mes' ? hoje.slice(0, 7) === dia.slice(0, 7) : segundaDe(hoje) === segundaDe(dia)

  return (
    <div className="pagina calendario">
      <h1 className="titulo-pagina cor-texto-calendario">Calendário</h1>

      <div className="cal-topo">
        <div className="chips cal-vista filtro-calendario" role="radiogroup" aria-label="Vista">
          <button type="button" role="radio" aria-checked={vista === 'semana'} className={`chip ${vista === 'semana' ? 'ativo' : ''}`} onClick={() => mudar({ v: '' })}>Semana</button>
          <button type="button" role="radio" aria-checked={vista === 'mes'} className={`chip ${vista === 'mes' ? 'ativo' : ''}`} onClick={() => mudar({ v: 'mes' })}>Mês</button>
          <button type="button" role="radio" aria-checked={vista === 'epoca'} className={`chip ${vista === 'epoca' ? 'ativo' : ''}`} onClick={() => mudar({ v: 'epoca' })}>Época</button>
        </div>
        {caes && <FiltroCaes caes={caes} atual={cao} aoMudar={(id) => mudar({ cao: id })} cor="calendario" />}
      </div>

      <div className="cal-navegar">
        <button type="button" className="cal-seta" onClick={() => andar(-1)} aria-label="Anterior">‹</button>
        <div className="cal-titulo">
          <strong>{titulo}</strong>
          {vista === 'semana' && <span className="detalhe">Semana {numeroSemana(semana[0].iso)}</span>}
          {vista === 'epoca' && <span className="detalhe">11 jun – 10 jun</span>}
        </div>
        <button type="button" className="cal-seta" onClick={() => andar(1)} aria-label="Seguinte">›</button>
      </div>
      {vista === 'semana' && filtrados && <ResumoSemana dados={filtrados} de={semana[0].iso} ate={semana[6].iso} />}
      {vista === 'semana' && caes && <FaixaSemana caes={caes} cao={cao} segunda={semana[0].iso} />}
      {!estaNoHoje && <button type="button" className="link cal-hoje" onClick={() => mudar({ d: '' })}>Voltar a hoje</button>}

      <Erro mensagem={erro} />
      {!filtrados || !caes ? <Carregando /> : vista === 'epoca' ? (
        <VistaEpoca provas={filtrados.provas} caes={caes} cao={cao} hoje={hoje} />
      ) : vista === 'semana' ? (
        <div className="cal-semana">
          {semana.map((d) => <BlocoDia key={d.iso} iso={d.iso} hoje={hoje} cao={cao} linhas={linhasPorDia.get(d.iso)} aoDescansar={setDescanso} />)}
        </div>
      ) : (
        <>
          <GrelhaMes de={de} ate={ate} mes={inicioMes.slice(0, 7)} hoje={hoje} escolhido={dia} dados={filtrados} caes={caes} idsJumpBox={idsJumpBox} aoEscolher={(d) => { mudar({ d }); setTimeout(() => document.querySelector('.cal-dia-escolhido')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50) }} />
          <Legenda caes={caes} />
          <div className="cal-dia-escolhido"><BlocoDia iso={dia} hoje={hoje} cao={cao} linhas={linhasPorDia.get(dia)} aoDescansar={setDescanso} /></div>
        </>
      )}
      {descanso && caes && dados && (
        <ConfirmarDescanso iso={descanso} caes={caes.filter((c) => (cao ? c.id === cao : c.ativo))} dados={dados} aoMarcar={(ids) => marcarDescanso(descanso, ids)} aoFechar={() => setDescanso(null)} />
      )}
    </div>
  )
}

/** "Descanso para quem?": diz também quem já tem alguma coisa nesse dia. */
function ConfirmarDescanso({ iso, caes, dados, aoMarcar, aoFechar }: { iso: string; caes: Cao[]; dados: Dados; aoMarcar: (ids: string[]) => void; aoFechar: () => void }) {
  const [aGravar, setAGravar] = useState(false)
  const noDia = (c: Cao) => (x: { cao_id: string; data: string }) => x.cao_id === c.id && x.data === iso
  const possiveis = caes.filter((c) => !dados.treinos.some((t) => noDia(c)(t) && t.categoria === 'descanso'))
  const oQueTem = (c: Cao) => [
    dados.treinos.some((t) => noDia(c)(t) && t.categoria === 'treino') && 'Agility', dados.grids.some(noDia(c)) && 'Grids',
    dados.fitness.some(noDia(c)) && 'Fitness', dados.provas.some(noDia(c)) && 'prova',
  ].filter(Boolean).join(', ')
  const ocupados = possiveis.filter(oQueTem)
  const iguais = ocupados.length > 1 && ocupados.length === possiveis.length && new Set(ocupados.map(oQueTem)).size === 1
  const nomes = (l: Cao[]) => juntarNomes(l.map((c) => c.nome))
  const marcar = (l: Cao[]) => { setAGravar(true); aoMarcar(l.map((c) => c.id)) }
  if (possiveis.length === 0) return (
    <Perguntar titulo="Este dia já tem descanso" aoFechar={aoFechar}>
      <button type="button" className="botao botao-secundario confirmar-grande" onClick={aoFechar}>Fechar</button>
    </Perguntar>
  )
  return (
    <Perguntar titulo={`Descanso para o ${nomes(possiveis)}?`} aoFechar={aoFechar}
      texto={<>{dataCurta(iso)}{iguais ? <span className="descanso-ocupado">⚠️ Já têm {oQueTem(ocupados[0])} neste dia.</span>
        : ocupados.map((c) => <span key={c.id} className="descanso-ocupado">⚠️ O {c.nome} já tem {oQueTem(c)} neste dia.</span>)}</>}>
      <button type="button" className="botao botao-agility confirmar-grande" disabled={aGravar} onClick={() => marcar(possiveis)}>✓ Sim{possiveis.length === 2 ? ', os dois' : ''}</button>
      <button type="button" className="botao botao-secundario confirmar-grande" disabled={aGravar} onClick={aoFechar}>✗ Não</button>
      {possiveis.length > 1 && possiveis.map((c) => (
        <button key={c.id} type="button" className="botao botao-secundario confirmar-grande" disabled={aGravar} onClick={() => marcar([c])}>Só o {c.nome}</button>
      ))}
    </Perguntar>
  )
}

/** Um dia: data, botões grandes para acrescentar, e o que houve / está planeado. */
function BlocoDia({ iso, hoje, cao, linhas, aoDescansar }: { iso: string; hoje: string; cao: string; linhas?: ReactNode[]; aoDescansar: (iso: string) => void }) {
  const futuro = iso > hoje
  const estado = futuro ? 'planeado' : 'realizado'
  const q = `data=${iso}&estado=${estado}${cao ? `&cao=${cao}&so=1` : ''}`
  const temLinhas = !!linhas && linhas.length > 0
  const [aberto, setAberto] = useState(false)
  return (
    <section data-dia={iso} className={`cal-dia ${iso === hoje ? 'e-hoje' : ''} ${iso < hoje ? 'passado' : ''}`}>
      <div className="cal-dia-topo">
        <h3>{iso === hoje ? `Hoje · ${dataCurta(iso).split(', ')[1]}` : dataCurta(iso)}</h3>
        {temLinhas && (
          <button type="button" className={`cal-mais-botao ${aberto ? 'aberto' : ''}`} aria-expanded={aberto} aria-label={futuro ? 'Planear mais' : 'Registar mais'} onClick={() => setAberto(!aberto)}>{aberto ? '×' : '+'}</button>
        )}
      </div>
      {temLinhas && aberto && <div className="cal-vazio cal-vazio-aberto cal-mais-op"><OpcoesDia futuro={futuro} q={q} iso={iso} cao={cao} aoDescansar={() => aoDescansar(iso)} /></div>}
      {temLinhas
        ? <div className="cartao diario-linhas">{linhas}</div>
        : <VazioTocavel futuro={futuro} q={q} iso={iso} cao={cao} aoDescansar={() => aoDescansar(iso)} />}
    </section>
  )
}

/** "Nada planeado" / "Nada registado": um toque mostra logo os 3 botões grandes para esse dia. */
function VazioTocavel({ futuro, q, iso, cao, aoDescansar }: { futuro: boolean; q: string; iso: string; cao: string; aoDescansar: () => void }) {
  const [aberto, setAberto] = useState(false)
  if (!aberto) return (
    <button type="button" className="cal-vazio cal-vazio-botao" onClick={() => setAberto(true)}>
      <span>{futuro ? 'Nada planeado' : 'Nada registado'}</span>
      <span className="cal-vazio-acao">{futuro ? '+ Planear' : '+ Registar'}</span>
    </button>
  )
  return <div className="cal-vazio cal-vazio-aberto"><OpcoesDia futuro={futuro} q={q} iso={iso} cao={cao} aoDescansar={aoDescansar} /></div>
}

/** As 6 escolhas de um dia: Agility, Grids, Fitness, Trilho, Descanso e Prova. */
function OpcoesDia({ futuro, q, iso, cao, aoDescansar }: { futuro: boolean; q: string; iso: string; cao: string; aoDescansar: () => void }) {
  return (
    <>
      <span className="detalhe">{futuro ? 'Planear o quê?' : 'Registar o quê?'}</span>
      <div className="cal-vazio-op">
        <Link to={`/agility/treino/novo?${q}`} className="cal-botao agility grande">Agility</Link>
        <Link to={`/agility/grids/novo?${q}&dia=1`} className="cal-botao grids grande">Grids</Link>
        <Link to={`/fitness/sessao/nova?${q}`} className="cal-botao fitness grande">Fitness</Link>
        <Link to={`/agility/treino/novo?${q}&categoria=trilho`} className="cal-botao trilho grande">Trilho</Link>
        <button type="button" className="cal-botao descanso grande" onClick={aoDescansar}>Descanso</button>
        <Link to={`/provas/nova?data=${iso}${cao ? `&cao=${cao}` : ''}`} className="cal-botao prova grande">Prova</Link>
      </div>
    </>
  )
}

/** Uma linha curta com as contas da semana (o que a antiga "Semana do cão" mostrava). */
function ResumoSemana({ dados, de, ate }: { dados: Dados; de: string; ate: string }) {
  const na = <T extends { data: string }>(xs: T[]) => xs.filter((x) => x.data >= de && x.data <= ate)
  const ts = na(dados.treinos), gs = na(dados.grids), fs = na(dados.fitness)
  const descansos = ts.filter((t) => t.categoria === 'descanso').length
  const semDescanso = ts.filter((t) => t.categoria !== 'descanso')
  const feitos = [...semDescanso, ...gs, ...fs].filter((x) => x.estado === 'realizado').length
  const porFazer = [...semDescanso, ...gs, ...fs].filter((x) => x.estado === 'planeado').length
  if (feitos + porFazer + descansos === 0) return null
  return (
    <p className="contadores cal-resumo">
      <span><strong>{feitos}</strong> {feitos === 1 ? 'feito' : 'feitos'}</span>
      <span><strong>{porFazer}</strong> por fazer</span>
      {descansos > 0 && <span><strong>{descansos}</strong> {descansos === 1 ? 'descanso' : 'descansos'}</span>}
    </p>
  )
}

/** Grelha do mês: em cada dia, uma só letra por tipo e por cão, na cor do cão (clara = planeado). */
function GrelhaMes({ de, ate, mes, hoje, escolhido, dados, caes, idsJumpBox, aoEscolher }: {
  de: string; ate: string; mes: string; hoje: string; escolhido: string; dados: Dados; caes: Cao[]; idsJumpBox: Set<string>; aoEscolher: (d: string) => void
}) {
  const dias: string[] = []
  for (let d = de; d <= ate; d = somarDias(d, 1)) dias.push(d)
  const cor = (id: string) => caes.find((c) => c.id === id)?.cor_calendario
  const plan = (x: { estado: string }) => (x.estado === 'planeado' ? 'plan' : '')
  const jumpBox = (s: SessaoFitness) => jumpBoxNoTreino(s.sessao_fitness_linhas, idsJumpBox)
  return (
    <div className="cartao cal-mes">
      {DIAS_CURTOS.map((n) => <span key={n} className="cal-mes-nome">{n.slice(0, 1)}</span>)}
      {dias.map((d) => {
        const ts = dados.treinos.filter((t) => t.data === d)
        const fs = dados.fitness.filter((s) => s.data === d)
        const gs = dados.grids.filter((x) => x.data === d)
        const ps = dados.provas.filter((p) => p.data === d)
        // Treino de Agility com treinador (seja quem for): fundo lilás. Aulas de obediência não contam (Ana, 29/12)
        const aula = ts.some((t) => (t.categoria ?? 'treino') === 'treino' && t.treinador?.trim() && !/obedi/i.test(t.treinador))
        return (
          <button type="button" key={d} onClick={() => aoEscolher(d)}
            className={`cal-celula ${d.slice(0, 7) !== mes ? 'fora' : ''} ${aula ? 'com-aula' : ''} ${d === hoje ? 'e-hoje' : ''} ${d === escolhido ? 'escolhido' : ''}`}>
            <span className="cal-num">{Number(d.slice(8, 10))}</span>
            <span className="cal-marcas">
              {ps.map((p) => <span key={p.id} className={`cal-prova ${p.estado === 'realizada' ? '' : 'plan'}`} style={{ color: cor(p.cao_id) }}><IcTrofeu tamanho={13} /></span>)}
              {['treino', 'trilho', 'descanso'].flatMap((cat) => umPorCao(ts.filter((t) => (t.categoria ?? 'treino') === cat), caes).map((t) => cat === 'trilho'
                ? <span key={t.id} className={`cal-prova ${plan(t)}`} style={{ color: cor(t.cao_id) }}><IcMontanha tamanho={13} /></span>
                : <span key={t.id} className={`cal-letra ${cat} ${plan(t)}`} style={{ color: cor(t.cao_id) }}>{LETRA[cat]}</span>))}
              {umPorCao(gs, caes).map((x) => <span key={x.id} className={`cal-letra ${plan(x)}`} style={{ color: cor(x.cao_id) }}>G</span>)}
              {umPorCao(fs.filter((s) => jumpBox(s) !== 'so'), caes).map((s) => <span key={s.id} className={`cal-letra ${plan(s)}`} style={{ color: cor(s.cao_id) }}>F</span>)}
              {umPorCao(fs.filter((s) => jumpBox(s)), caes).map((s) => <span key={s.id} className={`cal-letra cal-jb ${plan(s)}`} style={{ color: cor(s.cao_id) }}>JB</span>)}
            </span>
          </button>
        )
      })}
    </div>
  )
}

function Legenda({ caes }: { caes: Cao[] }) {
  return (
    <div className="cal-legenda">
      <p>
        <span><b className="cal-letra">A</b> Agility</span>
        <span><b className="cal-letra">G</b> Grids</span>
        <span><b className="cal-letra">F</b> Fitness</span>
        <span><b className="cal-letra cal-jb">JB</b> Jump Box</span>
        <span><span className="cal-prova"><IcMontanha tamanho={14} /></span> Trilho</span>
        <span><b className="cal-letra">–</b> Descanso</span>
        <span><span className="cal-prova"><IcTrofeu tamanho={13} /></span> Prova</span>
        <span><i className="cal-cor-aula" /> Com treinador</span>
      </p>
      <p>
        {caes.filter((c) => c.ativo).map((c) => <span key={c.id}><b style={{ color: c.cor_calendario }}>{c.nome}</b></span>)}
        <span><b className="cal-letra plan">A</b> letra clara = planeado</span>
      </p>
    </div>
  )
}
