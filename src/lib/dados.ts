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

/** Todas as competências (ativas e inativas, para mostrar nomes de treinos antigos). */
export function useCompetencias() {
  const [lista, setLista] = useState<Competencia[]>([])
  useEffect(() => {
    supabase.from('competencias').select('id,nome,ordem,ativa').order('ordem').order('criado_em').then(({ data }) => setLista(data ?? []))
  }, [])
  return lista
}
