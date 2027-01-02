import type { Competicao, EstadoCompeticao } from './tipos'
import { naoAconteceu } from './tipos'
import { diasEntre } from './evolucao'

export type TipoKit = 'comida' | 'cao' | 'documentos' | 'eu'
export type ItemKit = { id: string; tipo: TipoKit; nome: string; pronto_para: string | null; ordem: number; criado_em: string }

export const TIPOS_KIT: { tipo: TipoKit; nome: string }[] = [
  { tipo: 'comida', nome: 'Comida e água' },
  { tipo: 'cao', nome: 'Cão' },
  { tipo: 'documentos', nome: 'Documentos' },
  { tipo: 'eu', nome: 'Para mim' },
]

/** O cartão da A Team aparece quando faltam estes dias (ou menos) para a prova. */
export const DIAS_LEMBRETE_KIT = 3

export type DiaProva = Pick<Competicao, 'id' | 'cao_id' | 'data' | 'estado' | 'evento_id' | 'nome' | 'local' | 'tipo_prova'>
const chaveDe = (p: DiaProva) => p.evento_id ?? p.id

/** Os dias de prova a que ainda se vai, a partir de hoje, pela ordem das datas. `estados`: só esses. */
function porVir<T extends DiaProva>(provas: T[], hoje: string, estados?: EstadoCompeticao[]): T[] {
  return provas.filter((p) => p.data >= hoje && !naoAconteceu(p.estado) && (!estados || estados.includes(p.estado)))
    .sort((a, b) => a.data.localeCompare(b.data) || chaveDe(a).localeCompare(chaveDe(b)))
}

/** A prova para a qual se está a preparar o kit: a próxima a que se vai (num fim de semana, a mesma até ao último dia). */
export function provaDoKit<T extends DiaProva>(provas: T[], hoje: string): { chave: string; dia: T } | null {
  const dia = porVir(provas, hoje)[0]
  return dia ? { chave: chaveDe(dia), dia } : null
}

/** Sem provas marcadas a lista também serve: os vistos ficam até haver uma prova. */
export const SEM_PROVA = 'sem-prova'
export const estaPronto = (i: Pick<ItemKit, 'pronto_para'>, chave: string) => i.pronto_para === chave
export const contarKit = (itens: Pick<ItemKit, 'pronto_para'>[], chave: string) => ({ prontos: itens.filter((i) => estaPronto(i, chave)).length, total: itens.length })

/** O próximo dia de prova já inscrito, se for hoje ou nos próximos 3 dias, com os cães que lá vão. */
export function provaPerto<T extends DiaProva>(provas: T[], hoje: string): { chave: string; faltam: number; dias: T[] } | null {
  const l = porVir(provas, hoje, ['inscrita', 'realizada'])
  if (!l.length) return null
  const faltam = diasEntre(hoje, l[0].data)
  return faltam > DIAS_LEMBRETE_KIT ? null : { chave: chaveDe(l[0]), faltam, dias: l.filter((p) => p.data === l[0].data) }
}

/* ---------- Aquecer e arrefecer: fica só neste telemóvel, e só nesse dia ---------- */

export const MINUTOS_AQUECER = 10
export type Passo = 'aquecer' | 'arrefecer'
export type Tempos = { aContar?: { passo: Passo; inicio: number }; aquecer?: number; arrefecer?: number }
const CHAVE = 'zs-dia-prova'

export function lerTempos(hoje: string): Record<string, Tempos> {
  try {
    const g = JSON.parse(localStorage.getItem(CHAVE) ?? 'null') as { dia: string; caes: Record<string, Tempos> } | null
    return g?.dia === hoje ? g.caes : {}
  } catch { return {} }
}
export function guardarTempos(hoje: string, caes: Record<string, Tempos>) {
  try { localStorage.setItem(CHAVE, JSON.stringify({ dia: hoje, caes })) } catch { /* sem memória no navegador: conta só enquanto o ecrã está aberto */ }
}
/** 444 segundos -> "7:24" */
export const relogio = (seg: number) => `${Math.floor(seg / 60)}:${String(Math.floor(seg % 60)).padStart(2, '0')}`
