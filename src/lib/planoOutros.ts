import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import type { Cao, EstadoTreino } from './tipos'

type LinhaPlano = { id: string; cao_id: string; estado: EstadoTreino; categoria?: string }
/** Outro cão que pode ser registado ao mesmo tempo: o plano que tinha para esse dia (se tinha) e se era igual a este. */
export type OutroCao<T> = { cao: Cao; plano: T | null; igual: boolean }

/**
 * Ao confirmar um plano ("✓ Foi isto"): os outros cães que ainda não têm este treino registado nesse dia.
 * null = ainda a carregar. `treino` a null (não é um plano a confirmar) não procura nada.
 */
export function usePlanoOutros<T>(
  tabela: 'treinos_agility' | 'sessoes_fitness' | 'treinos_grids', selecao: string,
  treino: { id: string; cao_id: string; data: string; categoria?: string } | null,
  caes: Cao[] | null, assinatura: (linha: T) => string,
): OutroCao<T>[] | null {
  const [lido, setLido] = useState<{ chave: string; linhas: (T & LinhaPlano)[] } | null>(null)
  const chave = treino ? [treino.id, treino.data, treino.categoria ?? ''].join('|') : null
  const data = treino?.data
  useEffect(() => {
    if (!chave || !data) return
    let ativo = true
    supabase.from(tabela).select(selecao).eq('data', data).then(({ data: linhas }) => {
      if (ativo) setLido({ chave, linhas: (linhas as unknown as (T & LinhaPlano)[] | null) ?? [] })
    })
    return () => { ativo = false }
  }, [tabela, selecao, chave, data])

  if (!treino || !caes || lido?.chave !== chave) return null
  const doTipo = lido.linhas.filter((l) => l.categoria === treino.categoria)
  const este = lido.linhas.find((l) => l.id === treino.id)
  return caes.filter((c) => c.ativo && c.id !== treino.cao_id).flatMap((cao) => {
    const dele = doTipo.filter((l) => l.cao_id === cao.id)
    const plano = dele.find((l) => l.estado === 'planeado') ?? null
    // Já respondido para este cão (feito ou cancelado): não se volta a gravar
    if (!plano && dele.length > 0) return []
    return [{ cao, plano, igual: Boolean(plano && este && assinatura(plano) === assinatura(este)) }]
  })
}

/** Quem fica escolhido à partida: este cão e os que tinham o mesmo plano. */
export const quemPorDefeito = <T,>(caoId: string, outros: OutroCao<T>[]) => [caoId, ...outros.filter((o) => o.igual).map((o) => o.cao.id)]
