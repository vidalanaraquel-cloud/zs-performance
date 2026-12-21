import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { pacote } from '../lib/pacote'
import { hojeISO, somarDias } from '../lib/datas'
import { DIAS_SEGUIDOS_AVISO, diasDeEsforco, diasSeguidos } from '../lib/descanso'
import type { Cao } from '../lib/tipos'

type Falta = { cao: Cao; n: number; dia: string }

const chaveEsconder = (caoId: string, dia: string) => `zs-esconder-descanso:${caoId}:${dia}`

/**
 * Os cães que treinaram 3 dias seguidos (ou mais) e ainda não têm descanso marcado.
 * A A Team pergunta isto em dois sítios ao mesmo tempo (este aviso e o do Fitness): vai só uma vez à internet.
 */
const aCaminho = new Map<string, Promise<Falta[]>>()
export function caesCansados(caes: Cao[], hoje: string): Promise<Falta[]> {
  const k = `${hoje}|${caes.map((c) => c.id).join(',')}`
  let p = aCaminho.get(k)
  if (!p) {
    p = calcularCansados(caes, hoje)
    aCaminho.set(k, p)
    const largar = () => { setTimeout(() => aCaminho.delete(k), 2000) }
    p.then(largar, largar)
  }
  return p
}

async function calcularCansados(caes: Cao[], hoje: string): Promise<Falta[]> {
  const ids = caes.map((c) => c.id)
  const db = await pacote()
  const [esforco, desc, provas] = await Promise.all([
    diasDeEsforco(ids, somarDias(hoje, -30), hoje),
    db.from('treinos_agility').select('cao_id, data').in('cao_id', ids).eq('categoria', 'descanso').gte('data', hoje).lte('data', somarDias(hoje, 1)),
    // Depois de uma prova já aparece o aviso próprio ("teve prova… quer dar-lhe descanso?")
    db.from('competicoes').select('cao_id').in('cao_id', ids).in('estado', ['inscrita', 'realizada']).eq('descanso_decidido', false).gte('data', somarDias(hoje, -1)).lte('data', hoje),
  ])
  const descansos = (desc.data as { cao_id: string; data: string }[] | null) ?? []
  const comProva = new Set(((provas.data as { cao_id: string }[] | null) ?? []).map((p) => p.cao_id))
  const lista: Falta[] = []
  for (const cao of caes) {
    if (comProva.has(cao.id)) continue
    const { n, incluiHoje } = diasSeguidos(new Set(esforco.filter((x) => x.cao_id === cao.id).map((x) => x.data)), hoje)
    if (n < DIAS_SEGUIDOS_AVISO) continue
    const dia = incluiHoje ? somarDias(hoje, 1) : hoje
    if (descansos.some((d) => d.cao_id === cao.id && d.data === dia)) continue
    lista.push({ cao, n, dia })
  }
  return lista
}

/**
 * Aviso "precisa de descansar": quando um cão fez Agility 3 dias seguidos (treino ou prova; Fitness e Grids não contam).
 * "Marcar descanso" cria logo o dia de Descanso; "Agora não" esconde o aviso até ao dia seguinte.
 */
export function AvisoPrecisaDescanso({ caes, aoMarcar }: { caes: Cao[]; aoMarcar?: () => void }) {
  const hoje = hojeISO()
  const [faltas, setFaltas] = useState<Falta[]>([])
  const [aGuardar, setAGuardar] = useState(false)
  const chave = caes.map((c) => c.id).join(',')

  useEffect(() => {
    let ativo = true
    caesCansados(caes, hoje).then((l) => { if (ativo) setFaltas(l.filter((f) => !localStorage.getItem(chaveEsconder(f.cao.id, f.dia)))) })
    return () => { ativo = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, hoje])

  if (faltas.length === 0) return null

  async function marcar(f: Falta) {
    setAGuardar(true)
    const { error } = await supabase.from('treinos_agility').insert({ cao_id: f.cao.id, data: f.dia, estado: 'realizado', categoria: 'descanso' })
    setAGuardar(false)
    if (error) { window.alert('Não foi possível guardar. Tente outra vez.'); return }
    setFaltas((l) => l.filter((x) => x.cao.id !== f.cao.id))
    aoMarcar?.()
  }
  function esconder(f: Falta) {
    localStorage.setItem(chaveEsconder(f.cao.id, f.dia), '1')
    setFaltas((l) => l.filter((x) => x.cao.id !== f.cao.id))
  }

  return (
    <>
      {faltas.map((f) => {
        const quando = f.dia === hoje ? 'Hoje' : 'Amanhã'
        return (
          <section key={f.cao.id} className="aviso-descanso aviso-cansado" role="alert">
            <h2>😴 {f.cao.nome} precisa de descansar</h2>
            <p className="detalhe">Fez <strong>Agility {f.n} dias seguidos</strong>{f.dia === hoje ? '' : ', contando com hoje'}. {quando} devia ser dia de descanso.</p>
            <div className="acoes">
              <button type="button" className="botao botao-agility" disabled={aGuardar} onClick={() => marcar(f)}>Marcar descanso {quando.toLowerCase()}</button>
              <button type="button" className="botao botao-secundario" disabled={aGuardar} onClick={() => esconder(f)}>Agora não</button>
            </div>
          </section>
        )
      })}
    </>
  )
}
