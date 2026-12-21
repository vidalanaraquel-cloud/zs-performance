import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { pacote } from '../lib/pacote'
import { dataCurta, hojeISO, somarDias } from '../lib/datas'
import type { MotivoTipo } from '../lib/motivos'
import type { Cao } from '../lib/tipos'
import { EscolherMotivo } from './Motivos'
import { Dica } from './Dica'
import { textoDia } from './ResumoRegisto'

type Tabela = 'treinos_agility' | 'treinos_grids' | 'sessoes_fitness'
/** Uma coisa planeada para ontem que ficou por marcar. */
type Pendente = { id: string; cao_id: string; tabela: Tabela; nome: string }
type Reg = { id: string; cao_id: string; data: string; estado?: string; categoria?: string | null }

/** Onde fica o texto livre do motivo em cada tabela. */
const CAMPO_TEXTO: Record<Tabela, string> = { treinos_agility: 'observacoes', treinos_grids: 'nota', sessoes_fitness: 'motivo' }
const LINK_FEITO: Record<Tabela, (id: string) => string> = {
  treinos_agility: (id) => `/agility/treino/${id}?feito=1`,
  treinos_grids: (id) => `/agility/grids/treino/${id}`,
  sessoes_fitness: (id) => `/fitness/sessao/${id}`,
}

/**
 * Pergunta do dia seguinte, na A Team (pedido da Ana, 10/12):
 *  - ontem havia um treino PLANEADO por marcar → "O treino planeado aconteceu?"
 *      ✓ Foi feito (abre o registo) · Cancelado ✓ (+ motivo de um toque) · Descanso ✓
 *  - ontem não há NADA registado → "Ontem não treinou. Foi…"
 *      Descanso ✓ · Treino cancelado ✓ (+ motivo; fica "descanso forçado") · Treinou ✓ (regista o que fez)
 * Um dia sem treino conta sempre como descanso nos balanços; o motivo só serve para a Evolução
 * mostrar quantos descansos foram forçados e porquê.
 * Só pergunta a cães que já têm registos antes de ontem (para não perguntar antes de usar a app).
 */
