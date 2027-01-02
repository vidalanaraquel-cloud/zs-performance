import { useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { calendarioNoDia, ecraAnterior } from '../lib/anterior'
import { supabase } from '../lib/supabase'
import { JaPlaneado, type PlanosIguais } from '../componentes/Perguntar'
import { useNavegarGuardado, usePorGuardar } from '../lib/saida'
import { useCaes } from '../lib/dados'
import { agruparGrids, catDoCao, nomeCurtoGrid, useGrids } from '../lib/grids'
import { juntarPassos, passosDoTreino, type TreinoGrid } from '../lib/gridsTreinos'
import { dataCurta, formatarData, hojeISO, somarDias } from '../lib/datas'
import { Carregando, Erro, traduzirErro } from '../componentes/Comuns'
import { Voltar } from '../componentes/Voltar'
import { IcLixo } from '../componentes/Icones'
import { Estrelas, EstrelasPorCao } from '../componentes/Treinos'
import { FichaGrid } from '../componentes/Grids'
import { caesIniciais, estiloCao, nomeBolinha } from '../componentes/FiltroCaes'
import { AvisoPlanoOutro, AvisoTreinoGuardado } from '../componentes/AvisoPlanoOutro'
import { quemPorDefeito, usePlanoOutros } from '../lib/planoOutros'
import { juntarMudancas, soMudancas, useGemeos } from '../lib/gemeos'
import { AvisoAjustar, ConfirmarCaes, type RespostaCaes } from '../componentes/ConfirmarCaes'

/** Para saber se dois planos do mesmo dia são iguais. */
const assinaturaPlano = (g: TreinoGrid) => JSON.stringify([g.exercicio_id, g.passo ?? null, g.nota ?? null])

/** Registar ou planear um treino de Grids: cão, dia, exercício, passos (um ou vários) e estrelas. Tudo com toques. */
export default function GridsTreinoForm() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const navegar = useNavegarGuardado()
  const caes = useCaes(true)
  const exercicios = useGrids()
  // O dia em que se abriu a página: passar da meia-noite com ela aberta não apaga o que está escrito
  const [hoje] = useState(hojeISO)
  const [original, setOriginal] = useState<TreinoGrid | null>(null)
  const [caoIds, setCaoIds] = useState<string[]>([])
  const [data, setData] = useState(params.get('data') ?? hoje)
  const [outroDia, setOutroDia] = useState(false)
  const [jaFiz, setJaFiz] = useState(() => params.has('feito') || params.has('mudou'))
  // Veio de um dia tocado na semana ou no calendário (?dia=1) ou é um registo antigo de outro dia: mostra só esse dia, com "Mudar"
  const [diaFixo, setDiaFixo] = useState(() => {
    const d = params.get('data')
    return !!d && (params.has('dia') || ![hoje, somarDias(hoje, -1), somarDias(hoje, 1)].includes(d))
  })
  const [exId, setExId] = useState<string | null>(null)
  const [passosFeitos, setPassosFeitos] = useState<string[]>([])
  const [estrelas, setEstrelas] = useState<number | null>(null)
  // Os dois cães no mesmo registo: estrelas de cada um
  const [estrelasCaes, setEstrelasCaes] = useState<Record<string, number | null>>({})
  const [nota, setNota] = useState('')
  const [aGuardar, setAGuardar] = useState(false)
  const [perguntar, setPerguntar] = useState(false)
  const [dobro, setDobro] = useState<{ resposta?: RespostaCaes; iguais: PlanosIguais } | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    supabase.from('treinos_grids').select('*').eq('id', id).single().then(({ data: t, error }) => {
      if (error) return setErro(traduzirErro(error))
      const g = t as TreinoGrid
      setOriginal(g); setCaoIds([g.cao_id]); setData(g.data); setExId(g.exercicio_id); setPassosFeitos(passosDoTreino(g.passo)); setEstrelas(g.estrelas); setNota(g.nota ?? '')
      // "Treinei outra coisa": abre sem o exercício planeado (igual ao Agility)
      if (params.has('mudou') && g.estado === 'planeado') { setExId(null); setPassosFeitos([]); setNota('') }
      if (![hoje, somarDias(hoje, -1), somarDias(hoje, 1)].includes(g.data)) setDiaFixo(true)
    })
  }, [id, hoje, params])

  // Confirmar um plano ("✓ Foi isto"): grava para os dois ou só para um (pedido da Ana, 25/12)
  const [paraQuem, setParaQuem] = useState<string[] | null>(null)
  const aConfirmar = id && original?.estado === 'planeado' && (data < hoje || (data === hoje && jaFiz)) ? { id, cao_id: original.cao_id, data } : null
  const planosOutros = usePlanoOutros<TreinoGrid>('treinos_grids', '*', aConfirmar, caes, assinaturaPlano)
  // Alterar um treino já guardado: nos dois cães ou só num (pedido da Ana, 26/12)
  const gemeos = useGemeos<TreinoGrid>('treinos_grids', '*', aConfirmar ? null : original, caes, assinaturaPlano, false)
  const outros = aConfirmar ? planosOutros : gemeos
  const quem = !outros?.length || !original ? null : paraQuem ?? (aConfirmar ? quemPorDefeito(aConfirmar.cao_id, outros) : [original.cao_id])
  const estrelaDe = (c: string) => estrelasCaes[c] !== undefined ? estrelasCaes[c]
    : aConfirmar || !original ? null : c === original.cao_id ? estrelas : gemeos?.find((g) => g.cao.id === c)?.plano?.estrelas ?? null

  // Registo novo: os dois cães já escolhidos, como no Agility e no Fitness (pedido da Ana, 17/12)
  useEffect(() => {
    if (id || !caes || caoIds.length) return
    setCaoIds(caesIniciais(caes, params.get('cao'), params.has('so')))
  }, [caes, id, params, caoIds.length])

  usePorGuardar(!caes || !exercicios || (id && !original) ? null : [caoIds, data, exId, passosFeitos, estrelas, estrelasCaes, nota, paraQuem, jaFiz])

  // Volta a onde estava: A Team, Calendário (no dia guardado) ou Grids
  const destino = () => {
    const antes = ecraAnterior()?.caminho
    return params.get('de') === 'ateam' || antes === '/' ? '/' : antes === '/calendario' ? calendarioNoDia(data) : '/agility/grids'
  }

  if (erro && id && !original) return <div className="pagina"><Erro mensagem={erro} /></div>
  if (!caes || !exercicios || (id && !original)) return <div className="pagina"><Carregando /></div>

  // Regra da Ana (17/12): Planear = hoje (treino à noite) ou dias seguintes; Registar = hoje ou dias anteriores.
  // Só um registo novo vindo de "Planear" (?estado=planeado) fica planeado hoje; abrir um planeado hoje é para o registar.
  // Um plano de hoje abre como plano, com "✓ Já fiz este treino" (igual ao Agility e Fitness); ?feito=1 abre já para registar.
  const modoPlanear = !id && params.get('estado') === 'planeado'
  const planoDeHoje = !!id && original?.estado === 'planeado' && data === hoje && !jaFiz
  const futuro = data > hoje || (data === hoje && (modoPlanear || planoDeHoje))
  const ex = exercicios.find((e) => e.id === exId)
  const passos = ex?.passos ?? []
  const cao = caes.find((c) => c.id === caoIds[0])
  const soDono = !aConfirmar && quem?.length === 1 && quem[0] === original?.cao_id
  const caesEstrelas = (soDono ? null : quem) ?? (!id && caoIds.length > 1 ? caoIds : null)
  const caesPossiveis = quem ? caes.filter((c) => c.id === original?.cao_id || outros?.some((o) => o.cao.id === c.id)) : []
  const alternarCao = (c: string) => {
    // Plano a confirmar: liga e desliga cada cão, mas fica sempre pelo menos um
    if (quem) {
      const novo = quem.includes(c) ? quem.filter((x) => x !== c) : caesPossiveis.map((x) => x.id).filter((x) => x === c || quem.includes(x))
      if (novo.length) setParaQuem(novo)
      return
    }
    // Ainda a ver se os outros cães têm este treino
    if (id) return
    setCaoIds(caoIds.includes(c) ? caoIds.filter((x) => x !== c) : [...caoIds, c])
  }
  const DIAS = modoPlanear ? [{ n: 'Hoje', d: hoje }, { n: 'Amanhã', d: somarDias(hoje, 1) }]
    : !id && params.get('estado') === 'realizado' ? [{ n: 'Ontem', d: somarDias(hoje, -1) }, { n: 'Hoje', d: hoje }]
    : [{ n: 'Ontem', d: somarDias(hoje, -1) }, { n: 'Hoje', d: hoje }, { n: 'Amanhã', d: somarDias(hoje, 1) }]

  // Registo novo para vários cães: primeiro pergunta "Igual para os dois?"
  function aoGuardar() {
    if (caoIds.length === 0) return setErro('Escolha o cão.')
    if (!exId) return setErro('Escolha o exercício.')
    if (!id && caoIds.length > 1) return setPerguntar(true)
    guardar()
  }

  async function guardar(estadoForcado?: 'cancelado', resposta?: RespostaCaes, trocar?: PlanosIguais) {
    setPerguntar(false); setDobro(null)
    if (caoIds.length === 0) return setErro('Escolha o cão.')
    if (!exId) return setErro('Escolha o exercício.')
    setAGuardar(true); setErro(null)
    const estado = estadoForcado ?? (futuro ? 'planeado' : 'realizado')
    const linha = { data, estado, exercicio_id: exId, passo: juntarPassos(passosFeitos, ex), estrelas: estado === 'realizado' ? estrelas : null, nota: nota.trim() || null }
    const paraCaes = resposta?.caes ?? caoIds
    // Planear outra vez o mesmo exercício no mesmo dia: pergunta se é para ficar a dobrar
    if (!id && !trocar && estado === 'planeado') {
      const { data: ja, error } = await supabase.from('treinos_grids').select('id, cao_id').in('cao_id', paraCaes).eq('data', data).eq('estado', 'planeado').eq('exercicio_id', exId)
      if (error || ja?.length) {
        setAGuardar(false)
        return error ? setErro(traduzirErro(error)) : setDobro({ resposta, iguais: Object.fromEntries(ja.map((p) => [p.cao_id as string, p.id as string])) })
      }
    }
    // Plano confirmado ou cancelado: grava em cada cão escolhido (o plano dele, ou um registo novo se não tinha plano)
    if (quem) {
      for (const c of quem) {
        const doCao = { ...linha, cao_id: c, estrelas: estado === 'realizado' ? estrelaDe(c) : null }
        const gemeo = aConfirmar || c === original?.cao_id ? undefined : gemeos?.find((g) => g.cao.id === c)
        // Treino guardado, no do outro cão: só as mudanças feitas agora (e as estrelas dele)
        if (gemeo?.plano && original) {
          const mudancas = soMudancas(linha, original)
          // Mesmo exercício: junta ou tira só os passos mudados agora, sem apagar outros que ele tenha feito
          if (mudancas.passo !== undefined && !mudancas.exercicio_id && gemeo.plano.exercicio_id === exId) mudancas.passo = juntarPassos(juntarMudancas(passosDoTreino(original.passo), passosFeitos, passosDoTreino(gemeo.plano.passo)), ex)
          const { error } = await supabase.from('treinos_grids').update({ ...mudancas, estrelas: doCao.estrelas }).eq('id', gemeo.plano.id)
          if (error) { setAGuardar(false); return setErro(traduzirErro(error)) }
          continue
        }
        // Trocou o cão deste treino (o outro não o tinha): o treino passa a ser dele
        const passaPara = gemeo && !gemeo.refazer && !quem.includes(original?.cao_id ?? '') && quem.length === 1
        const idPlano = c === original?.cao_id || passaPara ? id : gemeo?.refazer ?? outros?.find((o) => o.cao.id === c)?.plano?.id
        const { error } = idPlano ? await supabase.from('treinos_grids').update(doCao).eq('id', idPlano) : await supabase.from('treinos_grids').insert(doCao)
        if (error) { setAGuardar(false); return setErro(traduzirErro(error)) }
      }
      return navegar(destino(), { replace: true })
    }
    // "Ficar só um": o plano que já lá estava fica com o que se escolheu agora
    const repetidos = trocar ? paraCaes.filter((c) => trocar[c]) : []
    for (const c of repetidos) {
      const { error } = await supabase.from('treinos_grids').update({ ...linha, cao_id: c }).eq('id', trocar![c])
      if (error) { setAGuardar(false); return setErro(traduzirErro(error)) }
    }
    const porCriar = paraCaes.filter((c) => !repetidos.includes(c))
    if (repetidos.length && (!porCriar.length || (resposta?.ajustar && repetidos.includes(resposta.ajustar)))) {
      if (porCriar.length) {
        const { error } = await supabase.from('treinos_grids').insert(porCriar.map((c) => ({ ...linha, cao_id: c })))
        if (error) { setAGuardar(false); return setErro(traduzirErro(error)) }
      }
      if (resposta?.ajustar && trocar?.[resposta.ajustar]) return navegar(`/agility/grids/treino/${trocar[resposta.ajustar]}?ajustar=1`, { replace: true })
      return navegar(destino(), { replace: true })
    }
    const { data: novos, error } = id
      ? await supabase.from('treinos_grids').update({ ...linha, cao_id: caoIds[0] }).eq('id', id).select('id, cao_id')
      : await supabase.from('treinos_grids').insert(porCriar.map((c) => ({ ...linha, cao_id: c, estrelas: estado !== 'realizado' ? null : caoIds.length > 1 ? estrelasCaes[c] ?? null : estrelas }))).select('id, cao_id')
    setAGuardar(false)
    if (error) return setErro(traduzirErro(error))
    const ajustar = resposta?.ajustar && (novos as { id: string; cao_id: string }[] | null)?.find((n) => n.cao_id === resposta.ajustar)
    if (ajustar) return navegar(`/agility/grids/treino/${ajustar.id}?ajustar=1`, { replace: true })
    navegar(destino(), { replace: true })
  }

  async function apagar() {
    if (!id || !window.confirm(`Apagar o treino de Grids do ${caes?.find((c) => c.id === original?.cao_id)?.nome ?? 'cão'} de ${formatarData(original?.data)}? Esta ação não pode ser desfeita.`)) return
    const { error } = await supabase.from('treinos_grids').delete().eq('id', id)
    if (error) return setErro(traduzirErro(error))
    navegar(destino(), { replace: true })
  }

  return (
    <div className="pagina estreita tema-grids">
      <Voltar para="/agility/grids">Grids</Voltar>
      <h1 className="titulo-pagina cor-texto-agility">{futuro ? 'Planear Grids' : 'Treino de Grids'}</h1>
      {params.has('ajustar') && id && <AvisoAjustar nome={cao?.nome} />}
      <div className="formulario">
        <section className="cartao formulario">
          <fieldset><legend>{caesPossiveis.length > 1 || (caes.length > 1 && !id) ? 'Cães' : 'Cão'}</legend>
            <div className="chips">
              {(quem ? caesPossiveis : caes).map((c) => {
                const sim = (quem ?? caoIds).includes(c.id)
                return <button key={c.id} type="button" aria-pressed={sim} className={`chip chip-grande chip-cao ${sim ? 'ativo' : ''}`} style={estiloCao(c, sim)} onClick={() => alternarCao(c.id)}>{nomeBolinha(c, sim)}</button>
              })}
            </div>
            {quem && outros && (aConfirmar ? <AvisoPlanoOutro outros={outros} escolhidos={quem} /> : <AvisoTreinoGuardado outros={outros} escolhidos={quem} dono={original?.cao_id ?? ''} />)}
          </fieldset>

          <fieldset><legend>Quando?</legend>
            {diaFixo ? (
              <div className="chips">
                <span className="chip ativo" aria-current="date">{dataCurta(data).replace(',', '')}</span>
                <button type="button" className="link" onClick={() => { setDiaFixo(false); setOutroDia(true) }}>Mudar dia</button>
              </div>
            ) : <>
            <div className="chips">
              {DIAS.map((x) => (
                <button key={x.n} type="button" aria-pressed={!outroDia && data === x.d} className={`chip ${!outroDia && data === x.d ? 'ativo' : ''}`} onClick={() => { setOutroDia(false); setData(x.d) }}>{x.n}</button>
              ))}
              <button type="button" aria-pressed={outroDia} className={`chip ${outroDia ? 'ativo' : ''}`} onClick={() => setOutroDia(true)}>Outro dia</button>
            </div>
            {outroDia && <input type="date" value={data} min={modoPlanear ? hoje : undefined} max={!id && params.get('estado') === 'realizado' ? hoje : undefined} onChange={(e) => e.target.value && setData(e.target.value)} />}
            </>}
          </fieldset>

          <fieldset><legend>Exercício</legend>
            {agruparGrids(exercicios.filter((e) => e.ativo || e.id === exId)).map((c) => (
              <div key={c.curso} className="grids-curso">
                {agruparGrids(exercicios).length > 1 && <span className="detalhe">{c.curso}</span>}
                <div className="chips">
                  {c.exercicios.map((e) => (
                    <button key={e.id} type="button" aria-pressed={exId === e.id} className={`chip ${exId === e.id ? 'ativo' : ''}`} onClick={() => { setExId(e.id); setPassosFeitos([]) }}>{nomeCurtoGrid(e)}</button>
                  ))}
                </div>
              </div>
            ))}
          </fieldset>

          {ex && passos.length > 0 && (
            <fieldset><legend>Passos</legend>
              <div className="chips">
                {passos.map((p) => (
                  <button key={p.nome} type="button" aria-pressed={passosFeitos.includes(p.nome)} className={`chip chip-sub ${passosFeitos.includes(p.nome) ? 'ativo' : ''}`} onClick={() => setPassosFeitos((l) => (l.includes(p.nome) ? l.filter((x) => x !== p.nome) : [...l, p.nome]))}>{p.nome}</button>
                ))}
              </div>
              <details className="grids-esquema">
                <summary>Ver esquema · distâncias e alturas</summary>
                <FichaGrid e={ex} cat={catDoCao(cao?.categoria_competicao)} />
              </details>
            </fieldset>
          )}

          {!futuro && (
            <fieldset><legend>Como correu?</legend>
              {caesEstrelas
                ? <EstrelasPorCao tamanho={30} rotulo="Como correu" linhas={caesEstrelas.map((cid) => caes.find((c) => c.id === cid)).filter((c) => c !== undefined).map((c) => ({ cao: c, valor: estrelaDe(c.id), aoMudar: (v) => setEstrelasCaes({ ...estrelasCaes, [c.id]: v }) }))} />
                : <Estrelas valor={estrelas} aoMudar={setEstrelas} tamanho={34} rotulo="Como correu" />}
            </fieldset>
          )}

          <label>Nota (opcional)
            <input value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Ex.: já não toca na 3.ª barra" />
          </label>
        </section>

        <Erro mensagem={erro} />
        {/* Igual ao Agility e Fitness (21/12): Guardar grande preso em baixo, o resto no fim */}
        <div className="acoes barra-acoes">
          <button type="button" className="botao botao-agility" disabled={aGuardar || Boolean(aConfirmar && !outros)} onClick={aoGuardar}>Guardar</button>
          {planoDeHoje && <button type="button" className="botao botao-secundario" onClick={() => setJaFiz(true)}>✓ Já fiz este treino</button>}
        </div>
        <div className="acoes acoes-fim">
          {original?.estado === 'planeado' && data <= hoje && <button type="button" className="botao botao-secundario" disabled={aGuardar} onClick={() => guardar('cancelado')}>Não fiz</button>}
          {id && <button type="button" className="botao botao-perigo" onClick={apagar}><IcLixo tamanho={16} /> Apagar</button>}
        </div>
      </div>
      {dobro && caes && <JaPlaneado cor="agility" caes={caes} iguais={dobro.iguais} dia={data} aoFechar={() => setDobro(null)}
        aoFicarUm={() => guardar(undefined, dobro.resposta, dobro.iguais)} aoGuardarDois={() => guardar(undefined, dobro.resposta, {})} />}
      {perguntar && <ConfirmarCaes caes={caoIds.map((cid) => caes.find((c) => c.id === cid)).filter((c) => c !== undefined)} aoResponder={(r) => guardar(undefined, r)} aoFechar={() => setPerguntar(false)} />}
    </div>
  )
}
