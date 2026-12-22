import { useState } from 'react'
import { ATRASOS_A_VISTA, emAtraso, exerciciosDaZona, LIMITE_ZONA, textoDias, type AtrasoCao } from '../lib/fitnessAtraso'
import { hojeISO } from '../lib/datas'
import { partesNome } from '../lib/fitness'
import type { ExercicioFitness } from '../lib/tipos'
import { LinhaAbre } from './LinhaAbre'

/**
 * Partes do corpo de um cão no Fitness, em duas linhas que abrem ao tocar (pedido da Ana, 22/12):
 * "Precisa de treinar", com as que passaram o seu limite de dias e 2 exercícios sugeridos (os feitos
 * há mais tempo que trabalham essa parte), e "Em dia", com há quantos dias treinou cada uma das outras.
 */
export function QuadroAtraso({ atraso, exercicios }: { atraso: AtrasoCao | undefined; exercicios: ExercicioFitness[] | null }) {
  const [tudo, setTudo] = useState(false)
  if (!atraso) return null
  if (!atraso.temFitness) return <aside className="quadro-atraso"><p className="detalhe">Ainda sem Fitness feito: qualquer exercício é bom para começar.</p></aside>
  const atrasadas = atraso.zonas.filter(emAtraso)
  // A que está há mais dias sem treinar primeiro
  const emDia = atraso.zonas.filter((z) => !emAtraso(z)).sort((a, b) => (b.dias ?? 0) - (a.dias ?? 0))
  const hoje = hojeISO()
  return (
    <aside className="quadro-atraso" aria-label="Há quanto tempo treinou cada parte">
      {atrasadas.length > 0 && (
        <LinhaAbre tipo="aviso" titulo={`⚠️ Precisa de treinar: ${atrasadas.length}`}>
          <ul>
            {(tudo ? atrasadas : atrasadas.slice(0, ATRASOS_A_VISTA)).map((z) => {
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
          {atrasadas.length > ATRASOS_A_VISTA && <button type="button" className="link quadro-atraso-mais" onClick={() => setTudo(!tudo)}>{tudo ? 'Ver menos' : `Ver mais ${atrasadas.length - ATRASOS_A_VISTA}`}</button>}
        </LinhaAbre>
      )}
      {emDia.length > 0 && (
        <LinhaAbre tipo="em-dia" titulo={atrasadas.length > 0 ? `✓ Em dia: ${emDia.length}` : '✓ Tudo em dia'}>
          <ul>
            {emDia.map((z) => (
              <li key={z.nome}>
                <div className="quadro-atraso-linha"><span>{z.nome}</span><span className="quadro-atraso-dias">{textoDias(z.dias)}</span></div>
              </li>
            ))}
          </ul>
        </LinhaAbre>
      )}
    </aside>
  )
}
