import { supabase } from './supabase'
import type { Cao, EstadoTreino } from './tipos'

/*
 * Um cão só tem UM descanso por dia (Ana, 28/12: marcou descanso para os dois e o Z'Otto, que já o tinha, ficou com dois).
 * Todos os sítios que marcam descanso passam por aqui.
 */

export type DescansoDoDia = { id: string; cao_id: string; data: string; estado: EstadoTreino }

/** Os descansos que estes cães já têm nestes dias. */
export async function descansosJaMarcados(caes: string[], datas: string[]): Promise<DescansoDoDia[]> {
  const { data, error } = await supabase.from('treinos_agility').select('id, cao_id, data, estado')
    .in('cao_id', caes).in('data', datas).eq('categoria', 'descanso').neq('estado', 'cancelado')
  if (error) throw error
  return (data as DescansoDoDia[] | null) ?? []
}

type NovoDescanso = { cao_id: string; data: string; estado: EstadoTreino; motivo_tipo?: string | null; observacoes?: string | null }

/** Marca os descansos que ainda faltam; quem já tem descanso nesse dia fica como está. */
export async function marcarDescansos(linhas: NovoDescanso[]): Promise<{ error: unknown }> {
  try {
    if (!linhas.length) return { error: null }
    const ja = await descansosJaMarcados([...new Set(linhas.map((l) => l.cao_id))], [...new Set(linhas.map((l) => l.data))])
    const faltam = linhas.filter((l) => !ja.some((d) => d.cao_id === l.cao_id && d.data === l.data))
    if (!faltam.length) return { error: null }
    const { error } = await supabase.from('treinos_agility').insert(faltam.map((l) => ({ ...l, categoria: 'descanso' })))
    return { error }
  } catch (error) {
    return { error }
  }
}

const nomes = (caes: Cao[]) => caes.map((c) => c.nome).join(' e o ')

/** "O Z'Otto já tem descanso neste dia. Fica só no Zybú." (null = nenhum dos escolhidos tem) */
export function textoJaDescanso(escolhidos: Cao[], comDescanso: string[], forcado: boolean): string | null {
  const ja = escolhidos.filter((c) => comDescanso.includes(c.id))
  if (!ja.length) return null
  const faltam = escolhidos.filter((c) => !comDescanso.includes(c.id))
  const inicio = `O ${nomes(ja)} já ${ja.length > 1 ? 'têm' : 'tem'} descanso neste dia.`
  if (forcado) return `${inicio} Não soma outro, só guarda o motivo.`
  return faltam.length ? `${inicio} Fica só no ${faltam.map((c) => c.nome).join(' e no ')}.` : `${inicio} Não soma outro.`
}
