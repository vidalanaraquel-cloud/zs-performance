import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { pacote } from '../lib/pacote'
import { dataCurta, hojeISO, somarDias } from '../lib/datas'
import { useCompetencias } from '../lib/dados'
import { gruposAgility } from '../lib/evolucao'
import { DIAS_FOCO, ELIMINACAO_GRUPO, OBSTACULO_GRUPO } from '../lib/foco'
import type { Cao, Competicao } from '../lib/tipos'
import { tituloProva } from './Competicoes'
import { Dica } from './Dica'

/** Até quantos dias depois da prova ainda se pergunta. */
const DIAS_PERGUNTA = 5
/** Durante quantos dias depois da prova o aviso de descanso pode estar à espera de resposta. */
const DIAS_DESCANSO = 3

type Manga = { competicao_id: string; faltas_obstaculos: string[] | null; eliminado: boolean | null; eliminacao_motivos: string[] | null; eliminacao_onde: string[] | null }
type Grupo = { chave: string; cao: Cao; provas: Competicao[]; ultima: string; faltas: Map<string, number>; eliminados: number; motivos: Map<string, number>; gruposEliminacao: Set<string> }

/**
 * Depois de uma prova (no dia seguinte, e depois de responder ao descanso): "O que quer treinar esta semana?"
 * O que escolher passa a ser as sugestões "Para o próximo treino" do Agility durante 7 dias.
 * "Agora não" deixa as sugestões automáticas.
 */
