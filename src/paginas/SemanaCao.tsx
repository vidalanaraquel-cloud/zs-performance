import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { SELECAO_TREINO, useCompetencias } from '../lib/dados'
import { diasDaSemana, formatarData, hojeISO, numeroSemana, segundaDe, somarDias } from '../lib/datas'
import type { Cao, Competicao, SemanaAgility, SessaoFitness, Treino } from '../lib/tipos'
import { SELECAO_FITNESS } from '../lib/fitness'
import { ResumoFitness } from '../componentes/Fitness'
import { ResumoGrid } from '../componentes/GridsTreinos'
import { useGrids } from '../lib/grids'
import type { TreinoGrid } from '../lib/gridsTreinos'
import { Carregando, Erro, FotoCao, LinkBotao, traduzirErro } from '../componentes/Comuns'
import { ResumoTreino } from '../componentes/Treinos'
import { ResumoCompeticao, SELECAO_COMPETICAO } from '../componentes/Competicoes'
import { IcDiario, IcMais, IcSeguinte, IcVoltar } from '../componentes/Icones'

export default function SemanaCao() {
  const { id } = useParams()
  const [params, setParams] = useSearchParams()
  const segunda = segundaDe(params.get('s') || hojeISO())
  const dias = diasDaSemana(segunda)
  const competencias = useCompetencias()

  const [cao, setCao] = useState<Cao | null>(null)
  const [treinos, setTreinos] = useState<Treino[] | null>(null)
  const [semana, setSemana] = useState<SemanaAgility | null>(null)
  const [provas, setProvas] = useState<Competicao[]>([])
  const [fitness, setFitness] = useState<SessaoFitness[]>([])
  const [grids, setGrids] = useState<TreinoGrid[]>([])
  const exerciciosGrids = useGrids()
  const [objetivos, setObjetivos] = useState('')
  const [estadoGravacao, setEstadoGravacao] = useState<'' | 'a-guardar' | 'guardado'>('')
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    supabase.from('caes').select('*').eq('id', id!).single().then(({ data, error }) => {
      if (error) setErro(traduzirErro(error))
      setCao(data)
    })
  }, [id])

  useEffect(() => {
    setTreinos(null)
    supabase.from('treinos_agility').select(SELECAO_TREINO).eq('cao_id', id!).gte('data', segunda).lte('data', somarDias(segunda, 6))
      .order('data').order('criado_em').then(({ data, error }) => {
        if (error) setErro(traduzirErro(error))
        setTreinos((data as Treino[]) ?? [])
      })
    supabase.from('competicoes').select(SELECAO_COMPETICAO).eq('cao_id', id!).gte('data', segunda).lte('data', somarDias(segunda, 6)).order('data')
      .then(({ data }) => setProvas((data as Competicao[]) ?? []))
    supabase.from('sessoes_fitness').select(SELECAO_FITNESS).eq('cao_id', id!).gte('data', segunda).lte('data', somarDias(segunda, 6)).order('data').order('criado_em')
      .then(({ data }) => setFitness((data as SessaoFitness[]) ?? []))
    supabase.from('treinos_grids').select('*').eq('cao_id', id!).gte('data', segunda).lte('data', somarDias(segunda, 6)).order('data').order('criado_em')
      .then(({ data }) => setGrids((data as TreinoGrid[]) ?? []))
    supabase.from('semanas_agility').select('*').eq('cao_id', id!).eq('semana_inicio', segunda).maybeSingle().then(({ data }) => {
      setSemana(data)
      setObjetivos(data?.objetivos ?? '')
      setEstadoGravacao('')
    })
  }, [id, segunda])

  async function guardarObjetivos() {
    const valor = objetivos.trim() || null
    if (valor === (semana?.objetivos ?? null)) return
    setEstadoGravacao('a-guardar')
    const { data, error } = await supabase.from('semanas_agility')
      .upsert({ cao_id: id, semana_inicio: segunda, objetivos: valor }, { onConflict: 'cao_id,semana_inicio' })
      .select('*').single()
    if (error) { setErro(traduzirErro(error)); setEstadoGravacao(''); return }
    setSemana(data)
    setEstadoGravacao('guardado')
  }

  if (erro && !cao) return <div className="pagina"><Erro mensagem={erro} /></div>
  if (!cao) return <div className="pagina"><Carregando /></div>

  const irPara = (s: string) => setParams({ s }, { replace: true })
  const contar = (e: Treino['estado']) => (treinos ?? []).filter((t) => t.estado === e && t.categoria !== 'descanso').length
  const descansos = (treinos ?? []).filter((t) => t.categoria === 'descanso').length
  const fitnessFeitos = fitness.filter((f) => f.estado === 'realizado' && f.categoria !== 'descanso').length
  const estaSemana = segunda === segundaDe(hojeISO())

  return (
    <div className="pagina">
      <Link to={`/agility/${cao.id}`} className="voltar"><IcVoltar tamanho={18} /> {cao.nome}</Link>
      <div className="cabecalho-pagina">
        <div className="titulo-com-foto">
          <FotoCao caminho={cao.foto_caminho} nome={cao.nome} tamanho={48} />
          <div>
            <h1 className="titulo-pagina" style={{ color: cao.cor_calendario }}>Semana de {cao.nome}</h1>
          </div>
        </div>
        <div className="acoes">
          <LinkBotao para={`/agility/diario?cao=${cao.id}`} cor="secundario"><IcDiario tamanho={18} /> Diário</LinkBotao>
          <LinkBotao para={`/agility/treino/novo?cao=${cao.id}&data=${hojeISO()}&estado=realizado`}><IcMais tamanho={18} /> Registar treino de hoje</LinkBotao>
        </div>
      </div>

      <div className="navegar-semana cartao">
        <button className="botao-icone" aria-label="Semana anterior" onClick={() => irPara(somarDias(segunda, -7))}><IcVoltar /></button>
        <div className="navegar-centro">
          <strong>Semana {numeroSemana(segunda)}</strong>
          <span className="detalhe">{formatarData(segunda)} – {formatarData(somarDias(segunda, 6))}</span>
          {!estaSemana && <button className="link" onClick={() => irPara(hojeISO())}>Voltar a esta semana</button>}
        </div>
        <button className="botao-icone" aria-label="Semana seguinte" onClick={() => irPara(somarDias(segunda, 7))}><IcSeguinte /></button>
      </div>

      <Erro mensagem={erro} />

      <section className="cartao formulario">
        <div className="cabecalho-secao sem-margem">
          <h2>Objetivos da semana</h2>
          {estadoGravacao === 'a-guardar' && <span className="detalhe">A guardar…</span>}
          {estadoGravacao === 'guardado' && <span className="guardado">Guardado</span>}
        </div>
        <textarea rows={3} value={objetivos} onChange={(e) => { setObjetivos(e.target.value); setEstadoGravacao('') }} onBlur={guardarObjetivos}
          placeholder={`O que quer trabalhar com ${cao.nome} esta semana? (guarda sozinho)`} aria-label="Objetivos da semana" />
        {treinos && treinos.length + fitness.length > 0 && (
          <div className="contadores">
            <span><strong>{contar('planeado')}</strong> por fazer</span>
            <span><strong>{contar('realizado')}</strong> realizados</span>
            <span><strong>{contar('cancelado')}</strong> cancelados</span>
            {descansos > 0 && <span><strong>{descansos}</strong> {descansos === 1 ? 'dia' : 'dias'} de descanso</span>}
            {fitnessFeitos > 0 && <span><strong>{fitnessFeitos}</strong> fitness</span>}
          </div>
        )}
      </section>

      {!treinos ? <Carregando /> : (
        <div className="dias-semana">
          {dias.map((d) => {
            const doDia = treinos.filter((t) => t.data === d.iso)
            const provasDia = provas.filter((p) => p.data === d.iso)
            const fitnessDia = fitness.filter((f) => f.data === d.iso)
            const gridsDia = grids.filter((g) => g.data === d.iso)
            return (
              <section key={d.iso} className={`cartao dia-semana ${d.hoje ? 'hoje' : ''}`}>
                <div className="dia-cabecalho">
                  <span className="dia-semana-nome">{d.dia} <span className="detalhe">{formatarData(d.iso).slice(0, 5)}</span>{d.hoje && <span className="etiqueta">Hoje</span>}</span>
                  <span className="links-dia">
                    {/* Hoje e dias passados: registar o que se fez. Dias futuros: planear. */}
                    {d.iso <= hojeISO()
                      ? <Link to={`/agility/treino/novo?cao=${cao.id}&data=${d.iso}&estado=realizado`} className="link" aria-label={`Registar treino em ${d.dia}`}>+ Treino</Link>
                      : <Link to={`/agility/treino/novo?cao=${cao.id}&data=${d.iso}`} className="link" aria-label={`Planear para ${d.dia}`}>+ Planear</Link>}
                    <Link to={`/agility/grids/novo?cao=${cao.id}&data=${d.iso}&dia=1`} className="link" aria-label={`Grids em ${d.dia}`}>+ Grids</Link>
                    <Link to={`/fitness/sessao/nova?cao=${cao.id}&data=${d.iso}`} className="link link-fitness" aria-label={`Fitness em ${d.dia}`}>+ Fitness</Link>
                    <Link to={`/provas/nova?cao=${cao.id}&data=${d.iso}`} className="link" aria-label={`Prova em ${d.dia}`}>+ Prova</Link>
                  </span>
                </div>
                {doDia.length + provasDia.length + fitnessDia.length + gridsDia.length === 0 ? <p className="detalhe sem-treino">Sem treino</p> : (
                  <div className="lista-treinos">
                    {provasDia.map((p) => <ResumoCompeticao key={p.id} c={p} mostrarData={false} />)}
                    {doDia.map((t) => <ResumoTreino key={t.id} t={t} competencias={competencias} mostrarData={false} />)}
                    {gridsDia.map((g) => <ResumoGrid key={g.id} t={g} exercicios={exerciciosGrids} mostrarData={false} />)}
                    {fitnessDia.map((f) => <ResumoFitness key={f.id} s={f} mostrarData={false} />)}
                  </div>
                )}
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}
