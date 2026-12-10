import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { SELECAO_TREINO, nomeCurto, useCaes, useCompetencias } from '../lib/dados'
import { SELECAO_FITNESS } from '../lib/fitness'
import { formatarData, hojeISO } from '../lib/datas'
import { DIAS_ESQUECIDO_AGILITY, DIAS_ESQUECIDO_FITNESS, ZONAS, anoInteiro, diasEntre, epocaAtual, folhasAtivas, haQuanto, mesAtual, zonasDe } from '../lib/evolucao'
import { DESCANSO_POR_30_DIAS, resumoDescanso, type DiaEsforco } from '../lib/descanso'
import { somarDias } from '../lib/datas'
import type { Cao, Competicao, Epoca, ExercicioFitness, SessaoFitness, Treino } from '../lib/tipos'
import { Carregando, Erro, Vazio, traduzirErro } from '../componentes/Comuns'
import { PaisesProvas, QuadroPontos, contarProvas, SELECAO_COMPETICAO } from '../componentes/Competicoes'
import { FiltroCaes, useFiltroCao } from '../componentes/FiltroCaes'

const virgula = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',')
const plural = (n: number, um: string, varios: string) => `${n === 1 ? um : varios}`

/** Evolução: só leitura. Tudo é calculado a partir do que a Ana regista no Agility, no Fitness e nas provas. */
export default function Evolucao() {
  const caesTodos = useCaes(true)
  const competencias = useCompetencias()
  const [filtro, setFiltro] = useFiltroCao()
  const [treinos, setTreinos] = useState<Treino[] | null>(null)
  const [sessoes, setSessoes] = useState<SessaoFitness[] | null>(null)
  const [exercicios, setExercicios] = useState<ExercicioFitness[] | null>(null)
  const [provas, setProvas] = useState<Competicao[] | null>(null)
  const [epocas, setEpocas] = useState<Epoca[] | null>(null)
  const [grids, setGrids] = useState<{ cao_id: string; data: string; estado: string }[] | null>(null)
  const [periodo, setPeriodo] = useState<'epoca' | 'ano' | 'mes' | 'outro-mes'>('epoca')
  const [ano, setAno] = useState(() => Number(hojeISO().slice(0, 4)))
  // "Escolher mês": por defeito o mês passado
  const [mesEscolhido, setMesEscolhido] = useState(() => somarDias(`${hojeISO().slice(0, 7)}-01`, -1).slice(0, 7))
  const [erro, setErro] = useState<string | null>(null)
  const hoje = hojeISO()

  useEffect(() => {
    const avisar = (e: unknown) => e && setErro(traduzirErro(e))
    supabase.from('treinos_agility').select(SELECAO_TREINO).lte('data', hoje).order('data', { ascending: false }).limit(5000)
      .then(({ data, error }) => { avisar(error); setTreinos((data as Treino[]) ?? []) })
    supabase.from('sessoes_fitness').select(SELECAO_FITNESS).lte('data', hoje).order('data', { ascending: false }).limit(5000)
      .then(({ data, error }) => { avisar(error); setSessoes((data as SessaoFitness[]) ?? []) })
    supabase.from('fitness_exercicios').select('*').then(({ data }) => setExercicios((data as ExercicioFitness[]) ?? []))
    supabase.from('competicoes').select(SELECAO_COMPETICAO).order('data').limit(3000)
      .then(({ data, error }) => { avisar(error); setProvas((data as Competicao[]) ?? []) })
    supabase.from('treinos_grids').select('cao_id, data, estado').lte('data', hoje).limit(5000).then(({ data }) => setGrids(data ?? []))
    supabase.from('epocas').select('*').then(({ data }) => setEpocas((data as Epoca[]) ?? []))
  }, [hoje])

  const caes = useMemo(() => (caesTodos ?? []).filter((c) => !filtro || c.id === filtro), [caesTodos, filtro])
  const pronto = caesTodos && grids && treinos && sessoes && exercicios && provas && epocas && competencias.length > 0
  if (!pronto) return <div className="pagina"><Cabecalho /><Erro mensagem={erro} />{!erro && <Carregando />}</div>
  if (caesTodos.length === 0) return <div className="pagina"><Cabecalho /><Vazio titulo="Ainda não tem cães registados" /></div>

  const epoca = epocaAtual(epocas, hoje)
  const intervalo = periodo === 'epoca' ? epoca : periodo === 'ano' ? anoInteiro(ano) : periodo === 'mes' ? mesAtual(hoje) : mesAtual(`${mesEscolhido}-01`)
  // Anos com registos (do primeiro até ao ano de hoje)
  const anoHoje = Number(hoje.slice(0, 4))
  const primeiroAno = Math.min(anoHoje, ...[...treinos, ...sessoes, ...grids].map((x) => Number(x.data.slice(0, 4))))
  const anos = Array.from({ length: anoHoje - primeiroAno + 1 }, (_, i) => primeiroAno + i)

  // Dias de treino (esforço) de cada cão: Agility, Grids, Fitness e provas. Os outros dias são descanso.
  const esforco: DiaEsforco[] = [
    ...treinos.filter((t) => t.estado === 'realizado' && t.categoria === 'treino'),
    ...grids.filter((g) => g.estado === 'realizado'),
    ...sessoes.filter((x) => x.estado === 'realizado' && x.categoria === 'treino'),
    ...provas.filter((p) => (p.estado === 'inscrita' || p.estado === 'realizada') && p.data <= hoje),
  ].map((x) => ({ cao_id: x.cao_id, data: x.data }))
  const primeiroRegisto = (caoId: string) => [...treinos, ...sessoes, ...grids].filter((x) => x.cao_id === caoId).map((x) => x.data).sort()[0]
  const noIntervalo = <T extends { data: string }>(l: T[]) => l.filter((x) => x.data >= intervalo.inicio && x.data <= intervalo.fim)

  // ---------- 2. Resumo (por cão) ----------
  const resumoDe = (cao: Cao) => {
    const tP = noIntervalo(treinos.filter((t) => t.cao_id === cao.id))
    const feitos = tP.filter((t) => t.estado === 'realizado' && t.categoria === 'treino')
    const trilhos = tP.filter((t) => t.estado === 'realizado' && t.categoria === 'trilho')
    const km = trilhos.reduce((s, t) => s + Number(t.km ?? 0), 0)
    const comEstrelas = feitos.filter((t) => t.estrelas)
    const desc = resumoDescanso(esforco, cao.id, intervalo.inicio, intervalo.fim, hoje, primeiroRegisto(cao.id))
    // Mais dias seguidos a treinar dentro do período
    const diasTreino = [...new Set(esforco.filter((x) => x.cao_id === cao.id && x.data >= intervalo.inicio && x.data <= intervalo.fim).map((x) => x.data))].sort()
    let seguidos = 0
    for (let i = 0, n = 0; i < diasTreino.length; i++) {
      n = i > 0 && diasEntre(diasTreino[i - 1], diasTreino[i]) === 1 ? n + 1 : 1
      seguidos = Math.max(seguidos, n)
    }
    return {
      agility: feitos.length,
      grids: noIntervalo(grids.filter((g) => g.cao_id === cao.id)).filter((g) => g.estado === 'realizado').length,
      fitness: noIntervalo(sessoes.filter((x) => x.cao_id === cao.id)).filter((x) => x.estado === 'realizado' && x.categoria !== 'descanso').length,
      descansos: desc ? `${desc.poucos ? '⚠️ ' : ''}${desc.descanso}` : '–',
      seguidos: seguidos ? `${seguidos} ${plural(seguidos, 'dia', 'dias')}` : '–',
      trilhos: `${trilhos.length}${km ? ` · ${virgula(km)} km` : ''}`,
      media: comEstrelas.length ? virgula(comEstrelas.reduce((x, t) => x + (t.estrelas ?? 0), 0) / comEstrelas.length) : '–',
      cancelados: tP.filter((t) => t.estado === 'cancelado').length,
    }
  }
  const resumos = caes.map((c) => ({ c, r: resumoDe(c) }))
  const descansos = caes.map((c) => ({ c, d: resumoDescanso(esforco, c.id, intervalo.inicio, intervalo.fim, hoje, primeiroRegisto(c.id)) }))
  const refDescanso = descansos.find((x) => x.d)?.d
  const LINHAS_RESUMO: [keyof ReturnType<typeof resumoDe>, string][] = [['agility', 'Treinos de Agility'], ['grids', 'Treinos de Grids'], ['fitness', 'Treinos de Fitness'], ['descansos', 'Dias de descanso'], ['seguidos', 'Mais dias seguidos a treinar'], ['trilhos', 'Trilhos'], ['media', 'Estrelas em média'], ['cancelados', 'Cancelados']]

  // ---------- 3. Provas da época (por cão) ----------
  const provasDe = (cao: Cao) => {
    const ps = provas.filter((p) => p.cao_id === cao.id && p.estado === 'realizada' && p.data >= epoca.inicio && p.data <= epoca.fim)
    const mangas = ps.flatMap((p) => p.competicao_mangas ?? [])
    const faltas = new Map<string, number>()
    for (const m of mangas) for (const o of m.faltas_obstaculos ?? []) faltas.set(o, (faltas.get(o) ?? 0) + 1)
    return {
      ps, mangas: mangas.length,
      zerados: mangas.filter((m) => !m.eliminado && m.qualificacao === 'excelente_zerado').length,
      excelentes: mangas.filter((m) => !m.eliminado && m.qualificacao === 'excelente').length,
      eliminados: mangas.filter((m) => m.eliminado).length,
      recusas: mangas.reduce((x, m) => x + (m.recusas ?? 0), 0),
      faltas: [...faltas.entries()].sort((x, y) => y[1] - x[1]),
    }
  }

  // ---------- 4. Melhor e pior (estrelas por técnica, na época, por cão) ----------
  const melhorPiorDe = (cao: Cao) => {
    const somas = new Map<string, { soma: number; n: number }>()
    for (const t of treinos) {
      if (t.cao_id !== cao.id || t.estado !== 'realizado' || t.data < epoca.inicio || t.data > epoca.fim) continue
      for (const tc of t.treino_competencias ?? []) {
        if (!tc.estrelas) continue
        const x = somas.get(tc.competencia_id) ?? { soma: 0, n: 0 }
        somas.set(tc.competencia_id, { soma: x.soma + tc.estrelas, n: x.n + 1 })
      }
    }
    const medias = [...somas.entries()].map(([id, x]) => ({ id, media: x.soma / x.n, n: x.n })).sort((x, y) => y.media - x.media || y.n - x.n)
    const melhores = medias.slice(0, 3)
    const piores = medias.length > 3 ? medias.slice(-3).reverse().filter((x) => !melhores.includes(x)) : []
    return { medias, melhores, piores }
  }


  return (
    <div className="pagina">
      <Cabecalho />
      <FiltroCaes caes={caesTodos} atual={filtro} aoMudar={setFiltro} cor="evolucao" />
      <Erro mensagem={erro} />

      <section className="cartao secao-evolucao">
        <h2>O que está esquecido</h2>
        <p className="detalhe">Só treinos: técnicas sem treino há mais de {DIAS_ESQUECIDO_AGILITY / 7} semanas e partes do corpo sem Fitness há mais de {DIAS_ESQUECIDO_FITNESS / 7} semanas.</p>
        {caes.map((c) => <EsquecidoCao key={c.id} cao={c} mostrarNome={caes.length > 1} treinos={treinos} sessoes={sessoes} exercicios={exercicios} competencias={competencias} hoje={hoje} />)}
      </section>

      <section className="cartao secao-evolucao">
        <div className="cabecalho-secao">
          <h2>Resumo</h2>
          <div className="chips filtro-evolucao">
            <button type="button" className={`chip chip-sub ${periodo === 'epoca' ? 'ativo' : ''}`} onClick={() => setPeriodo('epoca')}>{epoca.nome}</button>
            <button type="button" className={`chip chip-sub ${periodo === 'ano' ? 'ativo' : ''}`} onClick={() => setPeriodo('ano')}>Ano {ano}</button>
            <button type="button" className={`chip chip-sub ${periodo === 'mes' ? 'ativo' : ''}`} onClick={() => setPeriodo('mes')}>Este mês</button>
            <button type="button" className={`chip chip-sub ${periodo === 'outro-mes' ? 'ativo' : ''}`} onClick={() => setPeriodo('outro-mes')}>Escolher mês</button>
          </div>
        </div>
        {periodo === 'ano' && anos.length > 1 && (
          <div className="chips escolher-periodo">
            {anos.map((a) => <button key={a} type="button" className={`chip chip-sub ${ano === a ? 'ativo' : ''}`} onClick={() => setAno(a)}>{a}</button>)}
          </div>
        )}
        {periodo === 'outro-mes' && (
          <label className="escolher-periodo">Mês
            <input type="month" value={mesEscolhido} max={hoje.slice(0, 7)} onChange={(e) => e.target.value && setMesEscolhido(e.target.value)} />
          </label>
        )}
        <p className="detalhe">{periodo === 'outro-mes' || periodo === 'mes' ? `${intervalo.nome[0].toUpperCase()}${intervalo.nome.slice(1)} · ` : ''}De {formatarData(intervalo.inicio)} a {formatarData(intervalo.fim)}</p>
        {caes.length === 1 ? (
          <div className="numeros">
            {LINHAS_RESUMO.map(([k, t]) => <Numero key={k} valor={resumos[0].r[k]} texto={t} />)}
          </div>
        ) : (
          <table className="tabela-caes">
            <thead><tr><th />{resumos.map(({ c }) => <th key={c.id} style={{ color: c.cor_calendario }}>{c.nome}</th>)}</tr></thead>
            <tbody>
              {LINHAS_RESUMO.map(([k, t]) => (
                <tr key={k}><td>{t}</td>{resumos.map(({ c, r }) => <td key={c.id}><strong>{r[k]}</strong></td>)}</tr>
              ))}
            </tbody>
          </table>
        )}
        {refDescanso && (
          <div className="descanso-resumo">
            <p className="detalhe">😴 Descanso recomendado: <strong>{refDescanso.recomendado} {plural(refDescanso.recomendado, 'dia', 'dias')}</strong> em {refDescanso.total} {plural(refDescanso.total, 'dia', 'dias')} ({DESCANSO_POR_30_DIAS} em cada 30, cerca de 2 por semana). Conta como descanso todo o dia sem Agility, Grids, Fitness nem prova.</p>
            {descansos.filter((x) => x.d?.poucos).map(({ c, d }) => (
              <p key={c.id} className="aviso-pouco-descanso">⚠️ <strong>{c.nome}</strong> descansou só {d!.descanso} {plural(d!.descanso, 'dia', 'dias')} em {d!.total} (recomendado {d!.recomendado}). Precisa de mais descanso.</p>
            ))}
          </div>
        )}
      </section>

      <section className="cartao secao-evolucao">
        <h2>Provas da época</h2>
        {caes.map((c) => {
          const d = provasDe(c)
          const max = d.faltas[0]?.[1] ?? 1
          return (
            <div key={c.id} className="bloco-cao" style={{ borderLeftColor: c.cor_calendario }}>
              <h3 className="nome-cao-bloco" style={{ color: c.cor_calendario }}>{c.nome}</h3>
              {d.ps.length === 0 ? <p className="detalhe">Ainda sem provas feitas nesta época.</p> : (
                <>
                  <div className="contadores">
                    <span><strong>{d.ps.length}</strong> {plural(d.ps.length, 'prova', 'provas')}</span>
                    <span><strong>{d.mangas}</strong> {plural(d.mangas, 'manga', 'mangas')}</span>
                    <span><strong>{d.zerados}</strong> Excelente{d.zerados === 1 ? '' : 's'} Zerado{d.zerados === 1 ? '' : 's'}</span>
                    <span><strong>{d.excelentes}</strong> {plural(d.excelentes, 'Excelente', 'Excelentes')}</span>
                    <span><strong>{d.eliminados}</strong> {plural(d.eliminados, 'Eliminado', 'Eliminados')}</span>
                  </div>
                  <PaisesProvas c={contarProvas(d.ps)} />
                  <QuadroPontos provas={d.ps} titulo={`Pontos de ${c.nome}`} />
                  <h4 className="titulo-bloco">O que dá faltas</h4>
                  {d.faltas.length === 0 ? <p className="detalhe">Sem faltas registadas por obstáculo.</p> : (
                    <ul className="barras">
                      {d.faltas.map(([o, n]) => (
                        <li key={o}><span className="barras-nome">{o}</span><span className="barras-fundo"><span style={{ width: `${(n / max) * 100}%` }} /></span><strong>{n}</strong></li>
                      ))}
                    </ul>
                  )}
                </>
              )}
            </div>
          )
        })}
      </section>

      <section className="cartao secao-evolucao">
        <h2>O que corre melhor e pior</h2>
        <p className="detalhe">Média de estrelas de cada técnica nesta época.</p>
        {caes.map((c) => {
          const { medias, melhores, piores } = melhorPiorDe(c)
          return (
            <div key={c.id} className="bloco-cao" style={{ borderLeftColor: c.cor_calendario }}>
              <h3 className="nome-cao-bloco" style={{ color: c.cor_calendario }}>{c.nome}</h3>
              {medias.length < 2 ? <p className="detalhe">Aparece quando tiver estrelas em pelo menos duas técnicas.</p> : (
                <div className="grelha-painel">
                  <div>
                    <h4 className="titulo-bloco">👍 Corre melhor</h4>
                    <ul className="lista-evolucao">{melhores.map((x) => <LinhaEstrelas key={x.id} nome={nomeCurto(competencias, x.id)} media={x.media} n={x.n} />)}</ul>
                  </div>
                  {piores.length > 0 && (
                    <div>
                      <h4 className="titulo-bloco">💪 Precisa de mais trabalho</h4>
                      <ul className="lista-evolucao piores">{piores.map((x) => <LinhaEstrelas key={x.id} nome={nomeCurto(competencias, x.id)} media={x.media} n={x.n} />)}</ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </section>
    </div>
  )
}

function Cabecalho() {
  return (
    <>
      <h1 className="titulo-pagina cor-texto-evolucao">Evolução</h1>
      <p className="subtitulo">Tudo calculado a partir do que registas. Não há nada para preencher aqui.</p>
    </>
  )
}

function Numero({ valor, texto }: { valor: number | string; texto: string }) {
  return <div className="numero"><strong>{valor}</strong><span>{texto}</span></div>
}

function LinhaEstrelas({ nome, media, n }: { nome: string; media: number; n: number }) {
  return <li><span>{nome}</span><span className="detalhe">★ {virgula(media)} · {n} {plural(n, 'treino', 'treinos')}</span></li>
}

/** Para um cão: técnicas de Agility e partes do corpo do Fitness esquecidas há muito tempo. */
function EsquecidoCao({ cao, mostrarNome, treinos, sessoes, exercicios, competencias, hoje }: {
  cao: Cao; mostrarNome: boolean; treinos: Treino[]; sessoes: SessaoFitness[]; exercicios: ExercicioFitness[]; competencias: ReturnType<typeof useCompetencias>; hoje: string
}) {
  // Última vez que treinou cada escolha (os treinos vêm do mais recente para o mais antigo)
  const ultimo = new Map<string, string>()
  for (const t of treinos) {
    if (t.cao_id !== cao.id || t.estado !== 'realizado') continue
    for (const tc of t.treino_competencias ?? []) if (!ultimo.has(tc.competencia_id)) ultimo.set(tc.competencia_id, t.data)
  }
  const folhas = folhasAtivas(competencias)
  const esquecidas = folhas.filter((f) => ultimo.has(f.id) && diasEntre(ultimo.get(f.id)!, hoje) > DIAS_ESQUECIDO_AGILITY)
    .map((f) => ({ f, dias: diasEntre(ultimo.get(f.id)!, hoje) })).sort((a, b) => b.dias - a.dias)
  const nunca = folhas.filter((f) => !ultimo.has(f.id))

  // Fitness: última vez que trabalhou cada parte do corpo
  const zonasEx = new Map(exercicios.map((e) => [e.id, zonasDe(e.o_que_trabalha)]))
  const ultimaZona = new Map<string, string>()
  for (const s of sessoes) {
    if (s.cao_id !== cao.id || s.estado !== 'realizado') continue
    for (const l of s.sessao_fitness_linhas ?? []) for (const z of (l.exercicio_id && zonasEx.get(l.exercicio_id)) || []) if (!ultimaZona.has(z)) ultimaZona.set(z, s.data)
  }
  const temFitness = sessoes.some((s) => s.cao_id === cao.id && s.estado === 'realizado' && s.categoria !== 'descanso')
  const zonas = ZONAS.map((z) => ({ nome: z.nome, data: ultimaZona.get(z.nome) }))
    .filter((z) => !z.data || diasEntre(z.data, hoje) > DIAS_ESQUECIDO_FITNESS)

  const tudoEmDia = esquecidas.length === 0 && nunca.length === 0 && zonas.length === 0
  return (
    <div className="bloco-esquecido">
      {mostrarNome && <h3 className="nome-cao-bloco" style={{ color: cao.cor_calendario }}>{cao.nome}</h3>}
      {tudoEmDia && <p className="tudo-bem">Está tudo em dia. Bom trabalho!</p>}
      {esquecidas.length > 0 && (
        <ul className="lista-evolucao">
          {esquecidas.map(({ f, dias }) => (
            <li key={f.id} className={dias > DIAS_ESQUECIDO_AGILITY * 2 ? 'urgente' : ''}>
              <span>{nomeCurto(competencias, f.id)}</span>
              <span className="detalhe">Agility · {haQuanto(dias)}</span>
            </li>
          ))}
        </ul>
      )}
      {temFitness ? zonas.length > 0 && (
        <ul className="lista-evolucao">
          {zonas.map((z) => (
            <li key={z.nome}><span>{z.nome}</span><span className="detalhe">Fitness · {z.data ? haQuanto(diasEntre(z.data, hoje)) : 'ainda não trabalhou'}</span></li>
          ))}
        </ul>
      ) : <p className="detalhe">Fitness: ainda sem treinos registados.</p>}
      {nunca.length > 0 && (
        <details className="nunca">
          <summary>Ainda nunca treinou no Agility ({nunca.length})</summary>
          <div className="chips">{nunca.map((f) => <span key={f.id} className="chip-mini">{nomeCurto(competencias, f.id)}</span>)}</div>
        </details>
      )}
    </div>
  )
}