export function AvisoFoco({ caes }: { caes: Cao[] }) {
  const hoje = hojeISO()
  const [grupos, setGrupos] = useState<Grupo[]>([])
  const chaveCaes = caes.map((c) => c.id).join(',')

  useEffect(() => {
    let ativo = true
    ;(async () => {
      const db = await pacote()
      const { data } = await db.from('competicoes').select('*')
        .in('estado', ['inscrita', 'realizada']).gte('data', somarDias(hoje, -DIAS_PERGUNTA - 3)).lt('data', hoje).order('data')
      if (!data) return
      const porGrupo = new Map<string, Competicao[]>()
      for (const p of data as Competicao[]) {
        if (!caes.some((c) => c.id === p.cao_id)) continue
        const k = `${p.cao_id}|${p.evento_id ?? p.id}`
        porGrupo.set(k, [...(porGrupo.get(k) ?? []), p])
      }
      const { data: ja } = await db.from('focos_treino').select('cao_id, prova_chave').in('cao_id', caes.map((c) => c.id))
      const respondidos = new Set(((ja as { cao_id: string; prova_chave: string }[] | null) ?? []).map((f) => `${f.cao_id}|${f.prova_chave}`))
      const lista: Grupo[] = []
      for (const [chave, provas] of porGrupo) {
        const ultima = provas[provas.length - 1].data
        // Só a partir do dia seguinte ao último dia de provas
        if (ultima >= hoje || ultima < somarDias(hoje, -DIAS_PERGUNTA) || respondidos.has(chave)) continue
        // Um cartão de cada vez: primeiro responde-se ao descanso
        if (provas.some((p) => !p.descanso_decidido) && ultima >= somarDias(hoje, -DIAS_DESCANSO)) continue
        lista.push({ chave, cao: caes.find((c) => c.id === provas[0].cao_id)!, provas, ultima, faltas: new Map(), eliminados: 0, motivos: new Map(), gruposEliminacao: new Set() })
      }
      if (lista.length) {
        const { data: mangas } = await db.from('competicao_mangas').select('competicao_id, faltas_obstaculos, eliminado, eliminacao_motivos, eliminacao_onde')
          .in('competicao_id', lista.flatMap((g) => g.provas.map((p) => p.id)))
        for (const m of (mangas as Manga[] | null) ?? []) {
          const g = lista.find((x) => x.provas.some((p) => p.id === m.competicao_id))
          if (!g) continue
          if (m.eliminado) {
            g.eliminados++
            for (const mo of m.eliminacao_motivos ?? []) {
              g.motivos.set(mo, (g.motivos.get(mo) ?? 0) + 1)
              // Condução sem "Layering" escolhido → Mini Sequência
              if (ELIMINACAO_GRUPO[mo] && !(mo === 'Condução' && (m.eliminacao_onde ?? []).includes('Condução › Layering'))) g.gruposEliminacao.add(ELIMINACAO_GRUPO[mo])
            }
            for (const o of m.eliminacao_onde ?? []) if (ELIMINACAO_GRUPO[o]) g.gruposEliminacao.add(ELIMINACAO_GRUPO[o])
          }
          for (const o of m.faltas_obstaculos ?? []) g.faltas.set(o, (g.faltas.get(o) ?? 0) + 1)
        }
      }
      if (ativo) setGrupos(lista)
    })()
    return () => { ativo = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chaveCaes, hoje])

  if (grupos.length === 0) return null
  return <>{grupos.map((g) => <CartaoFoco key={g.chave} g={g} aoResponder={() => setGrupos((l) => l.filter((x) => x.chave !== g.chave))} />)}</>
}

/** "no sábado", "na segunda" */
function noDia(iso: string): string {
  const dia = dataCurta(iso).split(',')[0].toLowerCase()
  return dia === 'sábado' || dia === 'domingo' ? `no ${dia}` : `na ${dia}`
}

function CartaoFoco({ g, aoResponder }: { g: Grupo; aoResponder: () => void }) {
  const competencias = useCompetencias()
  const hoje = hojeISO()
  const [escolhidos, setEscolhidos] = useState<string[]>([])
  const [nota, setNota] = useState('')
  const [aGuardar, setAGuardar] = useState(false)
  // Os grupos de treino (Salto, Passarela, Slalom…), sem o treino com treinador
  const grupos = gruposAgility(competencias).filter((x) => !/semin|treinador/i.test(x.grupo.nome))
  const quando = g.ultima === somarDias(hoje, -1) ? 'ontem' : noDia(g.ultima)
  const fim = somarDias(hoje, DIAS_FOCO - 1)

  // Dica: faltas por obstáculo e eliminados
  const faltas = [...g.faltas].sort((a, b) => b[1] - a[1]).map(([o, n]) => `${n} ${n === 1 ? 'falta' : 'faltas'} em ${o.toLowerCase()}`)
  const dica = [...faltas, g.eliminados ? `${g.eliminados} ${g.eliminados === 1 ? 'eliminado' : 'eliminados'}${g.motivos.size ? ` (${[...g.motivos].sort((a, b) => b[1] - a[1]).map(([mo, n]) => (n > 1 ? `${mo.toLowerCase()} ×${n}` : mo.toLowerCase())).join(', ')})` : ''}` : null].filter(Boolean).join(' · ')
  const comFalta = new Set([...g.faltas.keys()].map((o) => OBSTACULO_GRUPO[o]).filter(Boolean))

  // O porquê das eliminações já vem marcado (a Ana pode tirar ou juntar outros)
  const [marcado, setMarcado] = useState(false)
  useEffect(() => {
    if (marcado || grupos.length === 0) return
    setMarcado(true)
    setEscolhidos(grupos.filter((x) => g.gruposEliminacao.has(x.grupo.nome)).map((x) => x.grupo.id))
  }, [grupos, marcado, g.gruposEliminacao])

  const alternar = (id: string) => setEscolhidos((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]))

  async function guardar(comFoco: boolean) {
    setAGuardar(true)
    // Só os grupos principais (Salto, Slalom…): mais simples, a pedido da Ana
    const ids = comFoco ? escolhidos : []
    const { error } = await supabase.from('focos_treino').insert({
      cao_id: g.cao.id, prova_chave: g.provas[0].evento_id ?? g.provas[0].id, inicio: hoje, fim,
      competencia_ids: ids, nota: comFoco ? nota.trim() || null : null,
    })
    if (error) { setAGuardar(false); window.alert('Não foi possível guardar. Tente outra vez.'); return }
    aoResponder()
  }

  const algo = escolhidos.length > 0 || nota.trim().length > 0
  return (
    <section className="aviso-descanso aviso-foco" role="alert">
      <h2>🎯 {g.cao.nome}: o que treinar depois da prova?</h2>
      <p className="detalhe">{tituloProva(g.provas[0])}, {quando}.{dica ? ` Na prova: ${dica}.` : ''}</p>
      <p className="detalhe">Toque no que quer treinar: <Dica>{g.gruposEliminacao.size > 0 ? 'Já vem marcado o que deu eliminação; toque para tirar ou juntar outros. ' : ''}É isto que o Agility vai sugerir até {dataCurta(fim).toLowerCase()}.</Dica></p>
      <div className="chips">
        {grupos.map((x) => (
          <button key={x.grupo.id} type="button" disabled={aGuardar}
            className={`chip chip-grande ${escolhidos.includes(x.grupo.id) ? 'ativo' : ''} ${comFalta.has(x.grupo.nome) ? 'com-falta' : ''}`}
            onClick={() => alternar(x.grupo.id)}>
            {x.grupo.nome}{comFalta.has(x.grupo.nome) ? ' ⚠️' : ''}
          </button>
        ))}
      </div>
      <input value={nota} onChange={(e) => setNota(e.target.value)} disabled={aGuardar} placeholder="Ou escreva (opcional): ex. contactos com o handler à frente" aria-label="O que quer treinar (texto)" />
      <div className="acoes">
        <button type="button" className="botao botao-agility" disabled={aGuardar || !algo} onClick={() => guardar(true)}>Treinar isto esta semana</button>
        <button type="button" className="botao botao-secundario" disabled={aGuardar} onClick={() => guardar(false)}>Agora não</button>
      </div>
    </section>
  )
}
