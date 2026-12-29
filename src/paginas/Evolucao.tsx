import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { SELECAO_TREINO, nomeCurto, useCaes, useCompetencias } from '../lib/dados'
import { SELECAO_FITNESS } from '../lib/fitness'
import { formatarData, hojeISO } from '../lib/datas'
import { anoInteiro, epocaAtual, mesAtual } from '../lib/evolucao'
import { juntarAulas, lerAulasAntigas, type LinhaAula, textoEmFalta, textoTotal, totaisPorTreinador } from '../lib/aulas'
import { MOTIVOS } from '../lib/motivos'
import { resumoDescanso, type DiaEsforco } from '../lib/descanso'
import { somarDias } from '../lib/datas'
import type { Cao, Competicao, Epoca, ExercicioFitness, SessaoFitness, Treino } from '../lib/tipos'
import { Carregando, Erro, Vazio, traduzirErro } from '../componentes/Comuns'
import { SELECAO_COMPETICAO } from '../componentes/Competicoes'
import { PontosCampeonato } from '../componentes/PontosCampeonato'
import { LinhaAbre } from '../componentes/LinhaAbre'
import { FiltroCaes, useFiltroCao } from '../componentes/FiltroCaes'
import { IconeFisio } from '../componentes/FichaFisio'
import { CURTO_CLINICA, resumoFisio, type RegistoSaude } from '../lib/saude'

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
  const [fisio, setFisio] = useState<RegistoSaude[] | null>(null)
  const [grids, setGrids] = useState<{ cao_id: string; data: string; estado: string; motivo_tipo: string | null }[] | null>(null)
  const [aulasAntigas, setAulasAntigas] = useState<LinhaAula[]>([])
  const [periodo, setPeriodo] = useState<'epoca' | 'ano' | 'mes' | 'outro-mes'>('epoca')
  const [ano, setAno] = useState(() => Number(hojeISO().slice(0, 4)))
  // "Escolher mês": por defeito o mês passado
  const [mesEscolhido, setMesEscolhido] = useState(() => somarDias(`${hojeISO().slice(0, 7)}-01`, -1).slice(0, 7))
  // Resumo: "…" abre as linhas menos usadas
  const [verMais, setVerMais] = useState(false)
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
    supabase.from('treinos_grids').select('cao_id, data, estado, motivo_tipo').lte('data', hoje).limit(5000).then(({ data }) => setGrids(data ?? []))
    lerAulasAntigas().then(setAulasAntigas, avisar)
    supabase.from('epocas').select('*').then(({ data }) => setEpocas((data as Epoca[]) ?? []))
    supabase.from('saude_registos').select('*').eq('tipo', 'fisioterapia').lte('data', hoje).limit(5000).then(({ data }) => setFisio((data as RegistoSaude[]) ?? []))
  }, [hoje])

  const caes = useMemo(() => (caesTodos ?? []).filter((c) => !filtro || c.id === filtro), [caesTodos, filtro])
  const pronto = caesTodos && grids && treinos && sessoes && exercicios && provas && epocas && fisio && competencias.length > 0
  if (!pronto) return <div className="pagina"><Cabecalho /><Erro mensagem={erro} />{!erro && <Carregando />}</div>
  if (caesTodos.length === 0) return <div className="pagina"><Cabecalho /><Vazio titulo="Ainda não tem cães registados" /></div>

  const epoca = epocaAtual(epocas, hoje)
  const intervalo = periodo === 'epoca' ? epoca : periodo === 'ano' ? anoInteiro(ano) : periodo === 'mes' ? mesAtual(hoje) : mesAtual(`${mesEscolhido}-01`)
  // Anos com registos (do primeiro até ao ano de hoje)
  const anoHoje = Number(hoje.slice(0, 4))
  const primeiroAno = Math.min(anoHoje, ...[...treinos, ...sessoes, ...grids].map((x) => Number(x.data.slice(0, 4))))
  const anos = Array.from({ length: anoHoje - primeiroAno + 1 }, (_, i) => primeiroAno + i)

  // Dias de treino (esforço) de cada cão: só Agility e provas (Fitness e Grids não carregam o cão).
  const esforco: DiaEsforco[] = [
    ...treinos.filter((t) => t.estado === 'realizado' && t.categoria === 'treino'),
    ...provas.filter((p) => (p.estado === 'inscrita' || p.estado === 'realizada') && p.data <= hoje),
  ].map((x) => ({ cao_id: x.cao_id, data: x.data }))
  // Fitness e Grids feitos: não são esforço, mas também não são dia de descanso
  const preparacao: DiaEsforco[] = [...sessoes.filter((x) => x.estado === 'realizado' && x.categoria !== 'descanso'), ...grids.filter((g) => g.estado === 'realizado')]
  const primeiroRegisto = (caoId: string) => [...treinos, ...sessoes, ...grids].filter((x) => x.cao_id === caoId).map((x) => x.data).sort()[0]
  const noIntervalo = <T extends { data: string }>(l: T[]) => l.filter((x) => x.data >= intervalo.inicio && x.data <= intervalo.fim)

  // Porque não se treinou: treinos cancelados e descansos forçados com motivo de um toque
  const comMotivo = [
    ...treinos.filter((t) => t.motivo_tipo && (t.estado === 'cancelado' || t.categoria === 'descanso')),
    ...sessoes.filter((x) => x.motivo_tipo && x.estado === 'cancelado'),
    ...grids.filter((g) => g.motivo_tipo && g.estado === 'cancelado'),
  ].map((x) => ({ cao_id: x.cao_id, data: x.data, motivo: x.motivo_tipo as string }))

  // ---------- 2. Resumo (por cão) ----------
  const resumoDe = (cao: Cao) => {
    const tP = noIntervalo(treinos.filter((t) => t.cao_id === cao.id))
    const feitos = tP.filter((t) => t.estado === 'realizado' && t.categoria === 'treino')
    const trilhos = tP.filter((t) => t.estado === 'realizado' && t.categoria === 'trilho')
    const km = trilhos.reduce((s, t) => s + Number(t.km ?? 0), 0)
    const comEstrelas = feitos.filter((t) => t.estrelas)
    const desc = resumoDescanso(esforco, preparacao, cao.id, intervalo.inicio, intervalo.fim, hoje, primeiroRegisto(cao.id))
    return {
      agility: feitos.length,
      grids: noIntervalo(grids.filter((g) => g.cao_id === cao.id)).filter((g) => g.estado === 'realizado').length,
      fitness: noIntervalo(sessoes.filter((x) => x.cao_id === cao.id)).filter((x) => x.estado === 'realizado' && x.categoria !== 'descanso').length,
      descansos: desc ? String(desc.descanso) : '–',
      semAgility: desc ? String(desc.semAgility) : '–',
      trilhos: `${trilhos.length}${km ? ` · ${virgula(km)} km` : ''}`,
      media: comEstrelas.length ? virgula(comEstrelas.reduce((x, t) => x + (t.estrelas ?? 0), 0) / comEstrelas.length) : '–',
    }
  }
  const resumos = caes.map((c) => ({ c, r: resumoDe(c) }))
  const descansos = caes.map((c) => ({ c, d: resumoDescanso(esforco, preparacao, c.id, intervalo.inicio, intervalo.fim, hoje, primeiroRegisto(c.id)) }))
  const refDescanso = descansos.find((x) => x.d)?.d
  // Aulas com treinador: da Ana, não de cada cão (um valor pelos dois), por isso não mudam com o filtro
  const aulas = juntarAulas(noIntervalo<LinhaAula>([...treinos, ...aulasAntigas]))
  // Percentagem de cada motivo (um motivo no mesmo dia para os dois cães conta uma vez)
  const idsCaes = new Set(caes.map((c) => c.id))
  const ocorrencias = [...new Set(noIntervalo(comMotivo.filter((x) => idsCaes.has(x.cao_id))).map((x) => `${x.data}|${x.motivo}`))].map((k) => k.split('|')[1])
  const motivosPct = MOTIVOS.map((m) => ({ m, n: ocorrencias.filter((x) => x === m.id).length })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n)
  // À vista só as 4 linhas que a Ana escolheu (22/12); as outras abrem no "…"
  type LinhaResumo = [keyof ReturnType<typeof resumoDe>, string]
  const LINHAS_VISTA: LinhaResumo[] = [['agility', 'Treinos de Agility'], ['fitness', 'Treinos de Fitness'], ['descansos', 'Dias de descanso'], ['trilhos', 'Trilhos']]
  const LINHAS_MAIS: LinhaResumo[] = [['media', 'Estrelas em média'], ['semAgility', 'Dias sem Agility'], ['grids', 'Treinos de Grids']]
  const comValor = ([k]: LinhaResumo) => k === 'agility' || resumos.some(({ r }) => r[k] !== 0 && r[k] !== '–')
  const linhasMais = LINHAS_MAIS.filter(comValor)
  const linhasResumo = [...LINHAS_VISTA.filter(comValor), ...(verMais ? linhasMais : [])]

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
    // Só aparece o que está mesmo abaixo de 4 estrelas (avisos só quando algo não está bem)
    const piores = medias.length > 3 ? medias.slice(-3).reverse().filter((x) => !melhores.includes(x) && x.media < 4) : []
    return { medias, melhores, piores }
  }


  return (
    <div className="pagina">
      <Cabecalho />
      <FiltroCaes caes={caesTodos} atual={filtro} aoMudar={setFiltro} cor="evolucao" />
      <Erro mensagem={erro} />

      <section className="cartao secao-evolucao">
        <div className="cabecalho-secao">
          <h2>Resumo</h2>
          <div className="chips filtro-evolucao">
            <button type="button" className={`chip chip-sub ${periodo === 'epoca' ? 'ativo' : ''}`} onClick={() => setPeriodo('epoca')}>{epoca.nome.replace(/(\d{2})(\d{2})\/\d{2}(\d{2})/, '$2/$3')}</button>
            <button type="button" className={`chip chip-sub ${periodo === 'ano' ? 'ativo' : ''}`} onClick={() => setPeriodo('ano')}>{ano}</button>
            <button type="button" className={`chip chip-sub ${periodo === 'mes' ? 'ativo' : ''}`} onClick={() => setPeriodo('mes')}>Este mês</button>
            <button type="button" className={`chip chip-sub ${periodo === 'outro-mes' ? 'ativo' : ''}`} onClick={() => setPeriodo('outro-mes')}>Outro mês</button>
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
            {linhasResumo.map(([k, t]) => <Numero key={k} valor={resumos[0].r[k]} texto={t} />)}
          </div>
        ) : (
          <table className="tabela-caes">
            <thead><tr><th />{resumos.map(({ c }) => <th key={c.id} style={{ color: c.cor_calendario }}>{c.nome}</th>)}</tr></thead>
            <tbody>
              {linhasResumo.map(([k, t]) => (
                <tr key={k}><td>{t}</td>{resumos.map(({ c, r }) => <td key={c.id} className="valor-resumo">{k === 'trilhos' && String(r[k]).includes(' · ')
                  ? <><strong>{String(r[k]).split(' · ')[0]}</strong><span className="fisio-min"> · {String(r[k]).split(' · ')[1]}</span></>
                  : <strong>{r[k]}</strong>}</td>)}</tr>
              ))}
            </tbody>
          </table>
        )}
        {verMais && refDescanso && <p className="detalhe resumo-recomendado">😴 Recomendado: <strong>{refDescanso.recomendado} {plural(refDescanso.recomendado, 'dia', 'dias')} sem Agility</strong> em {refDescanso.total}.</p>}
        {linhasMais.length > 0 && (
          <button type="button" className="resumo-mais" aria-expanded={verMais} aria-label={verMais ? 'Ver menos' : 'Ver mais'} onClick={() => setVerMais(!verMais)}>{verMais ? 'Ver menos' : '…'}</button>
        )}
        {aulas.length > 0 && (
          <div className="aulas-treinador">
            <LinhaAbre titulo={`Aulas com treinador: ${aulas.length}`}>
              {totaisPorTreinador(aulas).map((x) => (
                <p key={x.nome}><strong>{x.nome}</strong><br />{textoTotal(x)}{textoEmFalta(x) && <span className="detalhe">{textoEmFalta(x)}</span>}</p>
              ))}
            </LinhaAbre>
          </div>
        )}
        {descansos.some((x) => x.d?.poucos) && (
          <div className="descanso-resumo">
            {descansos.filter((x) => x.d?.poucos).map(({ c, d }) => (
              <p key={c.id} className="aviso-pouco-descanso">⚠️ <strong>{c.nome}</strong> teve só {d!.semAgility} {plural(d!.semAgility, 'dia', 'dias')} sem Agility em {d!.total} (recomendado {d!.recomendado}). Precisa de mais descanso.</p>
            ))}
          </div>
        )}
      </section>

      {motivosPct.length > 0 && (
        <section className="cartao secao-evolucao">
          <h2>Porque não se treinou</h2>
          <p className="detalhe">Cancelados e descansos forçados · {ocorrencias.length} {plural(ocorrencias.length, 'vez', 'vezes')}</p>
          <div className="barras-motivos">
            {motivosPct.map(({ m, n }) => {
              const pct = Math.round((n * 100) / ocorrencias.length)
              return (
                <div key={m.id} className="barra-motivo">
                  <span className="barra-nome">{m.icone} {m.nome}</span>
                  <span className="barra-fundo"><span className="barra-cheia" style={{ width: `${pct}%` }} /></span>
                  <strong>{pct}%</strong>
                </div>
              )
            })}
          </div>
        </section>
      )}

      <QuadroFisio caes={caes} registos={fisio} inicio={intervalo.inicio} fim={intervalo.fim} />

      <PontosCampeonato caes={caes} provas={provas} epoca={epoca} />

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
    </>
  )
}

