import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { segundaDe, somarDias } from '../lib/datas'
import type { Cao, Competicao } from '../lib/tipos'
import { MAX_SEGUIDOS, blocoDaSemana, blocosSeguidos, contaParaCarga, diasDistintos, semanasComProvas, type SemanaProvas } from '../lib/carga'
import { tituloProva } from './Competicoes'

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const DIAS_FDS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const diaSemana = (iso: string) => DIAS_FDS[new Date(iso + 'T12:00:00Z').getUTCDay()]
const juntarE = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs[xs.length - 1]}`)

/** "13–14", "23–25" ou "10 (qui)" quando é um só dia fora do fim de semana. */
function textoDias(provas: Competicao[]): string {
  const dias = Array.from(new Set(provas.map((p) => p.data))).sort()
  const n = (iso: string) => String(Number(iso.slice(8, 10)))
  if (dias.length === 1) {
    const d = diaSemana(dias[0])
    return ['sex', 'sáb', 'dom'].includes(d) ? n(dias[0]) : `${n(dias[0])} (${d})`
  }
  return `${n(dias[0])}–${n(dias[dias.length - 1])}`
}

/** Nomes das provas dessa semana (sem repetir o mesmo fim de semana). */
function nomesSemana(provas: Competicao[]): string {
  return Array.from(new Set(provas.map(tituloProva))).join(' + ')
}

const chaveProva = (p: Competicao) => p.evento_id ?? p.id
/** Bandeira do país: Espanha 🇪🇸, as outras são em Portugal 🇵🇹. */
const bandeira = (p: Competicao) => (p.tipo_prova === 'Espanha' ? '🇪🇸' : '🇵🇹')
/** "🇵🇹 18º e 19º Prova CN" (uma por prova dessa semana, sem repetir). */
function nomesComBandeira(provas: Competicao[]): string {
  const vistos = new Map<string, string>()
  for (const p of provas) if (!vistos.has(chaveProva(p))) vistos.set(chaveProva(p), `${bandeira(p)} ${tituloProva(p)}`)
  return Array.from(new Set(vistos.values())).join(' + ')
}
const clubes = (provas: Competicao[]) => Array.from(new Set(provas.map((p) => p.organizador).filter(Boolean))).join(' + ')

/**
 * Calendário › Época: os fins de semana de prova de cada cão na época, mês a mês,
 * com a carga (quantos seguidos) e a pausa de Agility sugerida no fim. Só para ver e planear:
 * inscrever e resultados continuam nas Provas.
 */
export function VistaEpoca({ provas, caes, cao, hoje }: { provas: Competicao[]; caes: Cao[]; cao: string; hoje: string }) {
  const lista = caes.filter((c) => c.ativo && (!cao || c.id === cao))
  return (
    <div className="epoca-carga">
      {lista.map((c) => <EpocaDoCao key={c.id} cao={c} provas={provas.filter((p) => p.cao_id === c.id)} hoje={hoje} mostrarNome={lista.length > 1} />)}
    </div>
  )
}

function EpocaDoCao({ cao, provas, hoje, mostrarNome }: { cao: Cao; provas: Competicao[]; hoje: string; mostrarNome: boolean }) {
  const semanas = semanasComProvas(provas)
  if (semanas.length === 0) {
    return <p className="cal-vazio"><strong style={{ color: cao.cor_calendario }}>{cao.nome}</strong>: sem provas nesta época.</p>
  }
  const blocos = blocosSeguidos(semanas)
  const maisSeguidos = Math.max(...blocos.map((b) => b.length))
  const dias = diasDistintos(provas.filter(contaParaCarga))
  const estrelas = new Set(provas.filter((p) => contaParaCarga(p) && p.importante).map(chaveProva)).size
  let mes = ''
  return (
    <section className="epoca-cao">
      <div className="epoca-resumo">
        <h2>{mostrarNome ? <span style={{ color: cao.cor_calendario }}>{cao.nome}</span> : cao.nome} · carga da época</h2>
        <p><strong>{semanas.length}</strong> {semanas.length === 1 ? 'fim de semana' : 'fins de semana'} de prova · <strong>{dias}</strong> {dias === 1 ? 'dia' : 'dias'}{estrelas > 0 && <> · <strong>{estrelas}</strong> ⭐</>}</p>
        <p>
          Mais seguidos: <strong>{maisSeguidos}</strong> {maisSeguidos === 1 ? 'fim de semana' : 'fins de semana'}{' '}
          {maisSeguidos <= MAX_SEGUIDOS ? <span className="epoca-ok">✓ dentro do recomendado</span> : <span className="epoca-alerta">⚠️ o recomendado é no máximo {MAX_SEGUIDOS}</span>}
        </p>
      </div>
      <div className="epoca-lista">
        {blocos.map((b) => (
          <div key={b[0].segunda} className={b.length > 1 ? `epoca-bloco ${b.length > MAX_SEGUIDOS ? 'demais' : 'seguidos'}` : 'epoca-bloco'}>
            {b.map((s) => {
              const primeiro = s.provas[0].data
              const nomeMes = MESES[Number(primeiro.slice(5, 7)) - 1]
              const cabecalho = nomeMes !== mes ? nomeMes : null
              mes = nomeMes
              const passado = s.provas.every((p) => p.data < hoje)
              const estrela = s.provas.some((p) => p.importante)
              const nDias = diasDistintos(s.provas)
              const mangas = s.provas.reduce((t, p) => t + (p.competicao_mangas?.length ?? 0), 0)
              return (
                <div key={s.segunda}>
                  {cabecalho && <div className="epoca-mes">{cabecalho}</div>}
                  <Link to={`/provas/prova/${chaveProva(s.provas[0])}`} className={`epoca-linha ${passado ? 'passado' : ''}`}>
                    <span className="epoca-dias" style={{ color: cao.cor_calendario }}>{textoDias(s.provas)}</span>
                    <span className="epoca-nome">
                      <span>{estrela && '⭐ '}{nomesComBandeira(s.provas)}</span>
                      <small>{clubes(s.provas) && <strong className="epoca-clube">{clubes(s.provas)}</strong>}{clubes(s.provas) && ' · '}{nDias} {nDias === 1 ? 'dia' : 'dias'}{mangas > 0 && ` · ${mangas} mangas`}</small>
                    </span>
                  </Link>
                </div>
              )
            })}
            {b.length > 1 && (
              <p className={`epoca-nota ${b.length > MAX_SEGUIDOS ? 'demais' : ''}`}>
                {b.length > MAX_SEGUIDOS
                  ? `⚠️ ${b.length} fins de semana seguidos · o recomendado é no máximo ${MAX_SEGUIDOS}`
                  : `${b.length} seguidos · o seguinte está livre ✓`}
              </p>
            )}
          </div>
        ))}
      </div>
      <p className="epoca-pausa"><strong>☀️ Pausa de Agility depois da época</strong><span>4–6 semanas sem Agility. O Fitness leve continua.</span></p>
    </section>
  )
}

/**
 * Calendário › Semana: uma faixa só quando faz falta, por cão.
 * ⭐ Semana de prova (prova com estrela nesta semana) ou 🔄 Semana entre provas (prova na semana passada e nesta).
 */
export function FaixaSemana({ caes, cao, segunda }: { caes: Cao[]; cao: string; segunda: string }) {
  const [provas, setProvas] = useState<Competicao[]>([])
  useEffect(() => {
    let vivo = true
    supabase.from('competicoes').select('*').gte('data', somarDias(segunda, -7)).lte('data', somarDias(segunda, 6))
      .in('estado', ['planeada', 'inscrita', 'realizada']).order('data')
      .then(({ data }) => { if (vivo) setProvas((data as Competicao[]) ?? []) })
    return () => { vivo = false }
  }, [segunda])

  const faixas = caes.filter((c) => c.ativo && (!cao || c.id === cao)).map((c) => {
    const destas = provas.filter((p) => p.cao_id === c.id)
    const nesta = destas.filter((p) => segundaDe(p.data) === segunda)
    const passada = destas.filter((p) => segundaDe(p.data) === somarDias(segunda, -7))
    if (nesta.length === 0) return null
    const dias = juntarE(Array.from(new Set(nesta.map((p) => diaSemana(p.data)))))
    if (nesta.some((p) => p.importante)) {
      const comEstrela = nesta.filter((p) => p.importante)
      return (
        <section key={c.id} className="faixa-semana prova">
          <h3>⭐ Semana de prova · {c.nome}</h3>
          <span>{nomesSemana(comEstrela)}, {dias}</span>
          <ul>
            <li>Agility curto: só o que já sabe, nada novo</li>
            <li>Fitness 2× curto, nada na véspera</li>
            <li>Na prova: aquecer 5–10 min antes de cada manga e arrefecer a andar depois</li>
          </ul>
        </section>
      )
    }
    if (passada.length > 0) {
      return (
        <section key={c.id} className="faixa-semana recuperar">
          <h3>🔄 Semana entre provas · {c.nome}</h3>
          <span>Teve prova no fim de semana passado e tem outra ({dias}).</span>
          <ul>
            <li>Passeios e Fitness leve 1–2× a meio da semana</li>
            <li>No máximo 1 Agility curto</li>
          </ul>
        </section>
      )
    }
    return null
  }).filter(Boolean)
  if (faixas.length === 0) return null
  return <>{faixas}</>
}

/**
 * Nova prova: se as datas fazem o 3.º fim de semana seguido (ou mais) deste cão, pergunta se quer mesmo.
 * Só avisa: pode gravar na mesma.
 */
export function AvisoSeguidos({ cao, datas, ignorarEvento }: { cao?: Cao; datas: string[]; ignorarEvento?: string | null }) {
  const [outras, setOutras] = useState<Competicao[]>([])
  const dias = Array.from(new Set(datas.filter(Boolean))).sort()
  const chave = dias.join(',')
  const caoId = cao?.id
  useEffect(() => {
    if (!caoId || !chave) { setOutras([]); return }
    const ds = chave.split(',')
    let vivo = true
    supabase.from('competicoes').select('*').eq('cao_id', caoId)
      .gte('data', somarDias(ds[0], -7 * (MAX_SEGUIDOS + 1))).lte('data', somarDias(ds[ds.length - 1], 7 * (MAX_SEGUIDOS + 1)))
      .in('estado', ['planeada', 'inscrita', 'realizada']).order('data')
      .then(({ data }) => { if (vivo) setOutras(((data as Competicao[]) ?? []).filter((p) => !ignorarEvento || chaveProva(p) !== ignorarEvento)) })
    return () => { vivo = false }
  }, [caoId, chave, ignorarEvento])

  if (!cao || dias.length === 0) return null
  const novas: Competicao[] = dias.map((data) => ({ id: 'nova-' + data, cao_id: cao.id, data, estado: 'planeada', evento_id: 'nova' } as Competicao))
  const semanas = semanasComProvas([...outras, ...novas])
  const bloco = blocoDaSemana(semanas, segundaDe(dias[0]))
  if (bloco.length <= MAX_SEGUIDOS) return null
  const todas = bloco.flatMap((s) => s.provas)
  const total = diasDistintos(todas)
  const janela = Math.round((new Date(todas[todas.length - 1].data).getTime() - new Date(todas[0].data).getTime()) / 86400000) + 1
  const ordinal = bloco.findIndex((s) => s.segunda === segundaDe(dias[0])) + 1
  return (
    <div className="aviso-seguidos" role="status">
      <strong>🐾 {ordinal === bloco.length ? `${ordinal}.º fim de semana seguido` : `${bloco.length} fins de semana seguidos`} do {cao.nome}</strong>
      <ul>
        {bloco.map((s: SemanaProvas) => {
          const nova = s.provas.some((p) => p.evento_id === 'nova')
          const texto = `${textoDias(s.provas)} ${MESES[Number(s.provas[0].data.slice(5, 7)) - 1].slice(0, 3)} · ${nova ? 'esta prova' : nomesSemana(s.provas)}${!nova && s.provas.some((p) => p.importante) ? ' ⭐' : ''}`
          return <li key={s.segunda}>{nova ? <strong>{texto}</strong> : texto}</li>
        })}
      </ul>
      <span>São <strong>{total} dias de prova em {janela} dias</strong>. O recomendado é não passar de {MAX_SEGUIDOS} fins de semana seguidos e deixar 1 livre a seguir.</span>
      <span><strong>Quer mesmo fazer esta?</strong> Pode gravar na mesma.</span>
    </div>
  )
}

