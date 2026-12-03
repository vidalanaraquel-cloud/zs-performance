import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import type { Cao, Competencia } from './tipos'

/** Colunas de um treino com as suas competências (para listas). */
export const SELECAO_TREINO = '*, treino_competencias(id, competencia_id, estrelas, nota)'

export function useCaes(soAtivos = false) {
  const [caes, setCaes] = useState<Cao[] | null>(null)
  useEffect(() => {
    let q = supabase.from('caes').select('*').order('criado_em')
    if (soAtivos) q = q.eq('ativo', true)
    q.then(({ data }) => setCaes(data ?? []))
  }, [soAtivos])
  return caes
}

/** Põe cada sub-escolha logo a seguir à competência principal (ex.: Saltos → Out, Ininin…). */
export function ordenarCompetencias(lista: Competencia[]): Competencia[] {
  const principais = lista.filter((c) => !c.pai_id)
  const filhos = (id: string) => lista.filter((c) => c.pai_id === id)
  const orfas = lista.filter((c) => c.pai_id && !principais.some((p) => p.id === c.pai_id))
  return [...principais.flatMap((p) => [p, ...filhos(p.id)]), ...orfas]
}

/** Todas as competências (ativas e inativas, para mostrar nomes de treinos antigos), já ordenadas. */
export function useCompetencias() {
  const [lista, setLista] = useState<Competencia[]>([])
  useEffect(() => {
    supabase.from('competencias').select('id,nome,ordem,ativa,pai_id').order('ordem').order('criado_em').then(({ data }) => setLista(ordenarCompetencias(data ?? [])))
  }, [])
  return lista
}
