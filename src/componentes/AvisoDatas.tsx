import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { Cao, Competicao } from '../lib/tipos'
import { nomeEstadoCompeticao } from '../lib/tipos'
import { diaCurto, tituloProva } from './Competicoes'

/**
 * Ao marcar uma prova: avisa se alguma data já tem outra prova (de qualquer cão).
 * Só avisa, não impede de gravar. Provas canceladas ou "Não vou" não contam.
 */
export function AvisoDatas({ datas, caes, ignorarEvento }: { datas: string[]; caes: Cao[]; ignorarEvento?: string | null }) {
  const [coincide, setCoincide] = useState<Competicao[]>([])
  const chave = Array.from(new Set(datas.filter(Boolean))).sort().join(',')

  useEffect(() => {
    const dias = chave ? chave.split(',') : []
    if (!dias.length) { setCoincide([]); return }
    let ativo = true
    supabase.from('competicoes').select('*').in('data', dias).in('estado', ['planeada', 'inscrita', 'realizada']).order('data').then(({ data }) => {
      if (!ativo) return
      setCoincide(((data as Competicao[]) ?? []).filter((p) => !ignorarEvento || (p.evento_id ?? p.id) !== ignorarEvento))
    })
    return () => { ativo = false }
  }, [chave, ignorarEvento])

  if (coincide.length === 0) return null
  // Junta os dias da mesma prova numa linha
  const grupos = new Map<string, Competicao[]>()
  for (const p of coincide) {
    const k = `${p.evento_id ?? p.id}|${p.cao_id}`
    grupos.set(k, [...(grupos.get(k) ?? []), p])
  }
  return (
    <div className="aviso-datas" role="status">
      <strong>⚠️ Datas que coincidem</strong>
      <ul>
        {[...grupos.values()].map((g) => {
          const cao = caes.find((c) => c.id === g[0].cao_id)
          return (
            <li key={g[0].id}>
              {g.map((d) => diaCurto(d.data)).join(' e ')}: <strong style={{ color: cao?.cor_calendario }}>{cao?.nome}</strong> já tem <strong>{tituloProva(g[0])}</strong> ({nomeEstadoCompeticao(g[0].estado, g[0].data)})
            </li>
          )
        })}
      </ul>
      <span className="detalhe">Pode gravar na mesma.</span>
    </div>
  )
}
