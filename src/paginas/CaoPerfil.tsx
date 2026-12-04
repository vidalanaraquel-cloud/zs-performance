import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { SELECAO_TREINO, useCompetencias } from '../lib/dados'
import type { Cao, Competicao, Objetivo, SessaoFitness, Treino } from '../lib/tipos'
import { proximoModelo, SELECAO_FITNESS, tituloModelo, useProgramas } from '../lib/fitness'
import { ResumoFitness } from '../componentes/Fitness'
import { formatarData, hojeISO, idade, segundaDe, somarDias } from '../lib/datas'
import { Carregando, Erro, FotoCao, LinkBotao, Vazio, traduzirErro } from '../componentes/Comuns'
import { ResumoTreino } from '../componentes/Treinos'
import { ResumoCompeticao, SELECAO_COMPETICAO } from '../componentes/Competicoes'
import { IcCalendario, IcDiario, IcEditar, IcFitness, IcMais, IcTrofeu, IcVoltar } from '../componentes/Icones'

export default function CaoPerfil() {
  const { id } = useParams()
  const competencias = useCompetencias()
  const [cao, setCao] = useState<Cao | null>(null)
  const [objetivos, setObjetivos] = useState<Objetivo[]>([])
  const [semana, setSemana] = useState<Treino[]>([])
  const [ultimos, setUltimos] = useState<Treino[] | null>(null)
  const [provas, setProvas] = useState<Competicao[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [fitness, setFitness] = useState<SessaoFitness[] | null>(null)
  const [fitnessFeito, setFitnessFeito] = useState<Pick<SessaoFitness, 'cao_id' | 'modelo_id' | 'estado'>[]>([])
  const { modelos } = useProgramas()

  useEffect(() => {
    supabase.from('caes').select('*').eq('id', id!).single().then(({ data, error }) => {
      if (error) setErro(traduzirErro(error))
      setCao(data)
    })
    supabase.from('objetivos').select('*').eq('cao_id', id!).eq('estado', 'ativo').order('data_alvo', { nullsFirst: false }).then(({ data }) => setObjetivos(data ?? []))
    const seg = segundaDe(hojeISO())
    supabase.from('treinos_agility').select(SELECAO_TREINO).eq('cao_id', id!).gte('data', seg).lte('data', somarDias(seg, 6)).order('data')
      .then(({ data }) => setSemana((data as Treino[]) ?? []))
    supabase.from('treinos_agility').select(SELECAO_TREINO).eq('cao_id', id!).eq('estado', 'realizado').order('data', { ascending: false }).limit(5)
      .then(({ data }) => setUltimos((data as Treino[]) ?? []))
    supabase.from('competicoes').select(SELECAO_COMPETICAO).eq('cao_id', id!).order('data', { ascending: false }).limit(50)
      .then(({ data }) => setProvas((data as Competicao[]) ?? []))
    supabase.from('sessoes_fitness').select(SELECAO_FITNESS).eq('cao_id', id!).neq('categoria', 'descanso').lte('data', hojeISO()).order('data', { ascending: false }).order('criado_em', { ascending: false }).limit(5)
      .then(({ data }) => setFitness((data as SessaoFitness[]) ?? []))
    supabase.from('sessoes_fitness').select('cao_id, modelo_id, estado').eq('cao_id', id!).eq('estado', 'realizado').eq('categoria', 'treino')
      .then(({ data }) => setFitnessFeito(data ?? []))
  }, [id])

  if (erro) return <div className="pagina"><Erro mensagem={erro} /></div>
  if (!cao) return <div className="pagina"><Carregando /></div>

  const dados = [
    ['Raça', cao.raca],
    ['Nascimento', cao.data_nascimento ? `${formatarData(cao.data_nascimento)} (${idade(cao.data_nascimento)})` : null],
    ['Grau', cao.grau_competicao],
    ['Categoria', cao.categoria_competicao],
    ['Altura', cao.altura_cm ? `${String(cao.altura_cm).replace('.', ',')} cm` : null],
  ].filter(([, v]) => v)
  const porFazer = semana.filter((t) => t.estado === 'planeado').length
  const feitos = semana.filter((t) => t.estado === 'realizado').length
  const hoje = hojeISO()
  const proximas = (provas ?? []).filter((p) => (p.estado === 'planeada' || p.estado === 'inscrita') && p.data >= hoje).sort((a, b) => a.data.localeCompare(b.data))
  const proxFitness = modelos && modelos.length ? proximoModelo(modelos, fitnessFeito, cao.id) : null
  const ultimasProvas = (provas ?? []).filter((p) => p.estado === 'realizada').slice(0, 3)

  return (
    <div className="pagina">
      <Link to="/" className="voltar"><IcVoltar tamanho={18} /> A Team</Link>
      <div className="perfil-topo cartao" style={{ borderTopColor: cao.cor_calendario }}>
        <FotoCao caminho={cao.foto_caminho} nome={cao.nome} tamanho={140} />
        <div className="perfil-info">
          <h1 style={{ color: cao.cor_calendario }}>{cao.nome}</h1>
          {!cao.ativo && <span className="etiqueta cinza">Inativo</span>}
          <dl>
            {dados.map(([k, v]) => (<div key={k}><dt>{k}</dt><dd>{v}</dd></div>))}
          </dl>
          {cao.notas && <p className="notas">{cao.notas}</p>}
          <LinkBotao para={`/agility/${cao.id}/editar`} cor="secundario"><IcEditar tamanho={16} /> Editar perfil</LinkBotao>
        </div>
      </div>

      <div className="grelha-atalhos">
        <Link to={`/agility/treino/novo?cao=${cao.id}&data=${hoje}&estado=realizado`} className="cartao atalho">
          <span className="atalho-icone"><IcMais /></span>
          <span><strong>Registar treino de hoje</strong><span className="detalhe">Agility, descanso ou trilho</span></span>
        </Link>
        <Link to={`/fitness/sessao/nova?cao=${cao.id}&data=${hoje}&estado=realizado`} className="cartao atalho atalho-fitness">
          <span className="atalho-icone"><IcFitness /></span>
          <span><strong>Registar fitness de hoje</strong><span className="detalhe">{proxFitness ? `Próximo: ${tituloModelo(proxFitness)}` : 'Preparação física'}</span></span>
        </Link>
        <Link to={`/agility/${cao.id}/semana`} className="cartao atalho">
          <span className="atalho-icone"><IcCalendario /></span>
          <span><strong>Semana</strong>
            <span className="detalhe">{semana.length === 0 ? 'Planear treinos, fitness e provas' : `Esta semana: ${feitos} feitos, ${porFazer} por fazer`}</span>
          </span>
        </Link>
        <Link to={`/agility/diario?cao=${cao.id}`} className="cartao atalho">
          <span className="atalho-icone"><IcDiario /></span>
          <span><strong>Diário de treinos</strong><span className="detalhe">Consultar treinos anteriores</span></span>
        </Link>
        <Link to={`/agility/competicoes?cao=${cao.id}`} className="cartao atalho">
          <span className="atalho-icone"><IcTrofeu /></span>
          <span><strong>Competições</strong><span className="detalhe">{proximas.length ? `Próxima: ${formatarData(proximas[0].data)}` : 'Provas e resultados'}</span></span>
        </Link>
      </div>

      <section className="secao">
        <div className="cabecalho-secao">
          <h2>Últimos treinos</h2>
          {ultimos && ultimos.length > 0 && <Link to={`/agility/diario?cao=${cao.id}`} className="link">Ver todos</Link>}
        </div>
        {!ultimos ? <Carregando /> : ultimos.length === 0 ? <Vazio titulo={`Ainda sem treinos registados para ${cao.nome}`} /> : (
          <div className="lista-treinos">{ultimos.map((t) => <ResumoTreino key={t.id} t={t} competencias={competencias} />)}</div>
        )}
      </section>

      <section className="secao">
        <div className="cabecalho-secao">
          <h2>Competições</h2>
          <Link to={`/agility/competicao/nova?cao=${cao.id}`} className="link">+ Nova prova</Link>
        </div>
        {!provas ? <Carregando /> : proximas.length + ultimasProvas.length === 0 ? <Vazio titulo={`Ainda sem provas para ${cao.nome}`} /> : (
          <div className="lista-treinos">
            {[...proximas, ...ultimasProvas].map((p) => <ResumoCompeticao key={p.id} c={p} />)}
            <Link to={`/agility/competicoes?cao=${cao.id}`} className="link ver-mais">Ver todas</Link>
          </div>
        )}
      </section>

      <section className="secao">
        <div className="cabecalho-secao">
          <h2>Fitness</h2>
          <Link to={`/fitness?cao=${cao.id}`} className="link">Abrir Fitness</Link>
        </div>
        {!fitness ? <Carregando /> : fitness.length === 0 ? <Vazio titulo={`Ainda sem fitness registado para ${cao.nome}`} /> : (
          <div className="lista-treinos">{fitness.map((f) => <ResumoFitness key={f.id} s={f} />)}</div>
        )}
      </section>

      <section className="secao">
        <div className="cabecalho-secao">
          <h2>Objetivos ativos</h2>
          <Link to={`/objetivos?novo=agility&cao=${cao.id}`} className="link">+ Novo objetivo</Link>
        </div>
        {objetivos.length === 0 ? <Vazio titulo={`Sem objetivos ativos para ${cao.nome}`} /> : (
          <ul className="lista-objetivos">
            {objetivos.map((o) => (
              <li key={o.id} className="cartao objetivo"><strong>{o.titulo}</strong>{o.data_alvo && <span className="detalhe">até {formatarData(o.data_alvo)}</span>}</li>
            ))}
          </ul>
        )}
      </section>

      <div className="grelha-reservada">
        <div className="cartao reservado">
          <h3>Evolução</h3>
          <p className="detalhe">Chega na etapa 6.</p>
        </div>
      </div>
    </div>
  )
}
