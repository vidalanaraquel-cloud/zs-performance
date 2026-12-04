import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { NOMES_AREA, type Cao, type Competicao, type Objetivo, type SessaoFitness, type Treino } from '../lib/tipos'
import { SELECAO_FITNESS } from '../lib/fitness'
import { ResumoFitness } from '../componentes/Fitness'
import { SELECAO_TREINO, useCompetencias } from '../lib/dados'
import { ResumoTreino } from '../componentes/Treinos'
import { ResumoCompeticao, SELECAO_COMPETICAO, tituloProva } from '../componentes/Competicoes'
import { formatarData, hojeISO, idade, numeroSemana, semanaAtual } from '../lib/datas'
import { Carregando, FotoCao, LinkBotao, Vazio } from '../componentes/Comuns'
import { IcAlvo, IcMais, IcTrofeu } from '../componentes/Icones'

function saudacao() {
  const h = Number(new Intl.DateTimeFormat('pt-PT', { timeZone: 'Europe/Lisbon', hour: 'numeric', hour12: false }).format(new Date()))
  return h < 6 ? 'Boa noite' : h < 13 ? 'Bom dia' : h < 20 ? 'Boa tarde' : 'Boa noite'
}

export default function Inicio() {
  const semana = semanaAtual()
  const inicioSemana = semana[0].iso
  const fimSemana = semana[6].iso
  const hoje = hojeISO()
  const [caes, setCaes] = useState<Cao[] | null>(null)
  const [objetivos, setObjetivos] = useState<Objetivo[] | null>(null)
  const [treinosSemana, setTreinosSemana] = useState<Treino[] | null>(null)
  const competencias = useCompetencias()
  const [provasSemana, setProvasSemana] = useState<Competicao[]>([])
  const [proximas, setProximas] = useState<Competicao[] | null>(null)
  const [fitnessSemana, setFitnessSemana] = useState<SessaoFitness[]>([])

  useEffect(() => {
    supabase.from('caes').select('*').eq('ativo', true).order('criado_em').then(({ data }) => setCaes(data ?? []))
    supabase.from('objetivos').select('*').eq('estado', 'ativo').order('data_alvo', { nullsFirst: false }).limit(6).then(({ data }) => setObjetivos(data ?? []))
    supabase.from('treinos_agility').select(SELECAO_TREINO).gte('data', inicioSemana).lte('data', fimSemana).order('data').order('criado_em')
      .then(({ data }) => setTreinosSemana((data as Treino[]) ?? []))
    supabase.from('competicoes').select(SELECAO_COMPETICAO).gte('data', inicioSemana).lte('data', fimSemana).in('estado', ['planeada', 'inscrita', 'realizada'])
      .then(({ data }) => setProvasSemana((data as Competicao[]) ?? []))
    supabase.from('competicoes').select(SELECAO_COMPETICAO).in('estado', ['planeada', 'inscrita']).gte('data', hojeISO()).order('data').limit(5)
      .then(({ data }) => setProximas((data as Competicao[]) ?? []))
    supabase.from('sessoes_fitness').select(SELECAO_FITNESS).gte('data', inicioSemana).lte('data', fimSemana).order('data').order('criado_em')
      .then(({ data }) => setFitnessSemana((data as SessaoFitness[]) ?? []))
  }, [inicioSemana, fimSemana])

  const nomeCao = (id: string | null) => caes?.find((c) => c.id === id)?.nome
  const caoDe = (id: string) => caes?.find((c) => c.id === id)

  return (
    <div className="pagina">
      <h1 className="titulo-pagina">A Team</h1>
      <p className="subtitulo">{saudacao()}, Ana! Toque num cão para ver tudo dele.</p>

      {caes === null || treinosSemana === null ? <Carregando /> : caes.length === 0 ? (
        <Vazio titulo="Ainda não tem cães registados" texto="Comece por criar o perfil do Zybú e do Otto." acao={<LinkBotao para="/agility/novo"><IcMais tamanho={18} /> Criar o primeiro cão</LinkBotao>} />
      ) : (
        <div className="grelha-equipa">
          {caes.map((c) => {
            const treinosHoje = treinosSemana.filter((t) => t.cao_id === c.id && t.data === hoje && t.estado !== 'cancelado')
            const fitnessHoje = fitnessSemana.filter((f) => f.cao_id === c.id && f.data === hoje && f.estado !== 'cancelado')
            const provasHoje = provasSemana.filter((p) => p.cao_id === c.id && p.data === hoje)
            const nada = treinosHoje.length + fitnessHoje.length + provasHoje.length === 0
            return (
              <section key={c.id} className="cartao cao-equipa" style={{ borderTopColor: c.cor_calendario }}>
                <Link to={`/agility/${c.id}`} className="cao-equipa-topo">
                  <FotoCao caminho={c.foto_caminho} nome={c.nome} tamanho={88} />
                  <div>
                    <h2 style={{ color: c.cor_calendario }}>{c.nome}</h2>
                    <p className="detalhe">{[c.raca, idade(c.data_nascimento)].filter(Boolean).join(' · ') || 'Sem detalhes ainda'}</p>
                    {c.grau_competicao && <span className="etiqueta">{c.grau_competicao}</span>}
                    {c.categoria_competicao && <span className="etiqueta">{c.categoria_competicao}</span>}
                  </div>
                </Link>
                <div className="cao-equipa-hoje">
                  <h3>Hoje</h3>
                  {nada ? <p className="detalhe">Nada registado nem planeado.</p> : (
                    <div className="lista-treinos">
                      {treinosHoje.map((t) => <ResumoTreino key={t.id} t={t} competencias={competencias} mostrarData={false} />)}
                      {fitnessHoje.map((f) => <ResumoFitness key={f.id} s={f} mostrarData={false} />)}
                      {provasHoje.map((p) => <ResumoCompeticao key={p.id} c={p} mostrarData={false} />)}
                    </div>
                  )}
                </div>
                <div className="acoes cao-equipa-acoes">
                  <Link to={`/agility/treino/novo?cao=${c.id}&data=${hoje}&estado=realizado`} className="botao botao-agility pequeno"><IcMais tamanho={16} /> Treino</Link>
                  <Link to={`/fitness/sessao/nova?cao=${c.id}&data=${hoje}&estado=realizado`} className="botao botao-fitness pequeno"><IcMais tamanho={16} /> Fitness</Link>
                  <Link to={`/agility/${c.id}/semana`} className="botao botao-secundario pequeno">Semana</Link>
                </div>
              </section>
            )
          })}
        </div>
      )}
      {caes && caes.length > 0 && <Link to="/agility/novo" className="link">+ Acrescentar outro cão</Link>}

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
            <h2><IcTrofeu tamanho={20} /> Próximas competições</h2>
            <Link to="/agility/competicoes" className="link">Ver todas</Link>
          </div>
          {proximas === null ? null : proximas.length === 0 ? (
            <Vazio titulo="Sem competições marcadas" acao={<Link to="/agility/competicao/nova" className="botao botao-agility pequeno">Marcar prova</Link>} />
          ) : (
            <div className="lista-treinos">{proximas.map((p) => <ResumoCompeticao key={p.id} c={p} cao={caoDe(p.cao_id)} mostrarCao />)}</div>
          )}
        </section>
      </div>
    </div>
  )
}
