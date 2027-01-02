import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useCaes } from '../lib/dados'
import { SELECAO_FITNESS } from '../lib/fitness'
import { hojeISO } from '../lib/datas'
import type { Cao, SessaoFitness } from '../lib/tipos'
import { Carregando, FotoCao, LinkBotao, Vazio } from '../componentes/Comuns'
import { PlanoHojeFitness, ResumoFitness } from '../componentes/Fitness'
import { agruparDiasFitness } from '../componentes/LinhasDiario'
import { cancelarPlano } from '../componentes/GridsTreinos'
import { IcDiario, IcMais } from '../componentes/Icones'
import { FiltroCaes, useFiltroCao } from '../componentes/FiltroCaes'
import { useFaltasFitness } from '../componentes/AvisoFitness'
import { QuadroAtraso } from '../componentes/QuadroAtraso'
import { useExercicios } from '../lib/fitness'
import { useAtrasoFitness } from '../lib/fitnessAtraso'
import { MontarTreino } from '../componentes/MontarTreino'
import { LinkNaoTreinar } from '../componentes/NaoTreinar'

export default function Fitness() {
  const caesBD = useCaes(true)
  // Cães alterados aqui (ex.: "Não treinar"), por cima dos que vieram da base de dados
  const [mudados, setMudados] = useState<Record<string, Cao>>({})
  const caes = caesBD?.map((c) => mudados[c.id] ?? c) ?? null
  const [deHoje, setDeHoje] = useState<SessaoFitness[] | null>(null)
  const [recentes, setRecentes] = useState<SessaoFitness[] | null>(null)
  const hoje = hojeISO()
  const [filtro, setFiltro] = useFiltroCao()
  const exercicios = useExercicios()
  const [versao, setVersao] = useState(0)
  const atrasos = useAtrasoFitness((caes ?? []).map((c) => c.id), exercicios, undefined, versao)
  const [faltas] = useFaltasFitness(caes ?? [])
  const [montar, setMontar] = useState(false)

  useEffect(() => {
    supabase.from('sessoes_fitness').select(SELECAO_FITNESS).eq('data', hoje).eq('categoria', 'treino').then(({ data }) => setDeHoje((data as SessaoFitness[]) ?? []))
    supabase.from('sessoes_fitness').select(SELECAO_FITNESS).neq('categoria', 'descanso').eq('estado', 'realizado').lte('data', hoje).order('data', { ascending: false }).order('criado_em', { ascending: false }).limit(30)
      .then(({ data }) => setRecentes((data as SessaoFitness[]) ?? []))
  }, [hoje])

  if (!caes || !deHoje) return <div className="pagina"><Carregando /></div>

  return (
    <div className="pagina">
      <div className="cabecalho-pagina">
        <h1 className="titulo-pagina cor-texto-fitness">Fitness</h1>
        <div className="acoes">
          {/* Pedido da Ana (17/12): as fichas são o que mais consulta; Programa e Plataformas ficam lá dentro. O Diário abre em "Ver todos", mais abaixo. */}
          <LinkBotao para="/fitness/exercicios" cor="secundario"><IcDiario tamanho={18} /> Fichas dos exercícios</LinkBotao>
        </div>
      </div>

      {caes.length === 0 ? (
        <Vazio titulo="Ainda não tem cães registados" acao={<LinkBotao para="/agility/novo"><IcMais tamanho={18} /> Criar o primeiro cão</LinkBotao>} />
      ) : (
        <>
        <FiltroCaes caes={caes} atual={filtro} aoMudar={setFiltro} cor="fitness" />
        {exercicios && exercicios.length > 0 && <button type="button" className="botao-nao-sei" onClick={() => setMontar(true)}>🤔 Não sei o que fazer<small>Sugere um treino e o que preparar</small></button>}
        <div className="grelha-caes">
          {caes.filter((c) => !filtro || c.id === filtro).map((c) => {
            const hojeCao = deHoje.filter((f) => f.cao_id === c.id && f.estado !== 'cancelado')
            const planeadoHoje = hojeCao.find((f) => f.estado === 'planeado')
            const falta = faltas.find((f) => f.cao.id === c.id)
            return (
              <section key={c.id} className="cartao cartao-cao cartao-fitness">
                <FotoCao caminho={c.foto_caminho} nome={c.nome} tamanho={72} />
                <div>
                  <h2 style={{ color: c.cor_calendario }}>{c.nome}</h2>
                  {falta && !hojeCao.some((f) => f.estado === 'realizado')
                    ? <p className="falta-fitness">⚠️ {falta.dias === null ? 'Ainda não fez Fitness' : `Há ${falta.dias} dias sem Fitness`}</p>
                    : !planeadoHoje && (hojeCao.some((f) => f.estado === 'realizado')
                      ? <p className="feito-hoje"><strong>Hoje: treino feito ✓</strong></p>
                      : <p><strong>Hoje ainda não treinou</strong></p>)}
                  {/* Plano de hoje à vista, com ✓ Foi isto / ✗ Mudou, igual ao Agility (pedido da Ana, 17/12) */}
                  {planeadoHoje && <PlanoHojeFitness s={planeadoHoje} aoCancelar={async (m, texto) => {
                    if (await cancelarPlano('sessoes_fitness', planeadoHoje.id, m, texto)) setDeHoje((lista) => (lista ?? []).map((f) => (f.id === planeadoHoje.id ? { ...f, estado: 'cancelado' } : f)))
                  }} />}
                  <div className="acoes">
                    {!planeadoHoje && <Link to={`/fitness/sessao/nova?cao=${c.id}${filtro ? '&so=1' : ''}&data=${hoje}&estado=realizado`} className="botao botao-fitness pequeno">Registar hoje</Link>}
                    <Link to={`/fitness/sessao/nova?cao=${c.id}${filtro ? '&so=1' : ''}&data=${hoje}&estado=planeado`} className="botao botao-secundario pequeno">Planear</Link>
                  </div>
                  <LinkNaoTreinar cao={c} aoMudar={(novo) => { setMudados({ ...mudados, [novo.id]: novo }); setVersao(versao + 1) }} />
                </div>
                <QuadroAtraso atraso={atrasos?.get(c.id)} exercicios={exercicios} />
              </section>
            )
          })}
        </div>
        {montar && exercicios && <MontarTreino caes={caes} primeiro={filtro || null} exercicios={exercicios} aoFechar={() => setMontar(false)} />}
        </>
      )}

      <section className="secao">
        <div className="cabecalho-secao">
          <h2>Últimas sessões</h2>
          <Link to={`/fitness/diario${filtro ? `?cao=${filtro}` : ''}`} className="link">Ver todos</Link>
        </div>
        {recentes === null ? <Carregando /> : recentes.filter((s) => !filtro || s.cao_id === filtro).length === 0 ? (
          <Vazio titulo="Ainda sem sessões de fitness" texto="Registe a primeira em Registar hoje, ou planeie em Planear." />
        ) : (
          <div className="lista-treinos">{agruparDiasFitness(recentes.filter((s) => !filtro || s.cao_id === filtro)).flatMap(([, linhas]) => linhas).slice(0, 3).map(({ item: s, caes: ids }) => <ResumoFitness key={s.id} s={s} mostrarTipo={false} cao={caes.find((c) => c.id === s.cao_id)} juntos={caes.filter((c) => ids.includes(c.id))} mostrarCao={!filtro} />)}</div>
        )}
      </section>
    </div>
  )
}
