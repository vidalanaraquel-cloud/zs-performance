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

/** Ordena a árvore de escolhas: cada opção é seguida das suas sub-opções (a qualquer profundidade). */
export function ordenarCompetencias(lista: Competencia[]): Competencia[] {
  const ids = new Set(lista.map((c) => c.id))
  const filhos = (pai: string | null) => lista.filter((c) => (pai ? c.pai_id === pai : !c.pai_id || !ids.has(c.pai_id))).sort((a, b) => a.ordem - b.ordem)
  const res: Competencia[] = []
  const visitar = (c: Competencia, n: number) => { if (n > 10 || res.includes(c)) return; res.push(c); filhos(c.id).forEach((f) => visitar(f, n + 1)) }
  filhos(null).forEach((c) => visitar(c, 0))
  return res
}

/** Todas as escolhas (ativas e inativas, para mostrar nomes de treinos antigos), já ordenadas em árvore. */
export function useCompetencias() {
  const [lista, setLista] = useState<Competencia[]>([])
  useEffect(() => {
    supabase.from('competencias').select('id,nome,ordem,ativa,pai_id,com_texto').order('ordem').order('criado_em').then(({ data }) => setLista(ordenarCompetencias(data ?? [])))
  }, [])
  return lista
}

/** Caminho de uma escolha, da raiz até ela (ex.: Técnica › Passarela › Trabalho de saída › Muro). */
export function caminho(lista: Competencia[], id: string): Competencia[] {
  const res: Competencia[] = []
  let c = lista.find((x) => x.id === id)
  while (c && res.length < 10) { res.unshift(c); c = c.pai_id ? lista.find((x) => x.id === c!.pai_id) : undefined }
  return res
}
export const profundidade = (lista: Competencia[], id: string) => caminho(lista, id).length - 1
export const nomeCaminho = (lista: Competencia[], id: string) => caminho(lista, id).map((c) => c.nome).join(' › ')

/** Nome curto para etiquetas: "Passarela › Muro" em vez do caminho todo. */
export function nomeCurto(lista: Competencia[], id: string): string {
  const cam = caminho(lista, id).slice(1)
  if (cam.length === 0) return caminho(lista, id)[0]?.nome ?? ''
  return cam.length === 1 ? cam[0].nome : `${cam[0].nome} › ${cam[cam.length - 1].nome}`
}

/** Das escolhas feitas, as que não têm nenhuma sub-escolha também escolhida (as "pontas"). */
export function pontas(lista: Competencia[], escolhidas: string[]): string[] {
  return escolhidas.filter((id) => !escolhidas.some((o) => lista.find((c) => c.id === o)?.pai_id === id))
    .sort((a, b) => lista.findIndex((c) => c.id === a) - lista.findIndex((c) => c.id === b))
}

/** Todos os descendentes de uma escolha. */
export function descendentes(lista: Competencia[], id: string): string[] {
  const diretos = lista.filter((c) => c.pai_id === id).map((c) => c.id)
  return diretos.flatMap((d) => [d, ...descendentes(lista, d)])
}
