import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { pacote } from '../lib/pacote'
import { hojeISO } from '../lib/datas'
import type { Cao, Competicao } from '../lib/tipos'
import { contarKit, provaDoKit, provaPerto, type ItemKit } from '../lib/kit'
import { tituloProva } from './Competicoes'

/** Lembrete na A Team, de 3 dias antes até ao dia da prova (só com inscrição feita): abre o kit e, no próprio dia, o Dia de prova. */
export function AvisoProva({ caes }: { caes: Cao[] }) {
  const hoje = hojeISO()
  const [e, setE] = useState<{ perto: NonNullable<ReturnType<typeof provaPerto<Competicao>>>; kit: { prontos: number; total: number } | null } | null>(null)
  useEffect(() => {
    let ativo = true
    pacote().then(async (db) => {
      const [p, m] = await Promise.all([db.from('competicoes').select('*').gte('data', hoje), db.from('kit_itens').select('*')])
      if (!ativo || !p.data) return
      const provas = p.data as unknown as Competicao[]
      const perto = provaPerto(provas, hoje)
      // A conta é a mesma que se vê ao abrir o kit
      setE(perto && { perto, kit: m.data && m.data.length ? contarKit(m.data as unknown as ItemKit[], provaDoKit(provas, hoje)?.chave ?? '') : null })
    })
    return () => { ativo = false }
  }, [hoje])

  if (!e) return null
  const { faltam, dias } = e.perto
  const comProva = caes.filter((c) => dias.some((d) => d.cao_id === c.id))
  if (!comProva.length) return null
  const eHoje = faltam === 0
  return (
    <section className="aviso-inscricao aviso-prova">
      <div>
        <h2>{eHoje ? 'Hoje há prova' : faltam === 1 ? 'Amanhã há prova' : `Prova daqui a ${faltam} dias`}</h2>
        <span className="detalhe">
          {comProva.map((c, i) => <span key={c.id}>{i > 0 && ' e '}<strong style={{ color: c.cor_calendario }}>{c.nome}</strong></span>)}
          {' · '}{tituloProva(dias[0])}{!eHoje && e.kit && ` · ${e.kit.prontos} de ${e.kit.total}`}
        </span>
      </div>
      <Link to={eHoje ? '/provas/dia' : '/provas/kit'} className="botao botao-agility">{eHoje ? 'Abrir' : 'Kit de prova'}</Link>
    </section>
  )
}
