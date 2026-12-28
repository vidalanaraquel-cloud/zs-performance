import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { pacote } from '../lib/pacote'
import { marcarDescansos } from '../lib/marcarDescanso'
import { hojeISO, somarDias } from '../lib/datas'
import type { MotivoTipo } from '../lib/motivos'
import type { Cao } from '../lib/tipos'
import { EscolherMotivo } from './Motivos'
import { Dica } from './Dica'
import { textoDia } from './ResumoRegisto'

type Tabela = 'treinos_agility' | 'treinos_grids' | 'sessoes_fitness'
/** Uma coisa planeada que ficou por marcar. `apontado`: nesse dia o cão tem mais alguma coisa registada. */
type Pendente = { id: string; cao_id: string; tabela: Tabela; nome: string; apontado: boolean }
type Reg = { id: string; cao_id: string; data: string; estado?: string; categoria?: string | null }

/** Onde fica o texto livre do motivo em cada tabela. */
const CAMPO_TEXTO: Record<Tabela, string> = { treinos_agility: 'observacoes', treinos_grids: 'nota', sessoes_fitness: 'motivo' }
const LINK_FEITO: Record<Tabela, (id: string) => string> = {
  treinos_agility: (id) => `/agility/treino/${id}?feito=1`,
  treinos_grids: (id) => `/agility/grids/treino/${id}`,
  sessoes_fitness: (id) => `/fitness/sessao/${id}`,
}

/** Um dia para trás com alguma coisa por apontar. */
type Dia = { data: string; vazios: Cao[]; pendentes: Pendente[]; cancelados: Record<string, string[]> }

/** Quantos dias para trás a app pergunta (hoje não conta: ainda se pode treinar). */
const DIAS_ATRAS = 14
const DIAS_A_VISTA = 5
const NOMES: Record<Tabela, string> = { treinos_agility: 'Agility', treinos_grids: 'Grids', sessoes_fitness: 'Fitness' }

/**
 * "O que fizeram os Zs?" na A Team, para criar o hábito de apontar todos os dias (pedidos da Ana, 10/12 e 22/12).
 * Olha para os últimos 14 dias e fica até ela responder. Um só quadro, um dia de cada vez, do mais recente para trás.
 *  - havia um treino PLANEADO por marcar → "O treino planeado aconteceu?"
 *      ✓ Foi feito (abre o registo) · Cancelado ✓ (+ motivo de um toque) · Descanso ✓
 *  - não há NADA que diga o que o cão fez → "O que fizeram os Zs?"
 *      Descanso ✓ · Treino cancelado ✓ (+ motivo; fica "descanso forçado") · Treinou ✓ (escolhe o quê e regista)
 * Um treino cancelado (ou uma prova a que não foi) não conta como dia apontado: diz o que não se fez, não o que se fez.
 * Só pergunta por dias depois do primeiro registo do cão (para não perguntar antes de usar a app).
 */
