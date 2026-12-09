import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useCompetencias } from '../lib/dados'
import { hojeISO, somarDias } from '../lib/datas'
import { DIAS_ESQUECIDO_AGILITY, diasEntre, gruposAgility, haQuanto } from '../lib/evolucao'
import type { Cao } from '../lib/tipos'

/** Quantos avisos aparecem de cada vez (os mais antigos primeiro); os outros ficam em "Ver mais". */
const MAXIMO = 3
/** "Lembrar mais tarde" esconde o aviso durante estes dias. */
const DIAS_ADIAR = 7

type Linha = { cao_id: string; data: string; treino_competencias: { competencia_id: string }[] | null }
type Parte = { id: string; nome: string; dias: number | null }
type Esquecido = { chave: string; cao: Cao; nome: string; dias: number; nunca: boolean; partes: Parte[] }

const chaveAdiar = (k: string) => `zs-adiar-esquecido:${k}`
const adiado = (k: string, hoje: string) => (localStorage.getItem(chaveAdiar(k)) ?? '') > hoje

/**
 * Aviso "há muito tempo sem treinar": por cão, só ao nível do grupo (Salto, Passarela, Slalom, Grids…),
 * para não haver avisos a toda a hora. Ao tocar, mostra que partes do grupo estão há mais tempo sem treino.
 */
export function AvisoTreinoEsquecido({ caes }: { caes: Cao[] }) {
  const hoje = hojeISO()
  const competencias = useCompetencias()
  const [treinos, setTreinos] = useState<Linha[] | null>(null)
  const [aberto, setAberto] = useState<string | null>(null)
  const [verTodos, setVerTodos] = useState(false)
  const [, setAdiados] = useState(0)
  const chaveCaes = caes.map((c) => c.id).join(',')

  useEffect(() => {
    let ativo = true
    supabase.from('treinos_agility').select('cao_id, data, treino_competencias(competencia_id)')
      .in('cao_id', caes.map((c) => c.id)).eq('estado', 'realizado').eq('categoria', 'treino').lte('data', hoje)
      .order('data', { ascending: false }).limit(5000)
      .then(({ data, error }) => { if (ativo && !error) setTreinos((data as Linha[]) ?? []) })
    return () => { ativo = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chaveCaes, hoje])

  if (!treinos || competencias.length === 0) return null
  const grupos = gruposAgility(competencias)

  const todos: Esquecido[] = []
  for (const cao of caes) {
    const doCao = treinos.filter((t) => t.cao_id === cao.id)
    if (doCao.length === 0) continue // ainda não há treinos registados: não faz sentido avisar
    // Para "nunca treinou", conta desde o primeiro treino registado na app
    const primeiro = doCao[doCao.length - 1].data
    const ultimo = new Map<string, string>()
    for (const t of doCao) for (const tc of t.treino_competencias ?? []) if (!ultimo.has(tc.competencia_id)) ultimo.set(tc.competencia_id, t.data)
    const ultimaDe = (ids: Iterable<string>) => [...ids].map((id) => ultimo.get(id)).filter((d): d is string => !!d).sort().pop()

    for (const g of grupos) {
      const ult = ultimaDe(g.ids)
      const dias = diasEntre(ult ?? primeiro, hoje)
      if (dias <= DIAS_ESQUECIDO_AGILITY) continue
      const chave = `${cao.id}:${g.grupo.id}`
      if (adiado(chave, hoje)) continue
      const partes = g.partes.map((p) => {
        const ids = [p.id, ...competencias.filter((c) => c.ativa && g.ids.has(c.id) && temAntepassado(competencias, c, p.id)).map((c) => c.id)]
        const d = ultimaDe(ids)
        return { id: p.id, nome: p.nome, dias: d ? diasEntre(d, hoje) : null }
      }).sort((a, b) => (b.dias ?? Infinity) - (a.dias ?? Infinity))
      todos.push({ chave, cao, nome: g.grupo.nome, dias, nunca: !ult, partes })
    }
  }
  if (todos.length === 0) return null
  todos.sort((a, b) => b.dias - a.dias)
  const visiveis = verTodos ? todos : todos.slice(0, MAXIMO)

  function adiar(k: string) {
    localStorage.setItem(chaveAdiar(k), somarDias(hoje, DIAS_ADIAR))
    setAberto(null)
    setAdiados((n) => n + 1)
  }

  return (
    <section className="aviso-esquecido" role="alert">
      <h2>🕒 Há muito tempo sem treinar</h2>
      <div className="aviso-esquecido-linhas">
        {visiveis.map((e) => {
          const estaAberto = aberto === e.chave
          return (
            <div key={e.chave} className={`aviso-esquecido-item ${estaAberto ? 'aberto' : ''}`} style={{ borderLeftColor: e.cao.cor_calendario }}>
              <button type="button" className="aviso-esquecido-topo" aria-expanded={estaAberto} onClick={() => setAberto(estaAberto ? null : e.chave)}>
                <span>
                  <strong><span style={{ color: e.cao.cor_calendario }}>{e.cao.nome}</span> · {e.nome}</strong>
                  <span className="detalhe">{e.nunca ? 'Ainda não treinou desde que usa a app' : `Último treino ${haQuanto(e.dias)}`}</span>
                </span>
                <span className="seta" aria-hidden>{estaAberto ? '▲' : '▼'}</span>
              </button>
              {estaAberto && (
                <div className="aviso-esquecido-detalhe">
                  {e.partes.length > 0 && (
                    <ul>
                      {e.partes.map((p) => (
                        <li key={p.id} className={p.dias === null || p.dias > DIAS_ESQUECIDO_AGILITY ? 'velho' : ''}>
                          <span>{p.nome}</span>
                          <span>{p.dias === null ? 'nunca' : haQuanto(p.dias)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="acoes">
                    <Link to={`/agility/treino/novo?cao=${e.cao.id}&data=${somarDias(hoje, 1)}&estado=planeado`} className="botao botao-agility">Planear treino</Link>
                    <button type="button" className="botao botao-secundario" onClick={() => adiar(e.chave)}>Lembrar daqui a 1 semana</button>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
      {todos.length > MAXIMO && (
        <button type="button" className="link aviso-esquecido-mais" onClick={() => setVerTodos(!verTodos)}>
          {verTodos ? 'Ver menos' : `Ver mais ${todos.length - MAXIMO}`}
        </button>
      )}
    </section>
  )
}

function temAntepassado(lista: { id: string; pai_id: string | null }[], c: { pai_id: string | null }, alvo: string, n = 0): boolean {
  if (!c.pai_id || n > 10) return false
  if (c.pai_id === alvo) return true
  const pai = lista.find((x) => x.id === c.pai_id)
  return !!pai && temAntepassado(lista, pai, alvo, n + 1)
}