export function AvisoOntem({ caes, aoMarcar }: { caes: Cao[]; aoMarcar?: () => void }) {
  const hoje = hojeISO()
  const ontem = somarDias(hoje, -1)
  const [vazios, setVazios] = useState<Cao[]>([])
  const [pendentes, setPendentes] = useState<Pendente[]>([])
  const [aGuardar, setAGuardar] = useState(false)
  // Qual linha tem os motivos abertos: id do cão, ou 'dois-vazio' / 'dois-plano'
  const [aCancelar, setACancelar] = useState<string | null>(null)
  const chave = caes.map((c) => c.id).join(',')

  useEffect(() => {
    let ativo = true
    const ids = caes.map((c) => c.id)
    pacote().then((db) => Promise.all([
      db.from('treinos_agility').select('id, cao_id, data, estado, categoria').in('cao_id', ids).lte('data', ontem).order('data', { ascending: false }).limit(2000),
      db.from('treinos_grids').select('id, cao_id, data, estado').in('cao_id', ids).lte('data', ontem).order('data', { ascending: false }).limit(2000),
      db.from('sessoes_fitness').select('id, cao_id, data, estado, categoria').in('cao_id', ids).lte('data', ontem).order('data', { ascending: false }).limit(2000),
      db.from('competicoes').select('id, cao_id, data').in('cao_id', ids).eq('data', ontem),
    ])).then(([a, g, f, p]) => {
      if (!ativo) return
      const lista = (r: { data: unknown }) => (r.data as Reg[] | null) ?? []
      const porMarcar: Pendente[] = [
        ...lista(a).filter((x) => x.data === ontem && x.estado === 'planeado' && x.categoria !== 'descanso')
          .map((x) => ({ id: x.id, cao_id: x.cao_id, tabela: 'treinos_agility' as const, nome: x.categoria === 'trilho' ? 'Trilho' : 'Agility' })),
        ...lista(g).filter((x) => x.data === ontem && x.estado === 'planeado').map((x) => ({ id: x.id, cao_id: x.cao_id, tabela: 'treinos_grids' as const, nome: 'Grids' })),
        ...lista(f).filter((x) => x.data === ontem && x.estado === 'planeado' && x.categoria !== 'descanso').map((x) => ({ id: x.id, cao_id: x.cao_id, tabela: 'sessoes_fitness' as const, nome: 'Fitness' })),
      ]
      const regs = [...lista(a), ...lista(g), ...lista(f), ...lista(p)]
      setPendentes(porMarcar)
      setVazios(caes.filter((c) => {
        const doCao = regs.filter((x) => x.cao_id === c.id)
        const temOntem = doCao.some((x) => x.data === ontem)
        const usaApp = doCao.some((x) => x.data < ontem)
        return usaApp && !temOntem
      }))
    })
    return () => { ativo = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, ontem])

  const comPlano = caes.filter((c) => pendentes.some((p) => p.cao_id === c.id))
  if (vazios.length === 0 && comPlano.length === 0) return null

  async function correr(passos: PromiseLike<{ error: unknown }>[]) {
    setAGuardar(true)
    const rs = await Promise.all(passos)
    setAGuardar(false)
    if (rs.some((r) => r.error)) { window.alert('Não foi possível guardar. Tente outra vez.'); return false }
    setACancelar(null)
    aoMarcar?.()
    return true
  }
  const inserirDescanso = (lista: Cao[], motivo: MotivoTipo | null, texto = '') =>
    supabase.from('treinos_agility').insert(lista.map((c) => ({ cao_id: c.id, data: ontem, estado: 'realizado', categoria: 'descanso', motivo_tipo: motivo, observacoes: texto.trim() || null })))
  const cancelar = (lista: Pendente[], motivo: MotivoTipo | null, texto = '') =>
    lista.map((p) => supabase.from(p.tabela).update({ estado: 'cancelado', motivo_tipo: motivo, ...(texto.trim() ? { [CAMPO_TEXTO[p.tabela]]: texto.trim() } : {}) }).eq('id', p.id))

  // Dia vazio: Descanso (planeado) ou Treino cancelado (= descanso forçado, com motivo)
  async function vazioDescanso(lista: Cao[], motivo: MotivoTipo | null, texto = '') {
    if (await correr([inserirDescanso(lista, motivo, texto)])) {
      const feitos = new Set(lista.map((c) => c.id))
      setVazios((l) => l.filter((c) => !feitos.has(c.id)))
    }
  }
  // Havia plano: Cancelado (com motivo) ou Descanso (cancela o plano e marca descanso)
  async function planoResposta(lista: Cao[], resposta: 'descanso' | { motivo: MotivoTipo; texto: string }) {
    const ids = new Set(lista.map((c) => c.id))
    const doCao = pendentes.filter((p) => ids.has(p.cao_id))
    const passos = resposta === 'descanso'
      ? [...cancelar(doCao, null), inserirDescanso(lista, null)]
      : cancelar(doCao, resposta.motivo, resposta.texto)
    if (await correr(passos)) setPendentes((l) => l.filter((p) => !ids.has(p.cao_id)))
  }

  return (
    <>
      {comPlano.length > 0 && (
        <section className="aviso-descanso aviso-ontem" role="alert">
          <h2>🗓️ Ontem ({dataCurta(ontem)}): o treino planeado aconteceu?</h2>
          {comPlano.map((c) => {
            const doCao = pendentes.filter((p) => p.cao_id === c.id)
            return (
              <div key={c.id} className="ontem-bloco">
                <div className="ontem-nome"><strong style={{ color: c.cor_calendario }}>{c.nome}</strong> <span className="detalhe">· planeado: {doCao.map((p) => p.nome).join(', ')}</span></div>
                <div className="ontem-botoes">
                  {doCao.length === 1
                    ? <Link to={LINK_FEITO[doCao[0].tabela](doCao[0].id)} className="ontem-op op-feito">✓ Foi feito</Link>
                    : doCao.map((p) => <Link key={p.id} to={LINK_FEITO[p.tabela](p.id)} className="ontem-op op-feito">✓ {p.nome} feito</Link>)}
                  <button type="button" className={`ontem-op op-cancelado ${aCancelar === c.id ? 'ativo' : ''}`} disabled={aGuardar} onClick={() => setACancelar(aCancelar === c.id ? null : c.id)}>Cancelado <span className="ontem-visto">✓</span></button>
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
                <button type="button" className={`ontem-op op-cancelado ${aCancelar === 'dois-plano' ? 'ativo' : ''}`} disabled={aGuardar} onClick={() => setACancelar(aCancelar === 'dois-plano' ? null : 'dois-plano')}>Cancelado <span className="ontem-visto">✓</span></button>
                <button type="button" className="ontem-op op-descanso" disabled={aGuardar} onClick={() => planoResposta(comPlano, 'descanso')}>Descanso <span className="ontem-visto">✓</span></button>
              </div>
              {aCancelar === 'dois-plano' && <EscolherMotivo aGuardar={aGuardar} pergunta="Porque foi cancelado?" aoEscolher={(m, t) => planoResposta(comPlano, { motivo: m, texto: t })} />}
            </div>
          )}
        </section>
      )}

      {vazios.length > 0 && (
        <section className="aviso-descanso aviso-ontem" role="alert">
          <h2>🗓️ {textoDia(ontem, hojeISO())}: foi… <Dica>Ontem não ficou nada registado. “Treino cancelado” conta como descanso forçado: na Evolução vê quantos foram e porquê.</Dica></h2>
          {vazios.map((c) => (
            <div key={c.id} className="ontem-bloco">
              <div className="ontem-nome"><strong style={{ color: c.cor_calendario }}>{c.nome}</strong></div>
              <div className="ontem-botoes">
                <button type="button" className="ontem-op op-descanso" disabled={aGuardar} onClick={() => vazioDescanso([c], null)}>Descanso <span className="ontem-visto">✓</span></button>
                <button type="button" className={`ontem-op op-cancelado ${aCancelar === c.id ? 'ativo' : ''}`} disabled={aGuardar} onClick={() => setACancelar(aCancelar === c.id ? null : c.id)}>Treino cancelado <span className="ontem-visto">✓</span></button>
                <Link to={`/agility/treino/novo?cao=${c.id}&data=${ontem}&estado=realizado`} className="ontem-op op-feito">Treinou <span className="ontem-visto">✓</span></Link>
              </div>
              {aCancelar === c.id && <EscolherMotivo aGuardar={aGuardar} pergunta="Porque não treinou?" aoEscolher={(m, t) => vazioDescanso([c], m, t)} />}
            </div>
          ))}
          {vazios.length > 1 && (
            <div className="ontem-bloco ontem-dois-bloco">
              <div className="ontem-nome"><strong>Os dois</strong></div>
              <div className="ontem-botoes dois">
                <button type="button" className="ontem-op op-descanso" disabled={aGuardar} onClick={() => vazioDescanso(vazios, null)}>Descanso <span className="ontem-visto">✓</span></button>
                <button type="button" className={`ontem-op op-cancelado ${aCancelar === 'dois-vazio' ? 'ativo' : ''}`} disabled={aGuardar} onClick={() => setACancelar(aCancelar === 'dois-vazio' ? null : 'dois-vazio')}>Treino cancelado <span className="ontem-visto">✓</span></button>
              </div>
              {aCancelar === 'dois-vazio' && <EscolherMotivo aGuardar={aGuardar} pergunta="Porque não treinaram?" aoEscolher={(m, t) => vazioDescanso(vazios, m, t)} />}
            </div>
          )}
        </section>
      )}
    </>
  )
}
