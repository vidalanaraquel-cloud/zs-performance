import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { pacote } from '../lib/pacote'
import { dataCurta, hojeISO, segundaDe, somarDias } from '../lib/datas'
import type { Cao, Competicao } from '../lib/tipos'
import { SELECAO_COMPETICAO, tituloProva } from './Competicoes'
import { marcarDescansos } from '../lib/marcarDescanso'
import { descansoRecomendado, diasDistintos } from '../lib/carga'

/** Quantos dias de descanso se podem escolher (o 1.º é sempre o dia a seguir à prova, ou seja, hoje). */
const MAX_DIAS = 3

type Grupo = { chave: string; cao: Cao; provas: Competicao[]; ultima: string; jaDescanso: string[]; seguido: boolean }

/**
 * No dia a seguir a uma prova (ou ao último dia de um fim de semana de provas), pergunta se o cão descansa hoje.
 * Pode escolher mais dias (hoje + amanhã…). "Sim" cria os dias de Descanso no Agility; "Não" esconde o aviso.
 * Em ambos fica guardado na prova. Só aparece nesse dia: depois disso, a pergunta "O que fizeram os Zs?" trata do resto.
 */
export function AvisoDescanso({ caes, aoMarcar }: { caes: Cao[]; aoMarcar?: () => void }) {
  const hoje = hojeISO()
  const [grupos, setGrupos] = useState<Grupo[]>([])
  const chaveCaes = caes.map((c) => c.id).join(',')

  useEffect(() => {
    let ativo = true
    ;(async () => {
      const db = await pacote()
      const { data, error } = await db.from('competicoes').select(SELECAO_COMPETICAO)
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
        lista.push({ chave, cao: caes.find((c) => c.id === provas[0].cao_id)!, provas, ultima, jaDescanso: [], seguido: false })
      }
      // Dias que já estão marcados como descanso, para não repetir; e se a semana passada também teve prova
      for (const g of lista) {
        const seg = segundaDe(g.provas[0].data)
        const { data: antes } = await db.from('competicoes').select('id').eq('cao_id', g.cao.id)
          .in('estado', ['inscrita', 'realizada']).gte('data', somarDias(seg, -7)).lt('data', seg).limit(1)
        g.seguido = !!antes && antes.length > 0
        const { data: d } = await db.from('treinos_agility').select('data').eq('cao_id', g.cao.id).eq('categoria', 'descanso')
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
  const nDias = diasDistintos(g.provas)
  const recomendado = descansoRecomendado(nDias, g.seguido)
  const mangas = g.provas.reduce((t, p) => t + (p.competicao_mangas?.length ?? 0), 0)
  const [n, setN] = useState<number>(recomendado)
  const [aGuardar, setAGuardar] = useState(false)
  const varios = g.provas.length > 1

  async function responder(marcar: boolean) {
    setAGuardar(true)
    const dias = Array.from({ length: n }, (_, i) => somarDias(hoje, i)).filter((d) => !g.jaDescanso.includes(d))
    if (marcar && dias.length) {
      const { error } = await marcarDescansos(dias.map((data) => ({ cao_id: g.cao.id, data, estado: 'realizado' })))
      if (error) { setAGuardar(false); window.alert('Não foi possível guardar. Tente outra vez.'); return }
    }
    await supabase.from('competicoes').update({ descanso_decidido: true }).in('id', g.provas.map((p) => p.id))
    aoResponder(marcar)
  }

  const opcoes = [1, 2, 3].slice(0, MAX_DIAS)
  return (
    <section className="aviso-descanso" role="alert">
      <h2>🛌 {g.cao.nome} teve prova ontem</h2>
      <p className="detalhe">{tituloProva(g.provas[0])}{varios || mangas > 0 ? ` (${[varios ? `${nDias} dias` : '', mangas > 0 ? `${mangas} mangas` : ''].filter(Boolean).join(', ')})` : ''}. Descansa hoje?</p>
      <div className="chips">
        {opcoes.map((k) => (
          <button key={k} type="button" disabled={aGuardar} className={`chip chip-grande ${n === k ? 'ativo' : ''}`} onClick={() => setN(k)}>
            {k === 1 ? 'Só hoje' : `${k} dias (até ${dataCurta(somarDias(hoje, k - 1)).split(',')[0].toLowerCase().slice(0, 3)})`}{k === recomendado ? ' · recomendado' : ''}
          </button>
        ))}
      </div>
      <p className="detalhe">{
        g.seguido ? 'Foi o 2.º fim de semana seguido: o corpo precisa de cerca de 72 h.'
          : nDias >= 3 ? `Depois de ${nDias} dias de prova o corpo precisa de cerca de 72 h.`
            : nDias === 2 ? 'Depois de 2 dias de prova, 2 dias de descanso.'
              : 'Depois de 1 dia de prova, basta hoje.'
      } Nos dias seguintes: passeios e Fitness leve, sem saltos nem velocidade.</p>
      <div className="acoes">
        <button type="button" className="botao botao-agility" disabled={aGuardar} onClick={() => responder(true)}>
          ✓ Sim, descansa
        </button>
        <button type="button" className="botao botao-secundario" disabled={aGuardar} onClick={() => responder(false)}>Não</button>
      </div>
    </section>
  )
}
