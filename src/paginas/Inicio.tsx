import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { NOMES_AREA, type Cao, type Competicao, type Objetivo, type SessaoFitness, type Treino } from '../lib/tipos'
import { proximoModelo, SELECAO_FITNESS, useProgramas } from '../lib/fitness'
import { ResumoFitness } from '../componentes/Fitness'
import { SELECAO_TREINO, useCompetencias } from '../lib/dados'
import { ResumoTreino } from '../componentes/Treinos'
import { ResumoCompeticao, SELECAO_COMPETICAO, tituloProva } from '../componentes/Competicoes'
import { formatarData, hojeISO, numeroSemana, semanaAtual } from '../lib/datas'
import { FotoCao, Vazio } from '../componentes/Comuns'
import { IcAgility, IcAlvo, IcEvolucao, IcFitness, IcTrofeu } from '../componentes/Icones'

function saudacao() {
  const h = Number(new Intl.DateTimeFormat('pt-PT', { timeZone: 'Europe/Lisbon', hour: 'numeric', hour12: false }).format(new Date()))
  return h < 6 ? 'Boa noite' : h < 13 ? 'Bom dia' : h < 20 ? 'Boa tarde' : 'Boa noite'
}

export default function Inicio() {
  const semana = semanaAtual()
  const inicioSemana = semana[0].iso
  const fimSemana = semana[6].iso
  const [caes, setCaes] = useState<Cao[] | null>(null)
  const [objetivos, setObjetivos] = useState<Objetivo[] | null>(null)
  const [treinosSemana, setTreinosSemana] = useState<Treino[] | null>(null)
  const [recentes, setRecentes] = useState<Treino[] | null>(null)
  const competencias = useCompetencias()
  const [provasSemana, setProvasSemana] = useState<Competicao[]>([])
  const [proximas, setProximas] = useState<Competicao[] | null>(null)
  const [fitnessSemana, setFitnessSemana] = useState<SessaoFitness[]>([])
  const [fitnessFeito, setFitnessFeito] = useState<Pick<SessaoFitness, 'cao_id' | 'modelo_id' | 'estado'>[]>([])
  const { modelos } = useProgramas()

  useEffect(() => {
    supabase.from('caes').select('*').eq('ativo', true).order('criado_em').then(({ data }) => setCaes(data ?? []))
    supabase.from('objetivos').select('*').eq('estado', 'ativo').order('data_alvo', { nullsFirst: false }).limit(6).then(({ data }) => setObjetivos(data ?? []))
    supabase.from('treinos_agility').select(SELECAO_TREINO).gte('data', inicioSemana).lte('data', fimSemana).order('data').order('criado_em')
      .then(({ data }) => setTreinosSemana((data as Treino[]) ?? []))
    supabase.from('treinos_agility').select(SELECAO_TREINO).eq('estado', 'realizado').neq('categoria', 'descanso').order('data', { ascending: false }).order('atualizado_em', { ascending: false }).limit(5)
      .then(({ data }) => setRecentes((data as Treino[]) ?? []))
    supabase.from('competicoes').select('*').gte('data', inicioSemana).lte('data', fimSemana).in('estado', ['planeada', 'inscrita', 'realizada'])
      .then(({ data }) => setProvasSemana((data as Competicao[]) ?? []))
    supabase.from('competicoes').select(SELECAO_COMPETICAO).in('estado', ['planeada', 'inscrita']).gte('data', hojeISO()).order('data').limit(5)
      .then(({ data }) => setProximas((data as Competicao[]) ?? []))
    supabase.from('sessoes_fitness').select(SELECAO_FITNESS).gte('data', inicioSemana).lte('data', fimSemana).order('data').order('criado_em')
      .then(({ data }) => setFitnessSemana((data as SessaoFitness[]) ?? []))
    supabase.from('sessoes_fitness').select('cao_id, modelo_id, estado').eq('estado', 'realizado').eq('categoria', 'treino')
      .then(({ data }) => setFitnessFeito(data ?? []))
  }, [inicioSemana, fimSemana])

  const nomeCao = (id: string | null) => caes?.find((c) => c.id === id)?.nome
  const caoDe = (id: string) => caes?.find((c) => c.id === id)
  const planeados = (treinosSemana ?? []).filter((t) => t.estado === 'planeado' && t.categoria !== 'descanso')
  const realizados = (treinosSemana ?? []).filter((t) => t.estado === 'realizado' && t.categoria !== 'descanso')
  const fitnessPlaneado = fitnessSemana.filter((f) => f.estado === 'planeado' && f.categoria !== 'descanso')

  return (
    <div className="pagina">
      <h1 className="titulo-pagina">{saudacao()}, Ana</h1>

      <section className="cartao semana">
        <div className="cabecalho-secao">
          <h2>Semana {numeroSemana(semana[0].iso)}</h2>
          <span className="detalhe">{formatarData(semana[0].iso)} – {formatarData(semana[6].iso)}</span>
        </div>
        <div className="dias">
          {semana.map((d) => (
            <div key={d.iso} className={`dia ${d.hoje ? 'hoje' : ''}`}>
              <span className="dia-nome">{d.dia}</span>
              <span className="dia-numero">{d.numero}</span>
              <span className="dia-pontos">
                {(treinosSemana ?? []).filter((t) => t.data === d.iso && t.estado !== 'cancelado' && t.categoria !== 'descanso').map((t) => (
                  <span key={t.id} className={`dia-ponto ${t.estado}`} style={{ background: t.estado === 'realizado' ? caoDe(t.cao_id)?.cor_calendario : undefined, borderColor: caoDe(t.cao_id)?.cor_calendario }} title={`${nomeCao(t.cao_id)}: ${t.estado}`} />
                ))}
                {fitnessSemana.filter((f) => f.data === d.iso && f.estado !== 'cancelado' && f.categoria !== 'descanso').map((f) => (
                  <span key={f.id} className={`dia-ponto fitness ${f.estado}`} style={{ background: f.estado === 'realizado' ? caoDe(f.cao_id)?.cor_calendario : undefined, borderColor: caoDe(f.cao_id)?.cor_calendario }} title={`${nomeCao(f.cao_id)}: fitness ${f.estado}`} />
                ))}
                {provasSemana.filter((p) => p.data === d.iso).map((p) => (
                  <span key={p.id} className={`dia-prova ${p.estado}`} style={{ color: caoDe(p.cao_id)?.cor_calendario }} title={`${nomeCao(p.cao_id)}: ${tituloProva(p)}${p.estado === 'planeada' ? ' (planeada)' : ''}`}><IcTrofeu tamanho={12} /></span>
                ))}
              </span>
            </div>
          ))}
        </div>
      </section>

      <div className="grelha-areas">
        <Link to="/agility" className="cartao area area-agility">
          <div className="area-icone"><IcAgility /></div>
          <div className="area-corpo">
            <h2>Agility</h2>
            {caes === null ? <p className="detalhe">…</p> : caes.length === 0 ? <p className="detalhe">Crie o perfil dos seus cães</p> : (
              <div className="area-caes">
                {caes.map((c) => (
                  <span key={c.id} className="mini-cao"><FotoCao caminho={c.foto_caminho} nome={c.nome} tamanho={40} /> {c.nome}</span>
                ))}
              </div>
            )}
          </div>
        </Link>
        <Link to="/fitness" className="cartao area area-fitness">
          <div className="area-icone"><IcFitness /></div>
          <div className="area-corpo">
            <h2>Fitness</h2>
            {!caes || !modelos ? <p className="detalhe">…</p> : modelos.length === 0 ? <p className="detalhe">Preparação física dos cães</p> : caes.map((c) => {
              const prox = proximoModelo(modelos, fitnessFeito, c.id)
              return <p key={c.id} className="detalhe"><strong style={{ color: c.cor_calendario }}>{c.nome}</strong>: {prox ? `próximo treino ${prox.semana}.${prox.numero}${prox.tipo ? ` · ${prox.tipo}` : ''}` : 'programa completo'}</p>
            })}
          </div>
        </Link>
        <Link to="/evolucao" className="cartao area area-evolucao">
          <div className="area-icone"><IcEvolucao /></div>
          <div className="area-corpo"><h2>Balanço e evolução</h2><p className="detalhe">Balanços e gráficos: em breve</p></div>
        </Link>
      </div>

      <div className="grelha-painel">
        <section className="cartao painel">
          <div className="cabecalho-secao">
            <h2><IcAlvo tamanho={20} /> Objetivos atuais</h2>
            <Link to="/objetivos" className="link">Ver todos</Link>
          </div>
          {objetivos === null ? null : objetivos.length === 0 ? (
            <Vazio titulo="Sem objetivos ativos" acao={<Link to="/objetivos?novo=agility" className="botao botao-agility pequeno">Criar objetivo</Link>} />
          ) : (
            <ul className="lista-simples">
              {objetivos.map((o) => (
                <li key={o.id}>
                  <span className={`ponto fundo-${o.area === 'global' ? 'evolucao' : o.area}`} />
                  <span className="lista-texto"><strong>{o.titulo}</strong>
                    <span className="detalhe">{o.cao_id ? nomeCao(o.cao_id) ?? NOMES_AREA[o.area] : NOMES_AREA[o.area]}{o.data_alvo ? ` · até ${formatarData(o.data_alvo)}` : ''}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="cartao painel">
          <div className="cabecalho-secao">
            <h2>Treinos planeados</h2>
            <span className="detalhe">por fazer esta semana</span>
          </div>
          {treinosSemana === null ? null : planeados.length + fitnessPlaneado.length === 0 ? (
            <Vazio titulo="Sem treinos por fazer esta semana" texto="Planeie a semana na página de cada cão."
              acao={caes && caes.length > 0 ? <div className="acoes centro">{caes.map((c) => <Link key={c.id} to={`/agility/${c.id}/semana`} className="botao botao-secundario pequeno">Semana de {c.nome}</Link>)}</div> : undefined} />
          ) : (
            <div className="lista-treinos">
              {planeados.map((t) => <ResumoTreino key={t.id} t={t} cao={caoDe(t.cao_id)} competencias={competencias} mostrarCao />)}
              {fitnessPlaneado.map((f) => <ResumoFitness key={f.id} s={f} cao={caoDe(f.cao_id)} mostrarCao />)}
            </div>
          )}
        </section>
        <section className="cartao painel">
          <div className="cabecalho-secao">
            <h2>Treinos realizados</h2>
            <span className="detalhe">esta semana: <strong>{realizados.length}</strong></span>
          </div>
          {recentes === null ? null : recentes.length === 0 ? (
            <Vazio titulo="Ainda sem treinos registados" acao={<Link to="/agility/treino/novo?estado=realizado" className="botao botao-agility pequeno">Registar treino</Link>} />
          ) : (
            <>
              <div className="lista-treinos">{recentes.map((t) => <ResumoTreino key={t.id} t={t} cao={caoDe(t.cao_id)} competencias={competencias} mostrarCao />)}</div>
              <Link to="/agility/diario" className="link ver-mais">Abrir o diário</Link>
            </>
          )}
        </section>
        <section className="cartao painel">
          <div className="cabecalho-secao">
            <h2><IcTrofeu tamanho={20} /> Próximas competições</h2>
            <Link to="/agility/competicoes" className="link">Ver todas</Link>
          </div>
          {proximas === null ? null : proximas.length === 0 ? (
            <Vazio titulo="Sem competições marcadas" acao={<Link to="/agility/competicao/nova" className="botao botao-agility pequeno">Marcar prova</Link>} />
          ) : (
            <div className="lista-treinos">{proximas.map((p) => <ResumoCompeticao key={p.id} c={p} cao={caoDe(p.cao_id)} mostrarCao />)}</div>
          )}
        </section>
        <section className="cartao painel largo">
          <h2>Atividade recente</h2>
          <Vazio titulo="Ainda não há atividade" texto="Aqui vai aparecer o resumo dos últimos treinos e sessões." />
        </section>
      </div>
    </div>
  )
}
