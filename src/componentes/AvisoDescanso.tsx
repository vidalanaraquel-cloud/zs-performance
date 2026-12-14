import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { dataCurta, hojeISO, somarDias } from '../lib/datas'
import type { Cao, Competicao } from '../lib/tipos'
import { tituloProva } from './Competicoes'

/** Quantos dias de descanso se podem escolher (o 1.º é sempre o dia a seguir à prova, ou seja, hoje). */
const MAX_DIAS = 3

type Grupo = { chave: string; cao: Cao; provas: Competicao[]; ultima: string; jaDescanso: string[] }

/**
 * No dia a seguir a uma prova (ou ao último dia de um fim de semana de provas), pergunta se o cão descansa hoje.
 * Pode escolher mais dias (hoje + amanhã…). "Sim" cria os dias de Descanso no Agility; "Não" esconde o aviso.
 * Em ambos fica guardado na prova. Só aparece nesse dia: depois disso, a pergunta "Ontem foi descanso?" trata do resto.
 */
export function AvisoDescanso({ caes, aoMarcar }: { caes: Cao[]; aoMarcar?: () => void }) {
  const hoje = hojeISO()
  const [grupos, setGrupos] = useState<Grupo[]>([])
  const chaveCaes = caes.map((c) => c.id).join(',')

  useEffect(() => {
    let ativo = true
    ;(async () => {
      const { data, error } = await supabase.from('competicoes').select('*')
        .in('estado', ['inscrita', 'realizada']).eq('descanso_decidido', false)
        .gte('data', somarDias(hoje, -7)).lte('data', somarDias(hoje, 7)).order('data')
      if (error || !data) return
      const porGrupo = new Map<string, Competicao[]>()
      for (const p of data as Competicao[]) {
        if (!caes.some((c) => c.id === p.cao_id)) continue
        const k = `${p.cao_id}|${p.evento_id ?? p.id}`
        porGrupo.set(k, [...(porGrupo.get(k) ?? []), p])
      }
      const lista: Grupo[] = []
      for (const [chave, provas] of porGrupo) {
        const ultima = provas[provas.length - 1].data
        // Só no dia a seguir ao último dia de provas
        if (ultima !== somarDias(hoje, -1)) continue
        lista.push({ chave, cao: caes.find((c) => c.id === provas[0].cao_id)!, provas, ultima, jaDescanso: [] })
      }
      // Dias que já estão marcados como descanso, para não repetir
      for (const g of lista) {
        const { data: d } = await supabase.from('treinos_agility').select('data').eq('cao_id', g.cao.id).eq('categoria', 'descanso')
          .gte('data', hoje).lte('data', somarDias(hoje, MAX_DIAS - 1))
        g.jaDescanso = ((d as { data: string }[] | null) ?? []).map((x) => x.data)
      }
      // Se hoje já está marcado como descanso, não há nada a perguntar
      if (ativo) setGrupos(lista.filter((g) => !g.jaDescanso.includes(hoje)))
    })()
    return () => { ativo = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chaveCaes, hoje])

  if (grupos.length === 0) return null
  return (
    <>
      {grupos.map((g) => (
        <CartaoDescanso key={g.chave} g={g} aoResponder={(marcou) => { setGrupos((l) => l.filter((x) => x.chave !== g.chave)); if (marcou) aoMarcar?.() }} />
      ))}
    </>
  )
}

function CartaoDescanso({ g, aoResponder }: { g: Grupo; aoResponder: (marcou: boolean) => void }) {
  const hoje = hojeISO()
  // Quantos dias descansa, a contar de hoje (1 = só hoje)
  const [n, setN] = useState(1)
  const [aGuardar, setAGuardar] = useState(false)
  const varios = g.provas.length > 1

  async function responder(marcar: boolean) {
    setAGuardar(true)
    const dias = Array.from({ length: n }, (_, i) => somarDias(hoje, i)).filter((d) => !g.jaDescanso.includes(d))
    if (marcar && dias.length) {
      const { error } = await supabase.from('treinos_agility').insert(dias.map((data) => ({ cao_id: g.cao.id, data, estado: 'realizado', categoria: 'descanso' })))
      if (error) { setAGuardar(false); window.alert('Não foi possível guardar. Tente outra vez.'); return }
    }
    await supabase.from('competicoes').update({ descanso_decidido: true }).in('id', g.provas.map((p) => p.id))
    aoResponder(marcar)
  }

  const opcoes = [1, 2, 3].slice(0, MAX_DIAS)
  return (
    <section className="aviso-descanso" role="alert">
      <h2>🛌 {g.cao.nome} teve prova ontem</h2>
      <p className="detalhe">{tituloProva(g.provas[0])}{varios ? ` (${g.provas.length} dias)` : ''}. Descansa hoje?</p>
      <div className="chips">
        {opcoes.map((k) => (
          <button key={k} type="button" disabled={aGuardar} className={`chip chip-grande ${n === k ? 'ativo' : ''}`} onClick={() => setN(k)}>
            {k === 1 ? 'Só hoje' : `${k} dias (até ${dataCurta(somarDias(hoje, k - 1)).split(',')[0].toLowerCase()})`}
          </button>
        ))}
      </div>
      <div className="acoes">
        <button type="button" className="botao botao-agility" disabled={aGuardar} onClick={() => responder(true)}>
          ✓ Sim, descansa
        </button>
        <button type="button" className="botao botao-secundario" disabled={aGuardar} onClick={() => responder(false)}>Não</button>
      </div>
    </section>
  )
}
