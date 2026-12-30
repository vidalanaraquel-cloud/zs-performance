import { pacote } from './pacote'
import { hojeISO, segundaDe, somarDias } from './datas'

/*
 * O que conta como "dia apontado". Uma só regra para o aviso "O que fizeram os Zs?" e para a
 * "semana completa" da A Team, para os dois nunca se contradizerem.
 */

export type TabelaTreino = 'treinos_agility' | 'treinos_grids' | 'sessoes_fitness'
type Reg = { id: string; cao_id: string; data: string; estado?: string; categoria?: string | null }
export type RegTreino = Reg & { tabela: TabelaTreino }
export type Registos = { treinos: RegTreino[]; provas: Reg[] }

/** Tudo o que está apontado até ao dia indicado. null se faltar alguma parte (sem todos os dados não se conclui nada). */
export async function lerRegistos(ids: string[], ate: string): Promise<Registos | null> {
  const db = await pacote()
  const [a, g, f, p] = await Promise.all([
    db.from('treinos_agility').select('id, cao_id, data, estado, categoria').in('cao_id', ids).lte('data', ate),
    db.from('treinos_grids').select('id, cao_id, data, estado').in('cao_id', ids).lte('data', ate),
    db.from('sessoes_fitness').select('id, cao_id, data, estado, categoria').in('cao_id', ids).lte('data', ate),
    db.from('competicoes').select('id, cao_id, data').in('cao_id', ids).in('estado', ['inscrita', 'realizada']).lte('data', ate),
  ])
  if ([a, g, f, p].some((r) => r.error || !r.data)) return null
  const lista = (r: { data: unknown }) => (r.data as Reg[] | null) ?? []
  return {
    treinos: [
      ...lista(a).map((x) => ({ ...x, tabela: 'treinos_agility' as const })),
      ...lista(g).map((x) => ({ ...x, tabela: 'treinos_grids' as const })),
      ...lista(f).map((x) => ({ ...x, tabela: 'sessoes_fitness' as const })),
    ],
    provas: lista(p),
  }
}

/**
 * Um dia de um cão.
 *  - `apontado`: há alguma coisa que diz o que fez (treino, trilho, descanso ou prova). Um treino cancelado não conta.
 *  - `porMarcar`: planos por responder. Um plano esquecido só interessa hoje e ontem; mais para trás, só se o dia não tiver mais nada.
 *  - `vazio`: não há nada apontado (só depois do primeiro registo do cão).
 */
export function diaDoCao({ treinos, provas }: Registos, cao: string, data: string, hoje: string) {
  const doDia = treinos.filter((x) => x.cao_id === cao && x.data === data)
  const planos = doDia.filter((x) => x.estado === 'planeado' && x.categoria !== 'descanso')
  const apontado = doDia.some((x) => x.estado !== 'cancelado' && !planos.includes(x)) || provas.some((x) => x.cao_id === cao && x.data === data)
  const porMarcar = data >= somarDias(hoje, -1) || !apontado ? planos : []
  const vazio = planos.length === 0 && !apontado && [...treinos, ...provas].some((x) => x.cao_id === cao && x.data < data)
  return { doDia, porMarcar, apontado, vazio }
}

/** Esta semana está completa (7 dias apontados em todos os cães) e quantas semanas completas seguidas há, contando com ela. */
export type SemanasCompletas = { completa: boolean; seguidas: number }

export async function semanasCompletas(ids: string[]): Promise<SemanasCompletas | null> {
  const hoje = hojeISO()
  const r = await lerRegistos(ids, hoje)
  if (!r) return null
  const semanaOk = (segunda: string) => [0, 1, 2, 3, 4, 5, 6].every((i) => {
    const data = somarDias(segunda, i)
    if (data > hoje) return false
    const dias = ids.map((id) => diaDoCao(r, id, data, hoje))
    return dias.some((d) => d.apontado) && dias.every((d) => !d.vazio && d.porMarcar.length === 0)
  })
  const esta = segundaDe(hoje)
  const completa = semanaOk(esta)
  let seguidas = completa ? 1 : 0
  for (let s = somarDias(esta, -7); semanaOk(s); s = somarDias(s, -7)) seguidas++
  return { completa, seguidas }
}
