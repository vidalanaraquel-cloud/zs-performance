import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { pacote } from '../lib/pacote'
import { umPorCao } from '../lib/marcas'
import { juntarTreinosDia } from '../lib/treinosDia'
import type { Cao, Competicao, SessaoFitness, Treino } from '../lib/tipos'
import { SELECAO_FITNESS } from '../lib/fitness'
import { PlanoHojeFitness, ResumoFitness } from '../componentes/Fitness'
import { SELECAO_TREINO, useCompetencias } from '../lib/dados'
import { PlanoHoje, ResumoTreinosDia } from '../componentes/Treinos'
import { ResumoCompeticao, ResumoProva, SELECAO_COMPETICAO, tituloProva } from '../componentes/Competicoes'
import { formatarData, hojeISO, idade, numeroSemana, semanaAtual } from '../lib/datas'
import { Carregando, FotoCao, LinkBotao, Vazio } from '../componentes/Comuns'
import { IcMais, IcMontanha, IcTrofeu } from '../componentes/Icones'
import { AvisoFitness } from '../componentes/AvisoFitness'
import { AvisoDescanso } from '../componentes/AvisoDescanso'
import { AvisoFoco } from '../componentes/AvisoFoco'
import { AvisoPrecisaDescanso } from '../componentes/AvisoPrecisaDescanso'
import { AvisoInscricao } from '../componentes/AvisoInscricao'
import { AvisoSaude } from '../componentes/AvisoSaude'
import { PlanoHojeGrids, ResumoGrid, cancelarPlano } from '../componentes/GridsTreinos'
import { useGrids } from '../lib/grids'
import type { TreinoGrid } from '../lib/gridsTreinos'
import { AvisoGrau } from '../componentes/AvisoGrau'
import { AvisoPorApontar } from '../componentes/AvisoPorApontar'
import { SemanaCompleta } from '../componentes/SemanaCompleta'
import { AvisoProva } from '../componentes/AvisoProva'
import { AvisoBarf } from '../componentes/BarfInicio'
import type { MotivoTipo } from '../lib/motivos'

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
  const [treinosSemana, setTreinosSemana] = useState<Treino[] | null>(null)
  const competencias = useCompetencias()
  const [provasSemana, setProvasSemana] = useState<Competicao[]>([])
  const [proximas, setProximas] = useState<Competicao[] | null>(null)
  const [fitnessSemana, setFitnessSemana] = useState<SessaoFitness[]>([])
  const [gridsSemana, setGridsSemana] = useState<TreinoGrid[]>([])
  const exerciciosGrids = useGrids()
  const [recarregar, setRecarregar] = useState(0)

  useEffect(() => {
    supabase.from('caes').select('*').eq('ativo', true).order('criado_em').then(({ data }) => setCaes(data ?? []))
    supabase.from('treinos_agility').select(SELECAO_TREINO).gte('data', inicioSemana).lte('data', fimSemana).order('data').order('criado_em')
      .then(({ data }) => setTreinosSemana((data as Treino[]) ?? []))
    // As provas vêm no mesmo pacote que os avisos (uma só ida à internet para tudo)
    pacote().then((db) => {
      db.from('competicoes').select(SELECAO_COMPETICAO).gte('data', inicioSemana).lte('data', fimSemana).in('estado', ['planeada', 'inscrita', 'realizada'])
        .then(({ data }) => setProvasSemana((data as unknown as Competicao[]) ?? []))
      db.from('competicoes').select(SELECAO_COMPETICAO).in('estado', ['planeada', 'inscrita']).gte('data', hojeISO()).order('data').limit(20)
        .then(({ data }) => setProximas((data as unknown as Competicao[]) ?? []))
    })
    supabase.from('sessoes_fitness').select(SELECAO_FITNESS).gte('data', inicioSemana).lte('data', fimSemana).order('data').order('criado_em')
      .then(({ data }) => setFitnessSemana((data as SessaoFitness[]) ?? []))
    supabase.from('treinos_grids').select('*').gte('data', inicioSemana).lte('data', fimSemana).order('data').order('criado_em')
      .then(({ data }) => setGridsSemana((data as TreinoGrid[]) ?? []))
  }, [inicioSemana, fimSemana, recarregar])

  async function cancelarTreino(id: string, motivo: MotivoTipo, texto: string) {
    const { error } = await supabase.from('treinos_agility').update({ estado: 'cancelado', motivo_tipo: motivo, observacoes: texto.trim() || null }).eq('id', id)
    if (error) { window.alert('Não foi possível guardar. Tente outra vez.'); return }
    setTreinosSemana((lista) => (lista ?? []).map((t) => (t.id === id ? { ...t, estado: 'cancelado' } : t)))
  }

  // Planos de Fitness e Grids de hoje: iguais ao do Agility (✓ Foi isto / ✗ Mudou), pedido da Ana 17/12
  async function cancelarFitness(id: string, motivo: MotivoTipo, texto: string) {
    if (await cancelarPlano('sessoes_fitness', id, motivo, texto)) setFitnessSemana((lista) => lista.map((f) => (f.id === id ? { ...f, estado: 'cancelado' } : f)))
  }
  async function cancelarGrids(id: string, motivo: MotivoTipo, texto: string) {
    if (await cancelarPlano('treinos_grids', id, motivo, texto)) setGridsSemana((lista) => lista.map((g) => (g.id === id ? { ...g, estado: 'cancelado' } : g)))
  }

  const nomeCao = (id: string | null) => caes?.find((c) => c.id === id)?.nome
  const caoDe = (id: string) => caes?.find((c) => c.id === id)

  return (
    <div className="pagina">
      <h1 className="titulo-pagina">A Team</h1>
      <p className="subtitulo">{saudacao()}, Ana!</p>
      {caes && caes.length > 0 && <AvisoProva caes={caes} />}
      {caes && caes.length > 0 && <AvisoGrau caes={caes} />}
      {caes && caes.length > 0 && <AvisoSaude caes={caes} />}
      {caes && caes.length > 0 && <AvisoPorApontar caes={caes} aoMarcar={() => setRecarregar((n) => n + 1)} />}
      {caes && caes.length > 0 && <AvisoDescanso caes={caes} aoMarcar={() => setRecarregar((n) => n + 1)} />}
      {caes && caes.length > 0 && <AvisoFoco caes={caes} />}
      {caes && caes.length > 0 && <AvisoPrecisaDescanso caes={caes} aoMarcar={() => setRecarregar((n) => n + 1)} />}
      {caes && caes.length > 0 && <AvisoFitness caes={caes} comX />}
      {caes && caes.length > 0 && <AvisoInscricao caes={caes} aoMarcar={() => setRecarregar((n) => n + 1)} />}
      <AvisoBarf />

      {caes === null || treinosSemana === null ? <Carregando /> : caes.length === 0 ? (
        <Vazio titulo="Ainda não tem cães registados" texto="Comece por criar o perfil do Zybú e do Otto." acao={<LinkBotao para="/agility/novo"><IcMais tamanho={18} /> Criar o primeiro cão</LinkBotao>} />
      ) : (
        <div className="grelha-equipa">
          {caes.map((c) => {
            const treinosHoje = treinosSemana.filter((t) => t.cao_id === c.id && t.data === hoje && t.estado !== 'cancelado')
            const fitnessHoje = fitnessSemana.filter((f) => f.cao_id === c.id && f.data === hoje && f.estado !== 'cancelado')
            const provasHoje = provasSemana.filter((p) => p.cao_id === c.id && p.data === hoje)
            const gridsHoje = gridsSemana.filter((g) => g.cao_id === c.id && g.data === hoje && g.estado !== 'cancelado')
            const nada = treinosHoje.length + fitnessHoje.length + provasHoje.length + gridsHoje.length === 0
            return (
              <section key={c.id} className="cartao cao-equipa" style={{ borderTopColor: c.cor_calendario }}>
                <Link to={`/agility/${c.id}`} className="cao-equipa-topo">
                  <FotoCao caminho={c.foto_caminho} nome={c.nome} tamanho={88} />
                  <div>
                    <h2 style={{ color: c.cor_calendario }}>{c.nome}</h2>
                    <p className="detalhe">{[c.raca, idade(c.data_nascimento), c.grau_competicao, c.categoria_competicao].filter(Boolean).join(' · ') || 'Sem detalhes ainda'}</p>
                  </div>
                </Link>
                <div className="cao-equipa-hoje">
                  <h3>Hoje</h3>
                  {nada ? <p className="detalhe">Ainda não treinou.</p> : (
                    <div className="lista-treinos">
                      {juntarTreinosDia(treinosHoje).map(([t, ...mais]) => t.estado === 'planeado' && t.categoria !== 'descanso'
                        ? <PlanoHoje key={t.id} t={t} competencias={competencias} aoCancelar={(motivo, texto) => cancelarTreino(t.id, motivo, texto)} />
                        : <ResumoTreinosDia key={t.id} ts={[t, ...mais]} competencias={competencias} mostrarData={false} />)}
                      {gridsHoje.map((g) => g.estado === 'planeado'
                        ? <PlanoHojeGrids key={g.id} t={g} exercicios={exerciciosGrids} aoCancelar={(m, texto) => cancelarGrids(g.id, m, texto)} />
                        : <ResumoGrid key={g.id} t={g} exercicios={exerciciosGrids} mostrarData={false} />)}
                      {fitnessHoje.map((f) => f.estado === 'planeado' && f.categoria !== 'descanso'
                        ? <PlanoHojeFitness key={f.id} s={f} aoCancelar={(m, texto) => cancelarFitness(f.id, m, texto)} />
                        : <ResumoFitness key={f.id} s={f} mostrarData={false} />)}
                      {provasHoje.map((p) => <ResumoCompeticao key={p.id} c={p} mostrarData={false} />)}
                    </div>
                  )}
                </div>
                <div className="acoes cao-equipa-acoes">
                  <Link to={`/agility/treino/novo?cao=${c.id}&data=${hoje}&estado=realizado`} className="botao botao-agility pequeno"><IcMais tamanho={16} /> Treino</Link>
                  <Link to={`/agility/grids/novo?cao=${c.id}&data=${hoje}`} className="botao botao-grids pequeno"><IcMais tamanho={16} /> Grids</Link>
                  <Link to={`/fitness/sessao/nova?cao=${c.id}&data=${hoje}&estado=realizado`} className="botao botao-fitness pequeno"><IcMais tamanho={16} /> Fitness</Link>
                </div>
              </section>
            )
          })}
        </div>
      )}

      <section className="cartao semana">
        <div className="cabecalho-secao">
          <h2>Semana {numeroSemana(semana[0].iso)}</h2>
          <span className="detalhe">{formatarData(semana[0].iso)} – {formatarData(semana[6].iso)}</span>
        </div>
        <div className="dias">
          {semana.map((d) => {
            // Orientação rápida (pedido da Ana, 21/12): dia com prova inscrita a dourado; dia com algo planeado a azul
            const temProva = provasSemana.some((p) => p.data === d.iso && p.estado === 'inscrita')
            const temPlano = [...(treinosSemana ?? []), ...gridsSemana, ...fitnessSemana].some((x) => x.data === d.iso && x.estado === 'planeado' && !('categoria' in x && x.categoria === 'descanso'))
            const treinosDia = (treinosSemana ?? []).filter((t) => t.data === d.iso && t.estado !== 'cancelado' && t.categoria !== 'descanso')
            return (
            <div key={d.iso} className={`dia ${d.hoje ? 'hoje' : ''} ${temProva ? 'com-prova' : temPlano ? 'com-plano' : ''}`}>
              <span className="dia-nome">{d.dia}</span>
              <span className="dia-numero">{d.numero}</span>
              <span className="dia-pontos">
                {umPorCao(treinosDia.filter((t) => t.categoria !== 'trilho'), caes).map((t) => (
                  <span key={t.id} className={`dia-letra ${t.estado}`} style={{ color: caoDe(t.cao_id)?.cor_calendario }} title={`${nomeCao(t.cao_id)}: agility ${t.estado}`}>A</span>
                ))}
                {umPorCao(treinosDia.filter((t) => t.categoria === 'trilho'), caes).map((t) => (
                  <span key={t.id} className={`dia-prova ${t.estado === 'planeado' ? 'planeada' : ''}`} style={{ color: caoDe(t.cao_id)?.cor_calendario }} title={`${nomeCao(t.cao_id)}: trilho ${t.estado}`}><IcMontanha tamanho={12} /></span>
                ))}
                {umPorCao(gridsSemana.filter((g) => g.data === d.iso && g.estado !== 'cancelado'), caes).map((g) => (
                  <span key={g.id} className={`dia-letra ${g.estado}`} style={{ color: caoDe(g.cao_id)?.cor_calendario }} title={`${nomeCao(g.cao_id)}: grids ${g.estado}`}>G</span>
                ))}
                {umPorCao(fitnessSemana.filter((f) => f.data === d.iso && f.estado !== 'cancelado' && f.categoria !== 'descanso'), caes).map((f) => (
                  <span key={f.id} className={`dia-letra ${f.estado}`} style={{ color: caoDe(f.cao_id)?.cor_calendario }} title={`${nomeCao(f.cao_id)}: fitness ${f.estado}`}>F</span>
                ))}
                {provasSemana.filter((p) => p.data === d.iso).map((p) => (
                  <span key={p.id} className={`dia-prova ${p.estado}`} style={{ color: caoDe(p.cao_id)?.cor_calendario }} title={`${nomeCao(p.cao_id)}: ${tituloProva(p)}${p.estado === 'planeada' ? ' (planeada)' : ''}`}><IcTrofeu tamanho={12} /></span>
                ))}
              </span>
            </div>
            )
          })}
        </div>
        {caes && caes.length > 0 && <SemanaCompleta caes={caes} recarregar={recarregar} />}
      </section>

      <div className="grelha-painel uma">
        <section className="cartao painel">
          <div className="cabecalho-secao">
            <h2><IcTrofeu tamanho={20} /> Próximas competições</h2>
            <Link to="/provas" className="link">Ver todas</Link>
          </div>
          {proximas === null ? null : proximas.length === 0 ? (
            <Vazio titulo="Sem competições marcadas" acao={<Link to="/provas/nova" className="botao botao-agility pequeno">Marcar prova</Link>} />
          ) : (
            <div className="lista-treinos">{agruparPorEvento(proximas).slice(0, 3).map((g) => <ResumoProva key={g[0].id} dias={g} cao={caoDe(g[0].cao_id)} mostrarCao />)}</div>
          )}
        </section>
      </div>
    </div>
  )
}

/** Junta os dias do mesmo fim de semana de provas (mesmo evento), pela ordem das datas. */
function agruparPorEvento(lista: Competicao[]): Competicao[][] {
  const grupos = new Map<string, Competicao[]>()
  for (const p of lista) {
    const k = p.evento_id ?? p.id
    grupos.set(k, [...(grupos.get(k) ?? []), p])
  }
  return Array.from(grupos.values())
}
