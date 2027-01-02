import { Link } from 'react-router-dom'
import type { Cao } from '../lib/tipos'
import type { ExercicioGrid } from '../lib/grids'
import { tituloTreinoGrid, type TreinoGrid } from '../lib/gridsTreinos'
import { dataCurta } from '../lib/datas'
import { CartaoPlanoHoje, Estrelas, EtiquetaEstado } from './Treinos'
import { NomesCaes } from './Diario'
import type { MotivoTipo } from '../lib/motivos'
import { supabase } from '../lib/supabase'

/** Um treino de Grids (A Team, página Grids), com o mesmo aspeto dos cartões de Agility e Fitness. Toca para abrir. */
export function ResumoGrid({ t, exercicios, cao, juntos, mostrarData = true, mostrarCao = false }: {
  t: TreinoGrid; exercicios: ExercicioGrid[] | null; cao?: Cao; /** Os cães, quando fizeram todos o mesmo: um só cartão */ juntos?: Cao[]; mostrarData?: boolean; mostrarCao?: boolean
}) {
  const varios = juntos && juntos.length > 1 ? juntos : null
  return (
    <Link to={`/agility/grids/treino/${t.id}`} className={`resumo-treino grids estado-${t.estado}`} style={cao && !varios ? { borderLeftColor: cao.cor_calendario } : undefined}>
      <div className="resumo-topo">
        {mostrarData && <strong>{dataCurta(t.data)}</strong>}
        {mostrarCao && varios ? <NomesCaes ids={varios.map((c) => c.id)} caes={varios} /> : mostrarCao && cao && <strong style={{ color: cao.cor_calendario }}>{cao.nome}</strong>}
        {t.estado !== 'realizado' && <EtiquetaEstado estado={t.estado} />}
        {/* Na página das Grids já se sabe que é Grids */}
        {!mostrarData && <span className="etiqueta etiqueta-grids">Grids</span>}
      </div>
      <div className="resumo-texto">
        <span className="treinada"><span>{tituloTreinoGrid(t, exercicios)}</span>{t.estado === 'realizado' && <Estrelas valor={t.estrelas} tamanho={15} />}</span>
        {t.nota && <span className="detalhe">{t.nota}</span>}
      </div>
    </Link>
  )
}

/** Plano de Grids de hoje com ✓ Foi isto / ✗ Mudou, igual ao do Agility (pedido da Ana, 17/12). */
export function PlanoHojeGrids({ t, exercicios, cao, aoCancelar }: { t: TreinoGrid; exercicios: ExercicioGrid[] | null; cao?: Cao; aoCancelar: (motivo: MotivoTipo, texto: string) => Promise<void> }) {
  return (
    <CartaoPlanoHoje classe="plano-grids" titulo="Grids planeado" para={`/agility/grids/treino/${t.id}`} mudouPara={`/agility/grids/treino/${t.id}?mudou=1`} aoCancelar={aoCancelar}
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
