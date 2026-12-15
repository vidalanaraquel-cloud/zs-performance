import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import { hojeISO } from './datas'
import { caminho } from './dados'
import type { Competencia } from './tipos'

/**
 * Treino focado depois da prova: o que a Ana escolheu treinar com base nos pontos fracos da prova.
 * Durante DIAS_FOCO dias substitui as sugestões automáticas "Para o próximo treino" do Agility.
 */
export const DIAS_FOCO = 7

export type FocoTreino = {
  id: string
  cao_id: string
  prova_chave: string
  inicio: string
  fim: string
  competencia_ids: string[]
  nota: string | null
}

/** Foco em curso (hoje entre o início e o fim) de cada cão; "Agora não" (vazio) não conta. */
export function useFocosAtivos(caoIds: string[]): Map<string, FocoTreino> {
  const [focos, setFocos] = useState<Map<string, FocoTreino>>(new Map())
  const hoje = hojeISO()
  const chave = [...caoIds].sort().join(',')
  useEffect(() => {
    if (!chave) return
    let ativo = true
    supabase.from('focos_treino').select('*').in('cao_id', chave.split(',')).lte('inicio', hoje).gte('fim', hoje).order('criado_em')
      .then(({ data }) => {
        if (!ativo) return
        const m = new Map<string, FocoTreino>()
        for (const f of (data as FocoTreino[] | null) ?? []) if (f.competencia_ids.length > 0 || f.nota?.trim()) m.set(f.cao_id, f)
        setFocos(m)
      })
    return () => { ativo = false }
  }, [chave, hoje])
  return focos
}

/** Nome sem a raiz "Técnica": "Slalom › Entradas", "Passarela › Trabalho de saída". */
export function nomeFoco(lista: Competencia[], id: string): string {
  const cam = caminho(lista, id)
  return (cam.length > 1 ? cam.slice(1) : cam).map((c) => c.nome).join(' › ')
}

/** Que grupo de treino corresponde a cada obstáculo com falta na prova (para a dica). */
export const OBSTACULO_GRUPO: Record<string, string> = {
  Vara: 'Salto', Duplo: 'Salto', Muro: 'Softs', Comprimento: 'Softs', Pneu: 'Softs',
  Passarela: 'Passarela', 'Balancé': 'Balancé', 'Paliçada': 'Paliçada',
}

/**
 * Que grupo de treino vem marcado no cartão depois da prova, para cada motivo de eliminação.
 * Chave = motivo ("Discriminação") ou detalhe ("Condução › Layering", "Correção › Varas").
 */
export const ELIMINACAO_GRUPO: Record<string, string> = {
  'Discriminação': 'Discriminação',
  'Condução': 'Mini Sequência', 'Condução › Layering': 'Layering',
  'Correção › Paliçada': 'Paliçada', 'Correção › Balancé': 'Balancé', 'Correção › Passarela': 'Passarela',
  'Correção › Slalom': 'Slalom', 'Correção › Varas': 'Salto',
}
