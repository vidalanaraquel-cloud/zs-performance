import { useEffect, useState } from 'react'
import { supabase } from './supabase'

/**
 * Números das regras do campeonato (Normas de Agility 2024, CPC).
 * Mudam de ano para ano: a Ana muda-os na app (Evolução › Pontos do campeonato › Regras) e ficam
 * na tabela regras_campeonato. Aqui estão os valores do regulamento, usados quando ela não mudou nada.
 */
export type Regras = {
  /** Grau 1 → 2: Excelentes Zerados em Agility, com pelo menos N juízes diferentes. */
  g1Zerados: number
  g1Juizes: number
  /** Grau 1: com estes zerados já pode correr provas Joker (art. 33.º). */
  g1Joker: number
  /** Grau 2 → 3: Excelentes Zerados em Agility e em Jumping de Grau 2. */
  g2ZeradosAgility: number
  g2ZeradosJumping: number
  /** Mundial (AWC), Grau 3: pontos de velocidade em Agility e em Jumping. */
  pvAgility: number
  pvJumping: number
  /** Velocidades mínimas (m/s): Small e Medium; Intermediate e Large. */
  velAgilitySM: number
  velJumpingSM: number
  velAgilityIL: number
  velJumpingIL: number
  /** O ponto de velocidade conta com até N faltas (5 pontos cada). */
  pvFaltas: number
  /** Excelência: N duplos zerados, ou N zerados em Agility + N em Jumping. */
  peDuplos: number
  peAgility: number
  peJumping: number
  /** Percentagem mínima dos pontos do Mundial feita em Portugal. */
  percPortugal: number
  /** Provas do CN para poder ir às Seletivas. */
  provasCN: number
}

export const REGRAS_REGULAMENTO: Regras = {
  g1Zerados: 3, g1Juizes: 2, g1Joker: 2,
  g2ZeradosAgility: 3, g2ZeradosJumping: 2,
  pvAgility: 2, pvJumping: 2,
  velAgilitySM: 4.5, velJumpingSM: 4.75, velAgilityIL: 4.75, velJumpingIL: 5,
  pvFaltas: 1,
  peDuplos: 4, peAgility: 4, peJumping: 6,
  percPortugal: 50,
  provasCN: 6,
}

/** Os campos que a Ana pode mudar, por grupos, com o texto que aparece no formulário. */
export const CAMPOS_REGRAS: { titulo: string; campos: [keyof Regras, string][] }[] = [
  { titulo: 'Subir do Grau 1 ao Grau 2', campos: [['g1Zerados', 'Excelentes Zerados em Agility'], ['g1Juizes', 'Juízes diferentes'], ['g1Joker', 'Zerados para poder correr Joker']] },
  { titulo: 'Subir do Grau 2 ao Grau 3', campos: [['g2ZeradosAgility', 'Excelentes Zerados em Agility'], ['g2ZeradosJumping', 'Excelentes Zerados em Jumping']] },
  { titulo: 'Mundial: velocidade (PV)', campos: [['pvAgility', 'Pontos em Agility'], ['pvJumping', 'Pontos em Jumping'], ['velAgilitySM', 'Agility S e M (m/s)'], ['velJumpingSM', 'Jumping S e M (m/s)'], ['velAgilityIL', 'Agility I e L (m/s)'], ['velJumpingIL', 'Jumping I e L (m/s)'], ['pvFaltas', 'Faltas que ainda contam']] },
  { titulo: 'Mundial: excelência (PE)', campos: [['peDuplos', 'Duplos zerados'], ['peAgility', 'ou zerados em Agility'], ['peJumping', 'e zerados em Jumping']] },
  { titulo: 'Outros', campos: [['percPortugal', 'Mínimo feito em Portugal (%)'], ['provasCN', 'Provas CN para as Seletivas']] },
]

let cache: Regras | null = null
const ouvintes = new Set<(r: Regras) => void>()

function juntar(dados: unknown): Regras {
  const r = { ...REGRAS_REGULAMENTO }
  if (dados && typeof dados === 'object') {
    for (const k of Object.keys(r) as (keyof Regras)[]) {
      const v = Number((dados as Record<string, unknown>)[k])
      if ((dados as Record<string, unknown>)[k] != null && Number.isFinite(v)) r[k] = v
    }
  }
  return r
}

/** As regras em uso (as do regulamento até chegarem as da Ana). */
export function useRegras(): Regras {
  const [r, setR] = useState<Regras>(cache ?? REGRAS_REGULAMENTO)
  useEffect(() => {
    ouvintes.add(setR)
    if (!cache) {
      supabase.from('regras_campeonato').select('dados').maybeSingle().then(({ data }) => {
        cache = juntar(data?.dados)
        ouvintes.forEach((f) => f(cache!))
      })
    }
    return () => { ouvintes.delete(setR) }
  }, [])
  return r
}

/** Guarda só o que é diferente do regulamento. */
export async function guardarRegras(r: Regras) {
  const dados: Partial<Regras> = {}
  for (const k of Object.keys(REGRAS_REGULAMENTO) as (keyof Regras)[]) if (r[k] !== REGRAS_REGULAMENTO[k]) dados[k] = r[k]
  const { data: u } = await supabase.auth.getUser()
  const { error } = await supabase.from('regras_campeonato').upsert({ dono: u.user?.id, dados, atualizado_em: new Date().toISOString() })
  if (error) throw error
  cache = juntar(dados)
  ouvintes.forEach((f) => f(cache!))
}
