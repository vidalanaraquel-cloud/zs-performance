import { emAtraso, exerciciosDaZona, LIMITE_ZONA, textoDias, type AtrasoCao } from '../lib/fitnessAtraso'
import { hojeISO } from '../lib/datas'
import { partesNome } from '../lib/fitness'
import type { ExercicioFitness } from '../lib/tipos'

/**
 * Aviso de Fitness de um cão: só aparece quando alguma parte do corpo passou o seu limite de dias
 * sem treinar (pedido da Ana, 16/12: "alertas é para quando não está OK"). Mostra só essas partes,
 * com 2 exercícios sugeridos (os feitos há mais tempo que trabalham essa parte).
 */
export function QuadroAtraso({ atraso, exercicios }: { atraso: AtrasoCao | undefined; exercicios: ExercicioFitness[] | null }) {
  if (!atraso) return null
  if (!atraso.temFitness) return <aside className="quadro-atraso"><p className="detalhe">Ainda sem Fitness feito: qualquer exercício é bom para começar.</p></aside>
  const atrasadas = atraso.zonas.filter(emAtraso)
  if (atrasadas.length === 0) return null
  const hoje = hojeISO()
  return (
    <aside className="quadro-atraso" aria-label="Precisa de treinar">
      <span className="quadro-atraso-titulo">⚠️ Precisa de treinar</span>
      <ul>
        {atrasadas.map((z) => {
          const sugeridos = exerciciosDaZona(atraso, exercicios ?? [], z.nome, hoje).slice(0, 2)
          return (
            <li key={z.nome} className="atrasada">
              <div className="quadro-atraso-linha">
                <span>{z.nome}</span>
                <span className="quadro-atraso-dias">{textoDias(z.dias)}<small> (máx. {LIMITE_ZONA[z.nome] ?? 7})</small></span>
              </div>
              {sugeridos.length > 0 && <span className="quadro-atraso-sugeridos">Experimente: {sugeridos.map((x) => `${x.e.codigo ? `${x.e.codigo} ` : ''}${partesNome(x.e.nome).acao}`).join(' · ')}</span>}
            </li>
          )
        })}
      </ul>
    </aside>
  )
}
