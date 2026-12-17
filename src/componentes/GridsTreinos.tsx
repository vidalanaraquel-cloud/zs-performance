import { Link } from 'react-router-dom'
import type { Cao } from '../lib/tipos'
import type { ExercicioGrid } from '../lib/grids'
import { tituloTreinoGrid, type TreinoGrid } from '../lib/gridsTreinos'
import { dataCurta } from '../lib/datas'
import { CartaoPlanoHoje, Estrelas, EtiquetaEstado } from './Treinos'
import type { MotivoTipo } from '../lib/motivos'
import { supabase } from '../lib/supabase'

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

/** Plano de Grids de hoje com ✓ Foi isto / ✗ Mudou, igual ao do Agility (pedido da Ana, 17/12). */
export function PlanoHojeGrids({ t, exercicios, cao, aoCancelar }: { t: TreinoGrid; exercicios: ExercicioGrid[] | null; cao?: Cao; aoCancelar: (motivo: MotivoTipo, texto: string) => Promise<void> }) {
  return (
    <CartaoPlanoHoje classe="plano-grids" titulo="Grids planeado" para={`/agility/grids/treino/${t.id}`} aoCancelar={aoCancelar}
      extraTopo={cao && <strong style={{ color: cao.cor_calendario }}>{cao.nome}</strong>}>
      <span>{tituloTreinoGrid(t, exercicios)}{t.nota && <span className="detalhe"> · {t.nota}</span>}</span>
    </CartaoPlanoHoje>
  )
}

/** Cancelar um treino (de Fitness ou Grids) planeado para hoje, com o motivo de um toque. */
export async function cancelarPlano(tabela: 'sessoes_fitness' | 'treinos_grids', id: string, motivo: MotivoTipo, texto: string) {
  const campoTexto = tabela === 'sessoes_fitness' ? 'motivo' : 'nota'
  const { error } = await supabase.from(tabela).update({ estado: 'cancelado', motivo_tipo: motivo, [campoTexto]: texto.trim() || null }).eq('id', id)
  if (error) { window.alert('Não foi possível guardar. Tente outra vez.'); return false }
  return true
}
