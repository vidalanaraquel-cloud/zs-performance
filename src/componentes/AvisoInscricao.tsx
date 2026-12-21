import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { pacote } from '../lib/pacote'
import { hojeISO, somarDias } from '../lib/datas'
import { diasEntre } from '../lib/evolucao'
import type { Cao, Competicao } from '../lib/tipos'
import { tituloProva } from './Competicoes'
import { Dica } from './Dica'

/** O aviso aparece quando faltam estes dias (ou menos) para a prova planeada. */
export const DIAS_AVISO_INSCRICAO = 10
/** Se a prova ainda estiver Planeada quando faltam menos do que estes dias, passa sozinha a "Não fui". */
export const DIAS_LIMITE_INSCRICAO = 3

const chaveEscondido = (k: string) => `zs-aviso-inscricao-escondido:${k}`

type Grupo = { chave: string; cao: Cao; dias: Competicao[] }

const diaMes = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`

/**
 * Aviso "inscreva-se": provas Planeadas (ainda não Inscritas) a 10 dias ou menos.
 * "Já me inscrevi" marca todos os dias da prova como Inscrita; o X só esconde o aviso ("ainda estou a pensar").
 * Se a prova continuar Planeada quando faltam menos de 3 dias, passa sozinha a "Não fui".
 */
export function AvisoInscricao({ caes, aoMarcar }: { caes: Cao[]; aoMarcar?: () => void }) {
  const hoje = hojeISO()
  const [grupos, setGrupos] = useState<Grupo[]>([])
  const [aGuardar, setAGuardar] = useState<string | null>(null)
  const chaveCaes = caes.map((c) => c.id).join(',')

  useEffect(() => {
    let ativo = true
    pacote().then((db) => db.from('competicoes').select('*').eq('estado', 'planeada')
      .gte('data', somarDias(hoje, -90)).lte('data', somarDias(hoje, DIAS_AVISO_INSCRICAO + 7)).order('data'))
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
        const todos = [...porGrupo.values()]
        const tarde = todos.filter((g) => diasEntre(hoje, g.dias[0].data) < DIAS_LIMITE_INSCRICAO)
        if (tarde.length) {
          // Já passou o prazo e não se inscreveu: fica "Não fui"
          supabase.from('competicoes').update({ estado: 'nao_foi' }).in('id', tarde.flatMap((g) => g.dias.map((d) => d.id)))
            .then(({ error: e }) => { if (!e) aoMarcar?.() })
        }
        setGrupos(todos.filter((g) => {
          const f = diasEntre(hoje, g.dias[0].data)
          return f >= DIAS_LIMITE_INSCRICAO && f <= DIAS_AVISO_INSCRICAO && !localStorage.getItem(chaveEscondido(g.chave))
        }))
      })
    return () => { ativo = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chaveCaes, hoje])

  function esconder(g: Grupo) {
    localStorage.setItem(chaveEscondido(g.chave), hoje)
    setGrupos((l) => l.filter((x) => x.chave !== g.chave))
  }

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
      <h2>📝 Já se inscreveu? <Dica>✕ esconde o aviso. Sem inscrição até {DIAS_LIMITE_INSCRICAO} dias antes, a prova fica "Não vou".</Dica></h2>
      <div className="aviso-inscricao-linhas">
        {grupos.map((g) => {
          const primeiro = g.dias[0].data
          const ultimo = g.dias[g.dias.length - 1].data
          const faltam = diasEntre(hoje, primeiro)
          return (
            <div key={g.chave} className="aviso-inscricao-item" style={{ borderLeftColor: g.cao.cor_calendario }}>
              <Link to={`/provas/prova/${g.dias[0].evento_id ?? g.dias[0].id}`} className="aviso-inscricao-texto">
                <strong><span style={{ color: g.cao.cor_calendario }}>{g.cao.nome}</span> · {tituloProva(g.dias[0])}</strong>
                <span className="detalhe">
                  {primeiro === ultimo ? diaMes(primeiro) : `${diaMes(primeiro)} a ${diaMes(ultimo)}`} · {`faltam ${faltam} dias`}
                </span>
              </Link>
              <button type="button" className="botao botao-agility" disabled={aGuardar === g.chave} onClick={() => inscrita(g)}>✓ Já me inscrevi</button>
              <button type="button" className="aviso-inscricao-x" aria-label="Esconder este aviso (ainda estou a pensar)" title="Esconder aviso" disabled={aGuardar === g.chave} onClick={() => esconder(g)}>✕</button>
            </div>
          )
        })}
      </div>
    </section>
  )
}