export function AvisoPorApontar({ caes, aoMarcar }: { caes: Cao[]; aoMarcar?: () => void }) {
  const hoje = hojeISO()
  const ontem = somarDias(hoje, -1)
  const [dias, setDias] = useState<Dia[]>([])
  const [escolhido, setEscolhido] = useState<string | null>(null)
  const [aGuardar, setAGuardar] = useState(false)
  // Qual linha tem os motivos abertos: id do cão, ou 'dois-vazio' / 'dois-plano'
  const [aCancelar, setACancelar] = useState<string | null>(null)
  // Qual linha tem as escolhas de "Treinou" abertas: id do cão, ou 'dois'
  const [aTreinar, setATreinar] = useState<string | null>(null)
  const chave = caes.map((c) => c.id).join(',')

  useEffect(() => {
    let ativo = true
    const ids = caes.map((c) => c.id)
    pacote().then((db) => Promise.all([
      db.from('treinos_agility').select('id, cao_id, data, estado, categoria').in('cao_id', ids).lte('data', ontem),
      db.from('treinos_grids').select('id, cao_id, data, estado').in('cao_id', ids).lte('data', ontem),
      db.from('sessoes_fitness').select('id, cao_id, data, estado, categoria').in('cao_id', ids).lte('data', ontem),
      db.from('competicoes').select('id, cao_id, data').in('cao_id', ids).in('estado', ['inscrita', 'realizada']).lte('data', ontem),
    ])).then(([a, g, f, p]) => {
      // Sem todos os dados não se pergunta nada: podia parecer que faltam dias que estão apontados
      if (!ativo || [a, g, f, p].some((r) => r.error || !r.data)) return
      const lista = (r: { data: unknown }) => (r.data as Reg[] | null) ?? []
      const treinos = [
        ...lista(a).map((x) => ({ ...x, tabela: 'treinos_agility' as const })),
        ...lista(g).map((x) => ({ ...x, tabela: 'treinos_grids' as const })),
        ...lista(f).map((x) => ({ ...x, tabela: 'sessoes_fitness' as const })),
      ]
      const nome = (x: { tabela: Tabela; categoria?: string | null }) => (x.categoria === 'trilho' ? 'Trilho' : NOMES[x.tabela])
      const provas = lista(p)
      const faltam: Dia[] = []
      for (let i = 1; i <= DIAS_ATRAS; i++) {
        const data = somarDias(hoje, -i)
        const dia: Dia = { data, vazios: [], pendentes: [], cancelados: {} }
        for (const c of caes) {
          const doDia = treinos.filter((x) => x.cao_id === c.id && x.data === data)
          const porMarcar = doDia.filter((x) => x.estado === 'planeado' && x.categoria !== 'descanso')
          const apontado = doDia.some((x) => x.estado !== 'cancelado' && !porMarcar.includes(x)) || provas.some((x) => x.cao_id === c.id && x.data === data)
          // Um plano esquecido só interessa ontem; mais para trás, só se o dia não tiver mais nada
          if (porMarcar.length > 0) {
            if (i === 1 || !apontado) dia.pendentes.push(...porMarcar.map((x) => ({ id: x.id, cao_id: x.cao_id, tabela: x.tabela, nome: nome(x), apontado })))
          } else if (!apontado && [...treinos, ...provas].some((x) => x.cao_id === c.id && x.data < data)) {
            dia.vazios.push(c)
            dia.cancelados[c.id] = [...new Set(doDia.map(nome))]
          }
        }
        if (dia.vazios.length || dia.pendentes.length) faltam.push(dia)
      }
      setDias(faltam)
    })
    return () => { ativo = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, ontem])

  const atual = dias.find((d) => d.data === escolhido) ?? dias[0]
  if (!atual) return null
  const { data: dia, vazios, pendentes, cancelados } = atual
  const comPlano = caes.filter((c) => pendentes.some((p) => p.cao_id === c.id))

  /** Tira do quadro os cães já respondidos neste dia; se o dia ficar completo, passa ao seguinte. */
  const respondido = (ids: Set<string>) => setDias((l) => l
    .map((d) => (d.data !== dia ? d : { ...d, vazios: d.vazios.filter((c) => !ids.has(c.id)), pendentes: d.pendentes.filter((p) => !ids.has(p.cao_id)) }))
    .filter((d) => d.vazios.length > 0 || d.pendentes.length > 0))
  const fecharTudo = () => { setACancelar(null); setATreinar(null) }
  const abrirMotivos = (k: string) => { setATreinar(null); setACancelar(aCancelar === k ? null : k) }
  const abrirTreinou = (k: string) => { setACancelar(null); setATreinar(aTreinar === k ? null : k) }

  async function correr(passos: PromiseLike<{ error: unknown }>[]) {
    setAGuardar(true)
    const rs = await Promise.all(passos)
    setAGuardar(false)
    if (rs.some((r) => r.error)) { window.alert('Não foi possível guardar. Tente outra vez.'); return false }
    fecharTudo()
    aoMarcar?.()
    return true
  }
  const inserirDescanso = (lista: Cao[], motivo: MotivoTipo | null, texto = '') =>
    marcarDescansos(lista.map((c) => ({ cao_id: c.id, data: dia, estado: 'realizado', motivo_tipo: motivo, observacoes: texto.trim() || null })))
  const cancelar = (lista: Pendente[], motivo: MotivoTipo | null, texto = '') =>
    lista.map((p) => supabase.from(p.tabela).update({ estado: 'cancelado', motivo_tipo: motivo, ...(texto.trim() ? { [CAMPO_TEXTO[p.tabela]]: texto.trim() } : {}) }).eq('id', p.id))

  // Dia vazio: Descanso (planeado) ou Treino cancelado (= descanso forçado, com motivo)
  async function vazioDescanso(lista: Cao[], motivo: MotivoTipo | null, texto = '') {
    if (await correr([inserirDescanso(lista, motivo, texto)])) respondido(new Set(lista.map((c) => c.id)))
  }
  // Havia plano: Cancelado (com motivo) ou Descanso (cancela o plano e marca descanso)
  async function planoResposta(lista: Cao[], resposta: 'descanso' | { motivo: MotivoTipo; texto: string }) {
    const ids = new Set(lista.map((c) => c.id))
    const doCao = pendentes.filter((p) => ids.has(p.cao_id))
    const passos = resposta === 'descanso'
      ? [...cancelar(doCao, null), inserirDescanso(lista, null)]
      : cancelar(doCao, resposta.motivo, resposta.texto)
    // Sem mais nada nesse dia, fica também o descanso forçado; senão a app voltava a perguntar
    const semMais = lista.filter((c) => doCao.some((p) => p.cao_id === c.id && !p.apontado))
    if (resposta !== 'descanso' && semMais.length) passos.push(inserirDescanso(semMais, resposta.motivo, resposta.texto))
    if (await correr(passos)) respondido(ids)
  }

  const quem = vazios.length > 1 ? 'o que fizeram os Zs?' : `o que fez o ${vazios[0]?.nome}?`
  const outrosDias = dias.length > 1 && (
    <div className="por-apontar-dias" role="group" aria-label="Dias por apontar">
      <span className="detalhe">Faltam {dias.length} dias:</span>
      {dias.slice(0, DIAS_A_VISTA).map((d) => (
        <button key={d.data} type="button" aria-pressed={d.data === dia} className={`chip ${d.data === dia ? 'ativo' : ''}`} onClick={() => { fecharTudo(); setEscolhido(d.data) }}>{d.data === ontem ? 'Ontem' : textoDia(d.data, hoje)}</button>
      ))}
      {dias.length > DIAS_A_VISTA && <span className="detalhe">e mais {dias.length - DIAS_A_VISTA}</span>}
    </div>
  )

  return (
    <>
      {comPlano.length > 0 && (
        <section className="aviso-descanso aviso-ontem" role="alert">
          <h2>🗓️ {maiuscula(textoDia(dia, hoje))}: o treino planeado aconteceu?</h2>
          {outrosDias}
          {comPlano.map((c) => {
            const doCao = pendentes.filter((p) => p.cao_id === c.id)
            return (
              <div key={c.id} className="ontem-bloco">
                <div className="ontem-nome"><strong style={{ color: c.cor_calendario }}>{c.nome}</strong> <span className="detalhe">· planeado: {doCao.map((p) => p.nome).join(', ')}</span></div>
                <div className="ontem-botoes">
                  {doCao.length === 1
                    ? <Link to={LINK_FEITO[doCao[0].tabela](doCao[0].id)} className="ontem-op op-feito">✓ Foi feito</Link>
                    : doCao.map((p) => <Link key={p.id} to={LINK_FEITO[p.tabela](p.id)} className="ontem-op op-feito">✓ {p.nome} feito</Link>)}
                  <button type="button" className={`ontem-op op-cancelado ${aCancelar === c.id ? 'ativo' : ''}`} disabled={aGuardar} onClick={() => abrirMotivos(c.id)}>Cancelado <span className="ontem-visto">✓</span></button>
                  <button type="button" className="ontem-op op-descanso" disabled={aGuardar} onClick={() => planoResposta([c], 'descanso')}>Descanso <span className="ontem-visto">✓</span></button>
                </div>
                {aCancelar === c.id && <EscolherMotivo aGuardar={aGuardar} pergunta="Porque foi cancelado?" aoEscolher={(m, t) => planoResposta([c], { motivo: m, texto: t })} />}
              </div>
            )
          })}
          {comPlano.length > 1 && (
            <div className="ontem-bloco ontem-dois-bloco">
              <div className="ontem-nome"><strong>Os dois</strong></div>
              <div className="ontem-botoes dois">
                <button type="button" className={`ontem-op op-cancelado ${aCancelar === 'dois-plano' ? 'ativo' : ''}`} disabled={aGuardar} onClick={() => abrirMotivos('dois-plano')}>Cancelado <span className="ontem-visto">✓</span></button>
                <button type="button" className="ontem-op op-descanso" disabled={aGuardar} onClick={() => planoResposta(comPlano, 'descanso')}>Descanso <span className="ontem-visto">✓</span></button>
              </div>
              {aCancelar === 'dois-plano' && <EscolherMotivo aGuardar={aGuardar} pergunta="Porque foi cancelado?" aoEscolher={(m, t) => planoResposta(comPlano, { motivo: m, texto: t })} />}
            </div>
          )}
        </section>
      )}

      {vazios.length > 0 && (
        <section className="aviso-descanso aviso-ontem" role="alert">
          <h2>🗓️ {maiuscula(textoDia(dia, hoje))}: {quem} <Dica>Neste dia não está apontado o que fizeram. “Treino cancelado” guarda o motivo, para o ver na Evolução.</Dica></h2>
          {comPlano.length === 0 && outrosDias}
          {vazios.map((c) => (
            <div key={c.id} className="ontem-bloco">
              <div className="ontem-nome"><strong style={{ color: c.cor_calendario }}>{c.nome}</strong>{cancelados[c.id]?.length > 0 && <span className="detalhe"> · {cancelados[c.id].join(', ')} cancelado</span>}</div>
              <div className="ontem-botoes">
                <button type="button" className="ontem-op op-descanso" disabled={aGuardar} onClick={() => vazioDescanso([c], null)}>Descanso <span className="ontem-visto">✓</span></button>
                <button type="button" className={`ontem-op op-cancelado ${aCancelar === c.id ? 'ativo' : ''}`} disabled={aGuardar} onClick={() => abrirMotivos(c.id)}>Treino cancelado <span className="ontem-visto">✓</span></button>
                <button type="button" className="ontem-op op-feito" aria-expanded={aTreinar === c.id} disabled={aGuardar} onClick={() => abrirTreinou(c.id)}>Treinou <span className="ontem-visto">✓</span></button>
              </div>
              {aTreinar === c.id && <TreinouOQue dia={dia} cao={c.id} />}
              {aCancelar === c.id && <EscolherMotivo aGuardar={aGuardar} pergunta="Porque não treinou?" aoEscolher={(m, t) => vazioDescanso([c], m, t)} />}
            </div>
          ))}
          {vazios.length > 1 && (
            <div className="ontem-bloco ontem-dois-bloco">
              <div className="ontem-nome"><strong>Os dois</strong></div>
              <div className="ontem-botoes">
                <button type="button" className="ontem-op op-descanso" disabled={aGuardar} onClick={() => vazioDescanso(vazios, null)}>Descanso <span className="ontem-visto">✓</span></button>
                <button type="button" className={`ontem-op op-cancelado ${aCancelar === 'dois-vazio' ? 'ativo' : ''}`} disabled={aGuardar} onClick={() => abrirMotivos('dois-vazio')}>Treino cancelado <span className="ontem-visto">✓</span></button>
                <button type="button" className="ontem-op op-feito" aria-expanded={aTreinar === 'dois'} disabled={aGuardar} onClick={() => abrirTreinou('dois')}>Treinaram <span className="ontem-visto">✓</span></button>
              </div>
              {aTreinar === 'dois' && <TreinouOQue dia={dia} />}
              {aCancelar === 'dois-vazio' && <EscolherMotivo aGuardar={aGuardar} pergunta="Porque não treinaram?" aoEscolher={(m, t) => vazioDescanso(vazios, m, t)} />}
            </div>
          )}
        </section>
      )}
    </>
  )
}

/** "Treinou": os mesmos botões do Calendário, já com o dia (e o cão) escolhidos. Depois de guardar volta à A Team. */
function TreinouOQue({ dia, cao }: { dia: string; cao?: string }) {
  const q = `data=${dia}&estado=realizado&de=ateam${cao ? `&cao=${cao}` : ''}`
  return (
    <div className="cal-vazio-op">
      <Link to={`/agility/treino/novo?${q}`} className="cal-botao agility grande">Agility</Link>
      <Link to={`/agility/grids/novo?${q}&dia=1`} className="cal-botao grids grande">Grids</Link>
      <Link to={`/fitness/sessao/nova?${q}`} className="cal-botao fitness grande">Fitness</Link>
      <Link to={`/agility/treino/novo?${q}&categoria=trilho`} className="cal-botao trilho grande">Trilho</Link>
    </div>
  )
}

const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)
