import { useEffect, useState } from 'react'
import { supabase } from './supabase'

/** Categoria de medidas dos cursos de grids. */
export type CatGrid = 'S' | 'M' | 'L'
export type Medida3 = Partial<Record<CatGrid, string>>

/** Um elemento de um grid em linha reta (do cão para o alvo). d = distância desde o anterior, h = altura. */
export type ElementoLinha = { t: 'cao' | 'reg' | 'salto' | 'alvo'; d?: Medida3; h?: Medida3 }
/** Um desenho livre: elementos com posição e ângulo, e o caminho do cão. */
export type Desenho = { w: number; h: number; el: (string | number)[][]; p?: string[] }

/** Como se dispõem os saltos no chão. 'viragem' = 4 saltos em meia-lua. */
export type Montagem = 'viragem'

/** Um passo dentro de um exercício (os "Steps" de cada PDF). */
export type PassoGrid = { nome: string; sequencia?: ElementoLinha[]; desenho?: Desenho; medidas?: ({ rotulo: string } & Medida3)[]; notas?: string; montagem?: Montagem }

export type ExercicioGrid = {
  id: string
  curso: string
  unidade: string | null
  nome: string
  ordem: number
  sequencia: ElementoLinha[] | null
  desenho: Desenho | null
  medidas: ({ rotulo: string } & Medida3)[] | null
  imagem: string | null
  notas: string | null
  passos: PassoGrid[] | null
  ativo: boolean
}

/** Categoria do cão (perfil) → colunas S/M/L dos cursos. */
export function catDoCao(categoria: string | null | undefined): CatGrid | null {
  const c = (categoria ?? '').toUpperCase()
  if (c === 'XS' || c === 'S') return 'S'
  if (c === 'M') return 'M'
  if (c === 'I' || c === 'L') return 'L'
  return null
}

/** "Unidade 1 · Começar" → "U1 · Começar" (nome curto para os balões). */
export function nomeCurtoGrid(e: Pick<ExercicioGrid, 'nome'>): string {
  return e.nome.replace(/^Unidade (\d+)/, 'U$1').replace(/ \(.*\)$/, '')
}

/** Agrupa por curso, pela ordem. */
export function agruparGrids(lista: ExercicioGrid[]) {
  const cursos: { curso: string; exercicios: ExercicioGrid[] }[] = []
  for (const e of lista) {
    let c = cursos.find((x) => x.curso === e.curso)
    if (!c) cursos.push((c = { curso: e.curso, exercicios: [] }))
    c.exercicios.push(e)
  }
  return cursos
}

export function useGrids(versao = 0) {
  const [lista, setLista] = useState<ExercicioGrid[] | null>(null)
  useEffect(() => {
    // Um exercício por curso/PDF (as linhas com "unidade" são do formato antigo e não aparecem)
    supabase.from('grids_exercicios').select('*').is('unidade', null).order('ordem').order('criado_em').then(({ data }) => setLista((data as ExercicioGrid[]) ?? []))
  }, [versao])
  return lista
}

/** Reduz uma fotografia do esquema para uma imagem pequena (guardada no próprio exercício). */
export async function imagemPequena(ficheiro: File, max = 900): Promise<string> {
  const bitmap = await createImageBitmap(ficheiro)
  const escala = Math.min(1, max / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * escala)
  canvas.height = Math.round(bitmap.height * escala)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.72)
}
