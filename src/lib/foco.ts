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
/** O que o treinador disse para treinar mais vale até à aula seguinte (cerca de 2 semanas). */
export const DIAS_FOCO_TREINADOR = 14

export type FocoTreino = {
  id: string
  cao_id: string
  prova_chave: string
  inicio: string
  fim: string
  competencia_ids: string[]
  nota: string | null
  /** Nome do treinador (treino com treinador); vazio = depois da prova. */
  origem?: string | null
  /** Vários focos ao mesmo tempo (prova + treinador): de onde vem cada escolha. */
  origens?: Record<string, string>
}

/** "depois da prova" ou "do treino com Cesar". */
export const textoOrigem = (origem: string | null | undefined) => (origem ? `do treino com ${origem}` : 'escolhido depois da prova')

/**
 * Foco em curso (hoje entre o início e o fim) de cada cão; "Agora não" (vazio) não conta.
 * Depois da prova e treino com treinador juntam-se num só (o mais recente primeiro), com a origem de cada escolha.
 */
export function useFocosAtivos(caoIds: string[]): Map<string, FocoTreino> {
  const [focos, setFocos] = useState<Map<string, FocoTreino>>(new Map())
  const hoje = hojeISO()
  const chave = [...caoIds].sort().join(',')
  useEffect(() => {
    if (!chave) return
    let ativo = true
    supabase.from('focos_treino').select('*').in('cao_id', chave.split(',')).lte('inicio', hoje).gte('fim', hoje).order('criado_em', { ascending: false })
      .then(({ data }) => {
        if (!ativo) return
        const m = new Map<string, FocoTreino>()
        for (const f of (data as FocoTreino[] | null) ?? []) {
          if (f.competencia_ids.length === 0 && !f.nota?.trim()) continue
          const atual = m.get(f.cao_id)
          const origens = { ...(atual?.origens ?? {}) }
          for (const id of f.competencia_ids) if (!(id in origens)) origens[id] = f.origem ?? ''
          m.set(f.cao_id, atual ? {
            ...atual,
            competencia_ids: [...new Set([...atual.competencia_ids, ...f.competencia_ids])],
            nota: [atual.nota, f.nota].filter((n) => n?.trim()).join(' · ') || null,
            fim: atual.fim > f.fim ? atual.fim : f.fim,
            origens,
          } : { ...f, origens })
        }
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
