import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import type { OutroCao } from './planoOutros'
import type { Cao, EstadoTreino } from './tipos'

/*
 * Alterar um treino JÁ GUARDADO nos dois cães (Ana, 26/12): escolhe-se os dois nas bolinhas e a mudança vai para o
 * treino de cada um. Antes só dava para um cão: tocar no Z'Otto tirava o treino ao Zybú e o Z'Otto ficava com dois.
 * Dois treinos no mesmo dia continuam a ser possíveis: só se junta o registo que corresponde a este.
 */

type Base = { id: string; cao_id: string; estado: EstadoTreino; categoria?: string; criado_em: string }
export type Registo = Base & { data: string }
/** plano = o registo dele que corresponde a este. refazer = correspondia, mas noutro estado (ex.: cancelado): é gravado por cima. */
export type Gemeo<T> = OutroCao<T> & { refazer?: string }

// "Igual para os dois" grava os registos no mesmo instante
const JUNTOS_MS = 60_000

/**
 * O registo de cada um dos outros cães que corresponde a este: gravado ao mesmo tempo ou com o mesmo conteúdo.
 * umPorDia: sem nenhum desses, serve também o registo do dia, se cada cão só tiver um.
 * null = ainda a carregar (ou sem internet: nesse caso não se deixa juntar, para não duplicar).
 */
export function useGemeos<T>(
  tabela: 'treinos_agility' | 'sessoes_fitness' | 'treinos_grids', selecao: string,
  registo: Registo | null, caes: Cao[] | null, assinatura: (linha: T) => string, umPorDia: boolean,
): Gemeo<T>[] | null {
  const [lido, setLido] = useState<{ id: string; linhas: (T & Base)[] } | null>(null)
  const id = registo?.id, data = registo?.data
  useEffect(() => {
    if (!id || !data) return
    let ativo = true
    supabase.from(tabela).select(selecao).eq('data', data).then(({ data: linhas, error }) => {
      if (ativo && !error) setLido({ id, linhas: linhas as unknown as (T & Base)[] })
    })
    return () => { ativo = false }
  }, [tabela, selecao, id, data])

  if (!registo || !caes || lido?.id !== registo.id) return null
  const doTipo = lido.linhas.filter((l) => l.categoria === registo.categoria)
  const este = doTipo.find((l) => l.id === registo.id)
  if (!este) return null
  const juntos = (a: Base, b: Base) => Math.abs(Date.parse(a.criado_em) - Date.parse(b.criado_em)) < JUNTOS_MS
  const meus = doTipo.filter((l) => l.cao_id === registo.cao_id && l.id !== registo.id)
  return caes.filter((c) => c.ativo && c.id !== registo.cao_id).map((cao) => {
    // Os que já fazem par com outro treino deste cão ficam de fora
    const livres = doTipo.filter((l) => l.cao_id === cao.id && (juntos(l, este) || !meus.some((m) => juntos(l, m))))
    const par = livres.find((l) => juntos(l, este) && assinatura(l) === assinatura(este)) ?? livres.find((l) => juntos(l, este))
      ?? livres.find((l) => assinatura(l) === assinatura(este)) ?? (umPorDia && !meus.length && livres.length === 1 ? livres[0] : undefined)
    if (par && par.estado !== este.estado) return { cao, plano: null, igual: false, refazer: par.id }
    return { cao, plano: par ?? null, igual: false }
  })
}

/** Só os campos que a Ana mudou neste registo (para os aplicar no do outro cão sem mexer no resto). */
export function soMudancas<D extends object>(dados: D, antes: object): Partial<D> {
  const velho = antes as Record<string, unknown>
  return Object.fromEntries(Object.entries(dados).filter(([k, v]) => String(v ?? '') !== String(velho[k] ?? ''))) as Partial<D>
}

/** Aplica à lista do outro cão o que se acrescentou e tirou nesta. */
export const juntarMudancas = (antes: string[], agora: string[], dele: string[]) =>
  [...dele.filter((x) => !antes.includes(x) || agora.includes(x)), ...agora.filter((x) => !antes.includes(x) && !dele.includes(x))]
