import { useEffect, useState } from 'react'
import { semanasCompletas, type SemanasCompletas } from '../lib/apontado'
import type { Cao } from '../lib/tipos'

/**
 * Linha discreta por baixo dos dias da semana na A Team (30/12): semana completa e semanas seguidas.
 * O descanso conta como apontado. Sem semanas seguidas não aparece nada: nunca aponta o que falta.
 */
export function SemanaCompleta({ caes, recarregar }: { caes: Cao[]; recarregar: number }) {
  const [s, setS] = useState<SemanasCompletas | null>(null)
  const chave = caes.map((c) => c.id).join(',')
  useEffect(() => {
    let ativo = true
    semanasCompletas(chave.split(',')).then((x) => { if (ativo) setS(x) })
    return () => { ativo = false }
  }, [chave, recarregar])

  if (!s || s.seguidas === 0) return null
  if (s.completa) return <p className="semana-completa guardado">✓ Semana completa{s.seguidas > 1 && ` · ${s.seguidas} semanas seguidas`}</p>
  return <p className="semana-completa detalhe">{s.seguidas > 1 ? `✓ ${s.seguidas} semanas completas seguidas` : '✓ Semana passada completa'}</p>
}
