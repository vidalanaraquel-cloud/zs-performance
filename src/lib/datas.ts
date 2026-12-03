const FUSO = 'Europe/Lisbon'

/** Data de hoje em Lisboa, como "aaaa-mm-dd". */
export function hojeISO(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
}

function deISO(iso: string): Date {
  const [a, m, d] = iso.slice(0, 10).split('-').map(Number)
  return new Date(Date.UTC(a, m - 1, d))
}
function paraISO(d: Date): string {
  return d.toISOString().slice(0, 10)
}

/** "aaaa-mm-dd" -> "dd/mm/aaaa" */
export function formatarData(iso: string | null | undefined): string {
  if (!iso) return ''
  const [a, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}/${a}`
}

export const DIAS_CURTOS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']

/** Os 7 dias (segunda a domingo) da semana atual em Lisboa. */
export function semanaAtual(): { iso: string; dia: string; numero: number; hoje: boolean }[] {
  const hoje = hojeISO()
  const d = deISO(hoje)
  const diaSemana = (d.getUTCDay() + 6) % 7 // 0 = segunda
  const segunda = new Date(d.getTime() - diaSemana * 86400000)
  return DIAS_CURTOS.map((dia, i) => {
    const x = new Date(segunda.getTime() + i * 86400000)
    const iso = paraISO(x)
    return { iso, dia, numero: x.getUTCDate(), hoje: iso === hoje }
  })
}

/** Número da semana ISO (as semanas começam à segunda-feira). */
export function numeroSemana(iso: string): number {
  const d = deISO(iso)
  const dia = (d.getUTCDay() + 6) % 7
  d.setUTCDate(d.getUTCDate() - dia + 3)
  const primeiraQuinta = new Date(Date.UTC(d.getUTCFullYear(), 0, 4))
  return 1 + Math.round(((d.getTime() - primeiraQuinta.getTime()) / 86400000 - 3 + ((primeiraQuinta.getUTCDay() + 6) % 7)) / 7)
}

/** Idade em anos e meses a partir da data de nascimento. */
export function idade(iso: string | null): string {
  if (!iso) return ''
  const n = deISO(iso)
  const h = deISO(hojeISO())
  let meses = (h.getUTCFullYear() - n.getUTCFullYear()) * 12 + (h.getUTCMonth() - n.getUTCMonth())
  if (h.getUTCDate() < n.getUTCDate()) meses--
  if (meses < 0) return ''
  const anos = Math.floor(meses / 12)
  const m = meses % 12
  if (anos === 0) return `${m} ${m === 1 ? 'mês' : 'meses'}`
  return `${anos} ${anos === 1 ? 'ano' : 'anos'}${m ? ` e ${m} ${m === 1 ? 'mês' : 'meses'}` : ''}`
}

/** Soma (ou subtrai) dias a uma data "aaaa-mm-dd". */
export function somarDias(iso: string, dias: number): string {
  return paraISO(new Date(deISO(iso).getTime() + dias * 86400000))
}

/** Segunda-feira da semana a que pertence a data. */
export function segundaDe(iso: string): string {
  const d = deISO(iso)
  return somarDias(iso, -((d.getUTCDay() + 6) % 7))
}

/** Os 7 dias (segunda a domingo) da semana que começa na segunda indicada. */
export function diasDaSemana(segunda: string): { iso: string; dia: string; numero: number; hoje: boolean }[] {
  const hoje = hojeISO()
  return DIAS_CURTOS.map((dia, i) => {
    const iso = somarDias(segunda, i)
    return { iso, dia, numero: deISO(iso).getUTCDate(), hoje: iso === hoje }
  })
}

const DIAS_LONGOS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
/** "aaaa-mm-dd" -> "Quarta, 03/12" */
export function dataCurta(iso: string): string {
  const [, m, d] = iso.slice(0, 10).split('-')
  return `${DIAS_LONGOS[deISO(iso).getUTCDay()]}, ${d}/${m}`
}
