import type { Cao } from './tipos'

/**
 * Um só registo por cão, para as letras da semana e do mês (pedido da Ana, 27/12):
 * interessa que houve treino, não quantos. Se um já foi feito, conta o feito e não o planeado.
 */
export function umPorCao<T extends { cao_id: string; estado: string }>(registos: T[], caes: Cao[] | null): T[] {
  return (caes ?? []).flatMap((c) => {
    const doCao = registos.filter((r) => r.cao_id === c.id)
    const um = doCao.find((r) => r.estado !== 'planeado') ?? doCao[0]
    return um ? [um] : []
  })
}
