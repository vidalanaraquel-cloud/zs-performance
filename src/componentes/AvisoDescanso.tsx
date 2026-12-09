import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { dataCurta, hojeISO, somarDias } from '../lib/datas'
import type { Cao, Competicao } from '../lib/tipos'
import { tituloProva } from './Competicoes'

/** Durante quantos dias depois da prova o aviso ainda aparece. */
const DIAS_AVISO = 3
/** Quantos dias de descanso se podem escolher (a contar do dia a seguir à prova). */
const DIAS_ESCOLHA = 3

type Grupo = { chave: string; cao: Cao; provas: Competicao[]; ultima: string; jaDescanso: string[] }

/**
 * Depois de uma prova (ou de um fim de semana de provas), pergunta se o cão vai descansar.
 * "Sim" cria logo dias de Descanso no Agility; "Não" esconde o aviso. Em ambos fica guardado na prova.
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
        .gte('data', somarDias(hoje, -DIAS_AVISO)).lte('data', somarDias(hoje, 7)).order('data')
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
        // Só depois do último dia de provas (o próprio dia já conta)
        if (ultima > hoje || ultima < somarDias(hoje, -DIAS_AVISO)) continue
        lista.push({ chave, cao: caes.find((c) => c.id === provas[0].cao_id)!, provas, ultima, jaDescanso: [] })
      }
      // Dias que já estão marcados como descanso, para não repetir
      for (const g of lista) {
        const { data: d } = await supabase.from('treinos_agility').select('data').eq('cao_id', g.cao.id).eq('categoria', 'descanso')
          .gte('data', somarDias(g.ultima, 1)).lte('data', somarDias(g.ultima, DIAS_ESCOLHA))
        g.jaDescanso = ((d as { data: string }[] | null) ?? []).map((x) => x.data)
      }
      if (ativo) setGrupos(lista)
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

/** "no sábado", "na segunda" */
function diaDaSemana(iso: string): string {
  const dia = dataCurta(iso).split(',')[0].toLowerCase()
  return dia === 'sábado' || dia === 'domingo' ? `no ${dia}` : `na ${dia}`
}

function CartaoDescanso({ g, aoResponder }: { g: Grupo; aoResponder: (marcou: boolean) => void }) {
  const dias = Array.from({ length: DIAS_ESCOLHA }, (_, i) => somarDias(g.ultima, i + 1))
  const livres = dias.filter((d) => !g.jaDescanso.includes(d))
  // Já vem escolhido o primeiro dia livre de hoje em diante
  const [escolhidos, setEscolhidos] = useState<string[]>((livres.find((d) => d >= hojeISO()) ?? livres[0]) ? [livres.find((d) => d >= hojeISO()) ?? livres[0]] : [])
  const [aGuardar, setAGuardar] = useState(false)
  const hoje = hojeISO()
  const quando = g.ultima === hoje ? 'hoje' : g.ultima === somarDias(hoje, -1) ? 'ontem' : diaDaSemana(g.ultima)

  async function responder(marcar: boolean) {
    setAGuardar(true)
    if (marcar && escolhidos.length) {
      const { error } = await supabase.from('treinos_agility').insert(escolhidos.map((data) => ({ cao_id: g.cao.id, data, estado: 'realizado', categoria: 'descanso' })))
      if (error) { setAGuardar(false); window.alert('Não foi possível guardar. Tente outra vez.'); return }
    }
    await supabase.from('competicoes').update({ descanso_decidido: true }).in('id', g.provas.map((p) => p.id))
    aoResponder(marcar)
  }

  return (
    <section className="aviso-descanso" role="alert">
      <h2>🛌 {g.cao.nome} teve prova {quando}</h2>
      <p className="detalhe">{tituloProva(g.provas[0])}. Quer dar-lhe descanso? Escolha os dias:</p>
      <div className="chips">
        {dias.map((d) => {
          const ja = g.jaDescanso.includes(d)
          const ativo = ja || escolhidos.includes(d)
          return (
            <button key={d} type="button" disabled={ja || aGuardar} className={`chip chip-grande ${ativo ? 'ativo' : ''}`}
              onClick={() => setEscolhidos((l) => (l.includes(d) ? l.filter((x) => x !== d) : [...l, d].sort()))}>
              {dataCurta(d)}{ja ? ' ✓' : ''}
            </button>
          )
        })}
      </div>
      <div className="acoes">
        <button type="button" className="botao botao-agility" disabled={aGuardar || escolhidos.length === 0} onClick={() => responder(true)}>
          Sim, marcar descanso
        </button>
        <button type="button" className="botao botao-secundario" disabled={aGuardar} onClick={() => responder(false)}>Não</button>
      </div>
    </section>
  )
}
