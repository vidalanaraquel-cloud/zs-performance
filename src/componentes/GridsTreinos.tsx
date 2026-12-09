import { Link } from 'react-router-dom'
import type { Cao } from '../lib/tipos'
import type { ExercicioGrid } from '../lib/grids'
import { tituloTreinoGrid, type TreinoGrid } from '../lib/gridsTreinos'
import { dataCurta } from '../lib/datas'
import { Estrelas, EtiquetaEstado } from './Treinos'

/** Uma linha de um treino de Grids (diário, A Team, página do cão). Toca para abrir. */
export function ResumoGrid({ t, exercicios, cao, mostrarData = true, mostrarCao = false }: {
  t: TreinoGrid; exercicios: ExercicioGrid[] | null; cao?: Cao; mostrarData?: boolean; mostrarCao?: boolean
}) {
  return (
    <Link to={`/agility/grids/treino/${t.id}`} className={`resumo-treino grids estado-${t.estado}`} style={cao ? { borderLeftColor: cao.cor_calendario } : undefined}>
      <div className="resumo-topo">
        <span className="grid-letra" aria-hidden>G</span>
        {mostrarData && <strong>{dataCurta(t.data)}</strong>}
        {mostrarCao && cao && <strong style={{ color: cao.cor_calendario }}>{cao.nome}</strong>}
        {t.estado !== 'realizado' && <EtiquetaEstado estado={t.estado} />}
        {t.estado === 'realizado' && <Estrelas valor={t.estrelas} tamanho={15} />}
      </div>
      <div className="resumo-texto">
        <span><b>{tituloTreinoGrid(t, exercicios)}</b></span>
        {t.nota && <span className="detalhe">{t.nota}</span>}
      </div>
    </Link>
  )
}