/** 🩺 Fisio: sessões de Clínica / Laser / Massagem no mesmo período do Resumo, com minutos e todas as zonas tratadas. */
function QuadroFisio({ caes, registos, inicio, fim }: { caes: Cao[]; registos: RegistoSaude[]; inicio: string; fim: string }) {
  const resumos = caes.map((c) => ({ c, f: resumoFisio(registos, c.id, inicio, fim) }))
  const algum = resumos.some((x) => x.f.total > 0)
  return (
    <section className="cartao secao-evolucao">
      <h2>🩺 Fisio</h2>
      {!algum ? (
        <p className="detalhe">Sem sessões neste período. Registam-se no quadro Fisio da página do cão.</p>
      ) : (
        <table className="tabela-caes tabela-fisio">
          <thead><tr><th />{resumos.map(({ c }) => <th key={c.id} style={{ color: c.cor_calendario }}>{c.nome}</th>)}</tr></thead>
          <tbody>
            {resumos[0].f.tipos.map((t, i) => resumos.every(({ f }) => !f.tipos[i].sessoes) ? null : (
              <tr key={t.nome}>
                <td><span className="fisio-linha"><IconeFisio nome={t.nome} tamanho={18} /> {t.curto}</span></td>
                {resumos.map(({ c, f }) => {
                  const x = f.tipos[i]
                  return <td key={c.id}>{x.sessoes ? <><strong>{x.sessoes}</strong>{x.minutos ? <span className="fisio-min"> · {x.minutos}&nbsp;min</span> : null}
                    {x.oQue.length > 0 && <span className="fisio-tipos">{x.oQue.map((o) => `${CURTO_CLINICA[o.nome] ?? o.nome} ${o.n}`).join(' · ')}</span>}</> : <span className="fisio-zero">–</span>}</td>
                })}
              </tr>
            ))}
            <tr>
              <td>Zonas</td>
              {resumos.map(({ c, f }) => <td key={c.id} className="fisio-zonas">{f.zonas.length ? f.zonas.map((z) => <span key={z.zona} className="fisio-zona">{z.zona}{z.n > 1 && <span className="fisio-min">{`\u00a0${z.n}×`}</span>}</span>) : '–'}</td>)}
            </tr>
          </tbody>
        </table>
      )}
    </section>
  )
}

function Numero({ valor, texto }: { valor: number | string; texto: string }) {
  return <div className="numero"><strong>{valor}</strong><span>{texto}</span></div>
}

function LinhaEstrelas({ nome, media, n }: { nome: string; media: number; n: number }) {
  return <li><span>{nome}</span><span className="detalhe">★ {virgula(media)} · {n} {plural(n, 'treino', 'treinos')}</span></li>
}

