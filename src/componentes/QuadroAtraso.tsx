import { DIAS_ATRASO, textoDias, type AtrasoCao } from '../lib/fitnessAtraso'

/** "Há mais tempo sem treinar": as partes do corpo do Fitness de um cão, da mais esquecida para a mais recente. */
export function QuadroAtraso({ atraso }: { atraso: AtrasoCao | undefined }) {
  if (!atraso) return null
  if (!atraso.temFitness) return <aside className="quadro-atraso"><p className="detalhe">Ainda sem Fitness feito: qualquer exercício é bom para começar.</p></aside>
  return (
    <aside className="quadro-atraso" aria-label="Há mais tempo sem treinar">
      <span className="quadro-atraso-titulo">Há mais tempo sem treinar</span>
      <ul>
        {atraso.zonas.map((z) => {
          const atrasada = z.dias === null || z.dias >= DIAS_ATRASO
          return (
            <li key={z.nome} className={atrasada ? 'atrasada' : ''}>
              <span>{z.nome}</span>
              <span className="quadro-atraso-dias">{atrasada ? '⚠️ ' : '✓ '}{textoDias(z.dias)}</span>
            </li>
          )
        })}
      </ul>
    </aside>
  )
}
