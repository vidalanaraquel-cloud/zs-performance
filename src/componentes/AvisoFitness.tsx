import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { pacote } from '../lib/pacote'
import { hojeISO, somarDias } from '../lib/datas'
import { diasEntre } from '../lib/evolucao'
import { caesCansados } from './AvisoPrecisaDescanso'
import type { Cao } from '../lib/tipos'
import { IcMais } from './Icones'

/** Ao fim de quantos dias sem Fitness feito aparece o aviso (contando com hoje). */
export const DIAS_SEM_FITNESS = 5

type Falta = { cao: Cao; dias: number | null; ultima: string | null }

/**
 * Aviso "há X dias sem Fitness": para cada cão, procura o último Fitness FEITO
 * (planeados e cancelados não contam). Na A Team (comX) o aviso tem um X: fecha-o para esse cão até ele voltar a
 * fazer Fitness (guardado no cão, vale no telemóvel e no PC); na página do Fitness continua sempre visível.
 * Se já passaram 5 dias ou mais (um fim de semana de provas de 3 dias não chega para avisar), ou se nunca fez, avisa.
 */
export function AvisoFitness({ caes, comX = false }: { caes: Cao[]; comX?: boolean }) {
  const hoje = hojeISO()
  const [faltas, setFaltas] = useFaltasFitness(caes, comX)

  async function fechar(f: Falta) {
    setFaltas((l) => l.filter((x) => x.cao.id !== f.cao.id))
    await supabase.from('caes').update({ aviso_fitness_visto: f.ultima ?? 'nunca' }).eq('id', f.cao.id)
  }

  if (faltas.length === 0) return null
  const nomes = faltas.map((f) => f.cao.nome)
  const titulo = nomes.length === 1 ? `${nomes[0]} está sem Fitness` : `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]} estão sem Fitness`

  return (
    <section className="aviso-fitness" role="alert">
      <h2>⚠️ {titulo}</h2>
      <div className="aviso-fitness-linhas">
        {faltas.map((f) => { const { cao, dias } = f; return (
          <div key={cao.id} className="aviso-fitness-linha">
            <div>
              <strong style={{ color: cao.cor_calendario }}>{cao.nome}</strong>
              <span>{dias === null ? 'nunca' : `${dias} dias`}</span>
            </div>
            <Link to={`/fitness/sessao/nova?cao=${cao.id}&data=${hoje}&estado=realizado`} className="botao botao-fitness"><IcMais tamanho={18} /> Fitness hoje</Link>
            {comX && <button type="button" className="aviso-inscricao-x" aria-label="Já vi: mostrar só na página do Fitness" title="Já vi: mostrar só na página do Fitness" onClick={() => fechar(f)}>✕</button>}
          </div>
        ) })}
      </div>
    </section>
  )
}

/** Cães que estão há 5 ou mais dias sem Fitness feito (ver AvisoFitness). Também usado nos cartões da página Fitness. */
export function useFaltasFitness(caes: Cao[], comX = false) {
  const hoje = hojeISO()
  const [faltas, setFaltas] = useState<Falta[]>([])

  const chave = caes.map((c) => c.id).join(',')

  useEffect(() => {
    let ativo = true
    // Um cão que precisa de descansar não recebe o aviso de Fitness (seria contraditório)
    const ids = caes.map((c) => c.id)
    pacote().then((db) => Promise.all([
      caesCansados(caes, hoje),
      // Em dia de prova, no dia a seguir, ou em dia marcado como descanso, não faz sentido pedir Fitness
      db.from('competicoes').select('cao_id').in('cao_id', ids).in('estado', ['inscrita', 'realizada']).gte('data', somarDias(hoje, -1)).lte('data', hoje),
      db.from('treinos_agility').select('cao_id').in('cao_id', ids).eq('categoria', 'descanso').eq('data', hoje),
    ]).then(([cansados, provas, desc]) => {
      const fora = new Set([...cansados.map((x) => x.cao.id), ...[...((provas.data as { cao_id: string }[] | null) ?? []), ...((desc.data as { cao_id: string }[] | null) ?? [])].map((x) => x.cao_id)])
      return caes.filter((c) => !fora.has(c.id))
    }).then((lista) => Promise.all(lista.map(async (cao) => {
      const { data, error } = await db.from('sessoes_fitness').select('data')
        .eq('cao_id', cao.id).eq('estado', 'realizado').neq('categoria', 'descanso').lte('data', hoje)
        .order('data', { ascending: false }).limit(1)
      if (error) return null
      const ultima = (data as { data: string }[] | null)?.[0]?.data
      const dias = ultima ? diasEntre(ultima, hoje) : null
      if (comX && cao.aviso_fitness_visto && cao.aviso_fitness_visto === (ultima ?? 'nunca')) return null
      return dias === null || dias >= DIAS_SEM_FITNESS ? { cao, dias, ultima: ultima ?? null } : null
    })))).then((r) => { if (ativo) setFaltas(r.filter((f): f is Falta => f !== null)) })
    return () => { ativo = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, hoje])
  return [faltas, setFaltas] as const
}
