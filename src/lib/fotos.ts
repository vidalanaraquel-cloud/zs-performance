import { useEffect, useState } from 'react'
import { supabase } from './supabase'

const BUCKET = 'fotos'

/** Reduz a fotografia (máx. 1600 px) para ficar leve. Se não conseguir, devolve o ficheiro original. */
async function reduzir(ficheiro: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(ficheiro)
    const max = 1600
    const escala = Math.min(1, max / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * escala)
    canvas.height = Math.round(bitmap.height * escala)
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.85))
    return blob ?? ficheiro
  } catch {
    return ficheiro
  }
}

/** Envia uma fotografia para a pasta privada do utilizador e devolve o caminho guardado. */
export async function enviarFoto(utilizadorId: string, pasta: string, ficheiro: File): Promise<string> {
  const blob = await reduzir(ficheiro)
  const ext = blob.type === 'image/jpeg' ? 'jpg' : (ficheiro.name.split('.').pop() || 'jpg').toLowerCase()
  const caminho = `${utilizadorId}/${pasta}/${crypto.randomUUID()}.${ext}`
  const { error } = await supabase.storage.from(BUCKET).upload(caminho, blob, {
    contentType: blob.type || ficheiro.type,
    upsert: false,
  })
  if (error) throw error
  return caminho
}

export async function apagarFoto(caminho: string | null) {
  if (!caminho) return
  await supabase.storage.from(BUCKET).remove([caminho])
}

const cache = new Map<string, { url: string; expira: number }>()

/** Devolve um endereço temporário (1 hora) para mostrar uma fotografia privada. */
export function useFotoUrl(caminho: string | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(() => {
    const c = caminho ? cache.get(caminho) : undefined
    return c && c.expira > Date.now() ? c.url : null
  })
  useEffect(() => {
    let ativo = true
    if (!caminho) {
      setUrl(null)
      return
    }
    const c = cache.get(caminho)
    if (c && c.expira > Date.now()) {
      setUrl(c.url)
      return
    }
    supabase.storage
      .from(BUCKET)
      .createSignedUrl(caminho, 3600)
      .then(({ data }) => {
        if (!ativo || !data) return
        cache.set(caminho, { url: data.signedUrl, expira: Date.now() + 50 * 60 * 1000 })
        setUrl(data.signedUrl)
      })
    return () => {
      ativo = false
    }
  }, [caminho])
  return url
}

/** Apaga o ficheiro só se nenhum outro registo (ex.: o mesmo treino do outro cão) ainda o usa. */
export async function apagarFotoSeLivre(caminho: string | null) {
  if (!caminho) return
  const { count, error } = await supabase.from('anexos').select('id', { count: 'exact', head: true }).eq('caminho', caminho)
  if (error || (count ?? 0) > 0) return
  await apagarFoto(caminho)
}
