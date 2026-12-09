import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { hojeISO, somarDias } from '../lib/datas'
import { diasEntre } from '../lib/evolucao'
import type { Cao, Competicao } from '../lib/tipos'
import { tituloProva } from './Competicoes'

/** O aviso aparece quando faltam estes dias (ou menos) para a prova planeada. */
export const DIAS_AVISO_INSCRICAO = 10
/** O aviso deixa de aparecer quando faltam menos do que estes dias (as inscrições já fecharam). */
export const DIAS_FIM_INSCRICAO = 4

type Grupo = { chave: string; cao: Cao; dias: Competicao[] }

const diaMes = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`

/**
 * Aviso "inscreva-se": provas Planeadas (ainda não Inscritas) que estão a chegar.
 * "Já me inscrevi" marca todos os dias da prova como Inscrita, como o visto da lista de provas.
 */
export function AvisoInscricao({ caes, aoMarcar }: { caes: Cao[]; aoMarcar?: () => void }) {
  const hoje = hojeISO()
  const [grupos, setGrupos] = useState<Grupo[]>([])
  const [aGuardar, setAGuardar] = useState<string | null>(null)
  const chaveCaes = caes.map((c) => c.id).join(',')

  useEffect(() => {
    let ativo = true
    supabase.from('competicoes').select('*').eq('estado', 'planeada')
      .gte('data', hoje).lte('data', somarDias(hoje, DIAS_AVISO_INSCRICAO + 7)).order('data')
      .then(({ data, error }) => {
        if (!ativo || error || !data) return
        const porGrupo = new Map<string, Grupo>()
        for (const p of data as Competicao[]) {
          const cao = caes.find((c) => c.id === p.cao_id)
          if (!cao) continue
          const k = `${p.cao_id}|${p.evento_id ?? p.id}`
          const g = porGrupo.get(k) ?? { chave: k, cao, dias: [] }
          g.dias.push(p)
          porGrupo.set(k, g)
        }
        // Conta o primeiro dia da prova
        setGrupos([...porGrupo.values()].filter((g) => { const f = diasEntre(hoje, g.dias[0].data); return f >= DIAS_FIM_INSCRICAO && f <= DIAS_AVISO_INSCRICAO }))
      })
    return () => { ativo = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chaveCaes, hoje])

  async function inscrita(g: Grupo) {
    setAGuardar(g.chave)
    const { error } = await supabase.from('competicoes').update({ estado: 'inscrita' }).in('id', g.dias.map((d) => d.id))
    setAGuardar(null)
    if (error) { window.alert('Não foi possível guardar. Tente outra vez.'); return }
    setGrupos((l) => l.filter((x) => x.chave !== g.chave))
    aoMarcar?.()
  }

  if (grupos.length === 0) return null
  return (
    <section className="aviso-inscricao" role="alert">
      <h2>📝 Já se inscreveu?</h2>
      <div className="aviso-inscricao-linhas">
        {grupos.map((g) => {
          const primeiro = g.dias[0].data
          const ultimo = g.dias[g.dias.length - 1].data
          const faltam = diasEntre(hoje, primeiro)
          return (
            <div key={g.chave} className="aviso-inscricao-item" style={{ borderLeftColor: g.cao.cor_calendario }}>
              <Link to={`/agility/prova/${g.dias[0].evento_id ?? g.dias[0].id}`} className="aviso-inscricao-texto">
                <strong><span style={{ color: g.cao.cor_calendario }}>{g.cao.nome}</span> · {tituloProva(g.dias[0])}</strong>
                <span className="detalhe">
                  {primeiro === ultimo ? diaMes(primeiro) : `${diaMes(primeiro)} a ${diaMes(ultimo)}`} · {faltam === 0 ? 'é hoje' : faltam === 1 ? 'é amanhã' : `faltam ${faltam} dias`}
                </span>
              </Link>
              <button type="button" className="botao botao-agility" disabled={aGuardar === g.chave} onClick={() => inscrita(g)}>✓ Já me inscrevi</button>
            </div>
          )
        })}
      </div>
    </section>
  )
}
