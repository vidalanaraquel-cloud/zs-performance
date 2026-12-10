import { DIAS_ATRASO, exerciciosDaZona, textoDias, type AtrasoCao } from '../lib/fitnessAtraso'
import { hojeISO } from '../lib/datas'
import type { ExercicioFitness } from '../lib/tipos'

/** "Há mais tempo sem treinar": as partes do corpo do Fitness de um cão, da mais esquecida para a mais recente. */
export function QuadroAtraso({ atraso, exercicios }: { atraso: AtrasoCao | undefined; exercicios: ExercicioFitness[] | null }) {
  if (!atraso) return null
  if (!atraso.temFitness) return <aside className="quadro-atraso"><p className="detalhe">Ainda sem Fitness feito: qualquer exercício é bom para começar.</p></aside>
  const hoje = hojeISO()
  return (
    <aside className="quadro-atraso" aria-label="Há mais tempo sem treinar">
      <span className="quadro-atraso-titulo">Há mais tempo sem treinar</span>
      <ul>
        {atraso.zonas.map((z) => {
          const atrasada = z.dias === null || z.dias >= DIAS_ATRASO
          const sugeridos = atrasada ? exerciciosDaZona(atraso, exercicios ?? [], z.nome, hoje).slice(0, 3) : []
          return (
            <li key={z.nome} className={atrasada ? 'atrasada' : ''}>
              <div className="quadro-atraso-linha">
                <span>{z.nome}</span>
                <span className="quadro-atraso-dias">{atrasada ? '⚠️ ' : '✓ '}{textoDias(z.dias)}</span>
              </div>
              {sugeridos.length > 0 && <span className="quadro-atraso-sugeridos">Experimente: {sugeridos.map((x) => x.e.nome).join(' · ')}</span>}
            </li>
          )
        })}
      </ul>
    </aside>
  )
}
