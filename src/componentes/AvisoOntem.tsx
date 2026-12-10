import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { dataCurta, hojeISO, somarDias } from '../lib/datas'
import type { Cao } from '../lib/tipos'

/**
 * "Ontem: descanso?" — quando um cão não tem NADA registado ontem (nem treino, nem Grids,
 * nem Fitness, nem prova, nem descanso), pergunta com um toque se foi descanso.
 * Um dia vazio já conta como descanso nos balanços; isto só serve para não haver esquecimentos.
 * Só pergunta a cães que já têm registos antes de ontem (para não perguntar antes de usar a app).
 */
export function AvisoOntem({ caes, aoMarcar }: { caes: Cao[]; aoMarcar?: () => void }) {
  const hoje = hojeISO()
  const ontem = somarDias(hoje, -1)
  const [porRegistar, setPorRegistar] = useState<Cao[]>([])
  const [aGuardar, setAGuardar] = useState(false)
  const chave = caes.map((c) => c.id).join(',')

  useEffect(() => {
    let ativo = true
    const ids = caes.map((c) => c.id)
    Promise.all([
      supabase.from('treinos_agility').select('cao_id, data').in('cao_id', ids).lte('data', ontem).order('data', { ascending: false }).limit(2000),
      supabase.from('treinos_grids').select('cao_id, data').in('cao_id', ids).lte('data', ontem).order('data', { ascending: false }).limit(2000),
      supabase.from('sessoes_fitness').select('cao_id, data').in('cao_id', ids).lte('data', ontem).order('data', { ascending: false }).limit(2000),
      supabase.from('competicoes').select('cao_id, data').in('cao_id', ids).eq('data', ontem),
    ]).then((rs) => {
      if (!ativo) return
      const regs = rs.flatMap((r) => (r.data as { cao_id: string; data: string }[] | null) ?? [])
      setPorRegistar(caes.filter((c) => {
        const doCao = regs.filter((x) => x.cao_id === c.id)
        const temOntem = doCao.some((x) => x.data === ontem)
        const usaApp = doCao.some((x) => x.data < ontem)
        return usaApp && !temOntem
      }))
    })
    return () => { ativo = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, ontem])

  if (porRegistar.length === 0) return null

  async function descanso(lista: Cao[]) {
    setAGuardar(true)
    const { error } = await supabase.from('treinos_agility').insert(lista.map((c) => ({ cao_id: c.id, data: ontem, estado: 'realizado', categoria: 'descanso' })))
    setAGuardar(false)
    if (error) { window.alert('Não foi possível guardar. Tente outra vez.'); return }
    const feitos = new Set(lista.map((c) => c.id))
    setPorRegistar((l) => l.filter((c) => !feitos.has(c.id)))
    aoMarcar?.()
  }

  return (
    <section className="aviso-descanso aviso-ontem" role="alert">
      <h2>🗓️ Ontem ({dataCurta(ontem)}) foi descanso?</h2>
      <p className="detalhe">Não há nada registado ontem para {porRegistar.map((c) => c.nome).join(' e ')}.</p>
      {porRegistar.map((c) => (
        <div key={c.id} className="ontem-linha">
          <strong style={{ color: c.cor_calendario }}>{c.nome}</strong>
          <div className="acoes">
            <button type="button" className="botao botao-agility" disabled={aGuardar} onClick={() => descanso([c])}>✓ Descanso</button>
            <Link to={`/agility/treino/novo?cao=${c.id}&data=${ontem}&estado=realizado`} className="botao botao-secundario">Registar treino</Link>
          </div>
        </div>
      ))}
      {porRegistar.length > 1 && (
        <button type="button" className="botao botao-agility ontem-dois" disabled={aGuardar} onClick={() => descanso(porRegistar)}>✓ Descanso para os dois</button>
      )}
    </section>
  )
}
