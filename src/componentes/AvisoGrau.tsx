import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { pacote } from '../lib/pacote'
import { formatarData, hojeISO, somarDias } from '../lib/datas'
import { epocaAtual } from '../lib/evolucao'
import { useRegras } from '../lib/regras'
import { progressoCao } from '../lib/pontos'
import type { Cao, Competicao, Epoca } from '../lib/tipos'
import { SELECAO_COMPETICAO } from './Competicoes'

/** O aviso de comunicar os pontos de Espanha aparece estes dias antes do fim da época. */
const DIAS_AVISO_ESPANHA = 30
const chaveGrau = (c: Cao, para: number) => `zs-aviso-grau:${c.id}:${para}`
const chaveEspanha = (c: Cao, epoca: string) => `zs-aviso-espanha:${c.id}:${epoca}`

/**
 * Avisos dos pontos do campeonato na A Team:
 * - um cão já tem os pontos para subir de grau (pedir à Subcomissão até 5 dias depois da prova);
 * - perto do fim da época, comunicar ao CPC os pontos feitos em Espanha (a folha do CPC só conta Portugal).
 */
export function AvisoGrau({ caes }: { caes: Cao[] }) {
  const hoje = hojeISO()
  const regras = useRegras()
  const [provas, setProvas] = useState<Competicao[] | null>(null)
  const [epocas, setEpocas] = useState<Epoca[]>([])
  const [escondidos, setEscondidos] = useState(0)
  const [mudados, setMudados] = useState<Record<string, string>>({})

  useEffect(() => {
    pacote().then((db) => {
      db.from('competicoes').select(SELECAO_COMPETICAO).eq('estado', 'realizada').order('data').limit(3000).then(({ data }) => setProvas((data as unknown as Competicao[]) ?? []))
      db.from('epocas').select('*').then(({ data }) => setEpocas((data as unknown as Epoca[]) ?? []))
    })
  }, [])

  if (!provas) return null
  const epoca = epocaAtual(epocas, hoje)
  const itens = caes.map((c0) => {
    const c = mudados[c0.id] ? { ...c0, grau_competicao: mudados[c0.id] } : c0
    return { c, p: progressoCao(c, provas, regras, epoca) }
  })
  void escondidos
  const subir = itens.filter(({ c, p }) => p.subida?.cumprido && !localStorage.getItem(chaveGrau(c, p.subida.para)))
  const espanha = itens.filter(({ c, p }) => p.espanha && hoje >= somarDias(epoca.fim, -DIAS_AVISO_ESPANHA) && !localStorage.getItem(chaveEspanha(c, epoca.nome)))
  if (subir.length === 0 && espanha.length === 0) return null

  function esconder(chave: string) { localStorage.setItem(chave, hoje); setEscondidos((n) => n + 1) }
  async function mudarGrau(c: Cao, para: number) {
    const grau = `Grau ${para}`
    const { error } = await supabase.from('caes').update({ grau_competicao: grau }).eq('id', c.id)
    if (error) { window.alert('Não foi possível guardar. Tente outra vez.'); return }
    setMudados((m) => ({ ...m, [c.id]: grau }))
  }

  return (
    <>
      {subir.map(({ c, p }) => {
        const s = p.subida!
        const prazo = somarDias(s.cumpridoEm!, 5)
        return (
          <section key={c.id} className="aviso-grau" role="alert" style={{ borderLeftColor: c.cor_calendario }}>
            <h2>🎉 {c.nome} já tem os pontos para o Grau {s.para}!</h2>
            <p>
              {s.para === 2
                ? `${s.agility} Excelentes Zerados em Agility, com ${s.juizes} juízes.`
                : `${s.agility} Excelentes Zerados em Agility e ${s.jumping} em Jumping.`}{' '}
              {prazo >= hoje ? <>Peça a passagem à Subcomissão de Agility até <strong>{formatarData(prazo)}</strong> (5 dias depois da prova).</> : 'Peça a passagem à Subcomissão de Agility.'}
              {s.para === 2 && ` Ainda pode fazer no máximo 3 provas de Grau 1${s.provasDepois ? ` (já fez ${s.provasDepois})` : ''}.`}
            </p>
            <div className="acoes">
              <button type="button" className="botao botao-agility" onClick={() => mudarGrau(c, s.para)}>✓ Já mudei para Grau {s.para}</button>
              <button type="button" className="aviso-inscricao-x" aria-label="Esconder este aviso" title="Esconder aviso" onClick={() => esconder(chaveGrau(c, s.para))}>✕</button>
            </div>
            <p className="detalhe">"Já mudei" muda o grau no perfil de {c.nome}.</p>
          </section>
        )
      })}
      {espanha.map(({ c, p }) => {
        const e = p.espanha!
        const partes = [
          e.pvAgility + e.pvJumping > 0 ? `Velocidade: ${[e.pvAgility ? `${e.pvAgility} Agility` : '', e.pvJumping ? `${e.pvJumping} Jumping` : ''].filter(Boolean).join(' e ')}` : '',
          e.peAgility + e.peJumping > 0 ? `Excelência: ${[e.peAgility ? `${e.peAgility} Agility` : '', e.peJumping ? `${e.peJumping} Jumping` : ''].filter(Boolean).join(' e ')}` : '',
        ].filter(Boolean).join(' · ')
        return (
          <section key={`es-${c.id}`} className="aviso-grau espanha" role="alert" style={{ borderLeftColor: c.cor_calendario }}>
            <h2>📨 {c.nome}: comunicar ao CPC os pontos de Espanha</h2>
            <p>{partes}. A folha do CPC só conta as provas em Portugal. <Link to="/evolucao">Ver pontos</Link></p>
            <div className="acoes">
              <button type="button" className="botao botao-agility" onClick={() => esconder(chaveEspanha(c, epoca.nome))}>✓ Já comuniquei</button>
            </div>
          </section>
        )
      })}
    </>
  )
}
