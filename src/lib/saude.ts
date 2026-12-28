import { diasEntre } from './evolucao'
import { formatarData, somarDias } from './datas'

const DIAS_SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
/** "sex" */
export const diaSemana = (iso: string) => DIAS_SEMANA[new Date(`${iso}T12:00:00`).getDay()]

export type TipoSaude = 'vacina' | 'desparasitacao' | 'exame' | 'fisioterapia' | 'outro'

/** Uma vez que se fez (vacina, desparasitação, sessão de fisioterapia…). */
export type RegistoSaude = {
  id: string
  cao_id: string
  tipo: TipoSaude
  nome: string
  data: string
  /** '' = não repete; '1s','2s','4s' semanas; '1m','3m','6m' meses; '1a','3a' anos */
  repetir: string
  nota: string | null
  /** kg, opcional (pesa-se na clínica); só aparece no perfil do cão como "último peso" */
  peso?: number | null
  /** true = vez MARCADA (ainda por fazer): não conta nas contagens, dá aviso na A Team */
  planeado?: boolean
  /** despesa enviada para o seguro (só na clínica e no veterinário) */
  seguro?: boolean
  criado_em: string
}

export const TIPOS_SAUDE: { id: TipoSaude; nome: string; icone: string }[] = [
  { id: 'vacina', nome: 'Vacina', icone: '💉' },
  { id: 'desparasitacao', nome: 'Desparasitação', icone: '🐛' },
  { id: 'exame', nome: 'Exame', icone: '🔬' },
  { id: 'fisioterapia', nome: 'Fisioterapia', icone: '🩺' },
  { id: 'outro', nome: 'Outro', icone: '📋' },
]
export const iconeSaude = (t: TipoSaude) => TIPOS_SAUDE.find((x) => x.id === t)?.icone ?? '📋'

/** Sugestões de "Qual?" para cada tipo (pode escrever outra). */
export const QUAIS: Record<TipoSaude, string[]> = {
  vacina: ['Raiva', 'Polivalente', 'Leptospirose', 'Tosse do canil', 'Leishmaniose'],
  desparasitacao: ['Interna', 'Externa (pipeta)', 'Externa (coleira)', 'Comprimido'],
  exame: ['Raio X', 'Ecografia', 'Análises'],
  fisioterapia: ['Na clínica', 'Laser em casa', 'Massagem em casa'],
  outro: [],
}

/** Opções de "Repetir a cada" para cada tipo, e a que vem escolhida. */
export const REPETIR: Record<TipoSaude, string[]> = {
  vacina: ['', '6m', '1a', '3a'],
  desparasitacao: ['', '1m', '3m', '6m'],
  exame: ['', '6m', '1a'],
  fisioterapia: ['', '1s', '2s', '4s'],
  outro: ['', '1m', '3m', '1a'],
}
export const REPETIR_PRE: Record<TipoSaude, string> = { vacina: '1a', desparasitacao: '3m', exame: '', fisioterapia: '', outro: '' }

/** As 3 sessões de fisio que se registam com um toque (na página do cão). */
export const FISIO: { nome: string; curto: string; icone: string }[] = [
  { nome: 'Na clínica', curto: 'Clínica', icone: '🏥' },
  { nome: 'Laser em casa', curto: 'Laser', icone: '💡' },
  { nome: 'Massagem em casa', curto: 'Massagem', icone: '👐' },
]

/** Minutos que se escolhem com um toque, em cada sessão de fisio. */
export const MINUTOS_FISIO: Record<string, number[]> = {
  'Na clínica': [30, 45, 60],
  'Laser em casa': [5, 10, 15, 20],
  'Massagem em casa': [5, 10, 15, 20],
}

/** Zonas do corpo que se tocam no desenho do cão (pela ordem em que aparecem escritas). */
export const ZONAS = ['Cabeça', 'Pescoço', 'Ombros', 'Costas', 'Ancas', 'Cauda', 'Patas da frente', 'Patas de trás']

/** O que se pode fazer numa sessão na clínica (escolhe-se um ou vários). */
export const NA_CLINICA = ['Laser', 'Quiropráxia', 'Hidroginástica', 'Acupuntura', 'Eletroacupuntura', 'Outro']
/** Nome curto para a linha pequena da Evolução. */
export const CURTO_CLINICA: Record<string, string> = { 'Quiropráxia': 'Quiro', 'Hidroginástica': 'Hidro', 'Acupuntura': 'Acupunt.', 'Eletroacupuntura': 'Eletroac.' }

/** Tem despesa que pode ir para o seguro? Tudo menos o que se faz em casa (Laser e Massagem). */
export const podeIrAoSeguro = (tipo: TipoSaude, nome: string) => tipo !== 'fisioterapia' || !nome.trim().toLowerCase().endsWith('em casa')

/** O que fez, os minutos e as zonas ficam na nota: "Laser, Hidroginástica · 45 min · Ombros, Ancas". */
export function notaFisio(minutos: number | null, zonas: string[], oQue: string[] = []): string | null {
  const partes = [
    NA_CLINICA.filter((t) => oQue.includes(t)).join(', '),
    minutos ? `${minutos} min` : '',
    ZONAS.filter((z) => zonas.includes(z)).join(', '),
  ].filter(Boolean)
  return partes.length ? partes.join(' · ') : null
}
/** O texto livre da nota de fisio (o que não é "o que fez", minutos nem zonas). */
export function restoNotaFisio(nota: string | null): string {
  const so = (parte: string, lista: string[]) => parte.split(', ').every((x) => lista.includes(x))
  return (nota ?? '').split(' · ').filter((p) => p.trim() && !/^\d+ min$/.test(p) && !so(p, NA_CLINICA) && !so(p, ZONAS)).join(' · ')
}
export function lerNotaFisio(nota: string | null): { minutos: number | null; zonas: string[]; oQue: string[] } {
  const m = nota?.match(/(\d+) min/)
  const primeira = nota?.split(' · ')[0] ?? ''
  return {
    minutos: m ? Number(m[1]) : null,
    zonas: ZONAS.filter((z) => nota?.includes(z)),
    oQue: NA_CLINICA.filter((t) => primeira.split(', ').includes(t)),
  }
}

/** É uma sessão deste tipo de fisio? (os registos antigos "Fisioterapia" contam como clínica) */
const eDeFisio = (r: RegistoSaude, nome: string) => r.nome.trim().toLowerCase() === nome.toLowerCase() || (nome === 'Na clínica' && r.nome.trim().toLowerCase() === 'fisioterapia')

/** Fisio de um cão num período (para a Evolução): sessões e minutos de cada tipo e as zonas mais tratadas. */
export function resumoFisio(registos: RegistoSaude[], caoId: string, inicio: string, fim: string) {
  const l = registos.filter((r) => r.tipo === 'fisioterapia' && !r.planeado && r.cao_id === caoId && r.data >= inicio && r.data <= fim)
  const tipos = FISIO.map((f) => {
    const s = l.filter((r) => eDeFisio(r, f.nome))
    // Na clínica: quantas vezes fez cada coisa (Laser 3 · Hidro 1)
    const oQue = NA_CLINICA.map((t) => ({ nome: t, n: s.filter((r) => lerNotaFisio(r.nota).oQue.includes(t)).length })).filter((x) => x.n > 0)
    return { ...f, sessoes: s.length, minutos: s.reduce((t, r) => t + (lerNotaFisio(r.nota).minutos ?? 0), 0), oQue }
  })
  const zonas = ZONAS.map((z) => ({ zona: z, n: l.filter((r) => lerNotaFisio(r.nota).zonas.includes(z)).length }))
    .filter((x) => x.n > 0).sort((a, b) => b.n - a.n)
  return { total: l.length, tipos, zonas }
}

/** Quantas vezes cada sessão de fisio foi feita: este mês e este ano. */
export function contarFisio(registos: RegistoSaude[], hoje: string): Record<string, { mes: number; ano: number; ultimo: RegistoSaude | null }> {
  const fisio = registos.filter((r) => r.tipo === 'fisioterapia' && !r.planeado)
  const res: Record<string, { mes: number; ano: number; ultimo: RegistoSaude | null }> = {}
  for (const f of FISIO) {
    const l = fisio.filter((r) => eDeFisio(r, f.nome))
    res[f.nome] = {
      mes: l.filter((r) => r.data.slice(0, 7) === hoje.slice(0, 7) && r.data <= hoje).length,
      ano: l.filter((r) => r.data.slice(0, 4) === hoje.slice(0, 4) && r.data <= hoje).length,
      ultimo: [...l].sort((a, b) => b.data.localeCompare(a.data))[0] ?? null,
    }
  }
  return res
}

/** Quantos dias antes da data aparece o aviso na A Team (vacinas: tempo para marcar o veterinário). */
export const ANTECEDENCIA: Record<TipoSaude, number> = { vacina: 10, desparasitacao: 3, exame: 10, fisioterapia: 3, outro: 3 }

export function nomeRepetir(r: string, curto = false): string {
  if (!r) return 'Não repete'
  const n = Number(r.slice(0, -1))
  const u = r.slice(-1)
  const palavra = u === 's' ? (n === 1 ? 'semana' : 'semanas') : u === 'm' ? (n === 1 ? 'mês' : 'meses') : (n === 1 ? 'ano' : 'anos')
  if (curto) return `${n} ${palavra}`
  if (n === 1) return u === 's' ? 'todas as semanas' : u === 'm' ? 'todos os meses' : 'todos os anos'
  return `a cada ${n} ${palavra}`
}

function somarMeses(iso: string, meses: number): string {
  const [a, m, d] = iso.split('-').map(Number)
  const total = a * 12 + (m - 1) + meses
  const na = Math.floor(total / 12)
  const nm = total % 12 + 1
  const ultimo = new Date(Date.UTC(na, nm, 0)).getUTCDate()
  return `${na}-${String(nm).padStart(2, '0')}-${String(Math.min(d, ultimo)).padStart(2, '0')}`
}

/** A próxima data, a partir do dia em que se fez e de "repetir". */
export function proximaData(data: string, repetir: string): string | null {
  if (!repetir) return null
  const n = Number(repetir.slice(0, -1))
  const u = repetir.slice(-1)
  if (u === 's') return somarDias(data, n * 7)
  if (u === 'm') return somarMeses(data, n)
  return somarMeses(data, n * 12)
}

export type EstadoSaude = 'atraso' | 'breve' | 'emdia' | 'sem'

/** O último peso registado (na clínica), para o perfil do cão. */
export function ultimoPeso(registos: RegistoSaude[]): { peso: number; data: string } | null {
  const r = registos.filter((x) => x.peso != null).sort((a, b) => b.data.localeCompare(a.data) || b.criado_em.localeCompare(a.criado_em))[0]
  return r ? { peso: Number(r.peso), data: r.data } : null
}

/** Um "item" = a última vez de cada coisa (ex.: Vacina · Raiva) de um cão, com a próxima data e o estado. */
export type ItemSaude = {
  /** a última vez feita (ou, se ainda nunca foi feita, a vez marcada) */
  ultimo: RegistoSaude
  vezes: number
  proxima: string | null
  estado: EstadoSaude
  dias: number | null
  /** a próxima vez marcada (data escolhida), se houver */
  marcado: RegistoSaude | null
}

const chave = (r: Pick<RegistoSaude, 'cao_id' | 'tipo' | 'nome'>) => `${r.cao_id}|${r.tipo}|${r.nome.trim().toLowerCase()}`

export function itensSaude(registos: RegistoSaude[], hoje: string): ItemSaude[] {
  const grupos = new Map<string, RegistoSaude[]>()
  for (const r of registos) grupos.set(chave(r), [...(grupos.get(chave(r)) ?? []), r])
  const itens: ItemSaude[] = []
  for (const todos of grupos.values()) {
    const lista = todos.filter((r) => !r.planeado)
    // A vez marcada que vem primeiro (uma data escolhida ganha a "repetir a cada")
    const marcado = todos.filter((r) => r.planeado).sort((a, b) => a.data.localeCompare(b.data))[0] ?? null
    const ultimo = [...lista].sort((a, b) => b.data.localeCompare(a.data) || b.criado_em.localeCompare(a.criado_em))[0] ?? marcado!
    const proxima = marcado ? marcado.data : proximaData(ultimo.data, ultimo.repetir)
    const dias = proxima ? diasEntre(hoje, proxima) : null
    const estado: EstadoSaude = dias == null ? 'sem' : dias < 0 ? 'atraso' : dias <= ANTECEDENCIA[ultimo.tipo] ? 'breve' : 'emdia'
    itens.push({ ultimo, vezes: lista.length, proxima, estado, dias, marcado })
  }
  const peso = { atraso: 0, breve: 1, emdia: 2, sem: 3 }
  return itens.sort((a, b) => peso[a.estado] - peso[b.estado] || (a.proxima ?? '9').localeCompare(b.proxima ?? '9') || b.ultimo.data.localeCompare(a.ultimo.data))
}

export function tituloSaude(r: Pick<RegistoSaude, 'tipo' | 'nome'>): string {
  if (r.tipo === 'vacina') return `Vacina · ${r.nome}`
  if (r.tipo === 'desparasitacao') return `Desparasitação · ${r.nome}`
  if (r.tipo === 'exame') return `Exame · ${r.nome}`
  if (r.tipo === 'fisioterapia') return `Fisio · ${FISIO.find((f) => f.nome === r.nome)?.curto ?? r.nome}`
  return r.nome
}

/** "Em atraso desde 01/12", "Faltam 12 dias (21/12)", "É hoje". */
export function textoPrazo(item: ItemSaude): string {
  if (item.proxima == null || item.dias == null) return ''
  const d = formatarData(item.proxima).slice(0, 5)
  if (item.dias < 0) return `Em atraso desde ${d}`
  if (item.dias === 0) return `É hoje (${d})`
  if (item.dias === 1) return `É amanhã (${d})`
  if (item.marcado) return `Marcada ${diaSemana(item.proxima)} ${d} · faltam ${item.dias} dias`
  return `${d} · faltam ${item.dias} dias`
}

/** "Lembrar mais tarde" no aviso: esconde esse aviso durante uns dias (só neste aparelho). */
const ADIAR = 'zs-saude-adiar'
export const DIAS_ADIAR = 3
export function adiados(hoje: string): Record<string, string> {
  try {
    const todos = JSON.parse(localStorage.getItem(ADIAR) ?? '{}') as Record<string, string>
    return Object.fromEntries(Object.entries(todos).filter(([, ate]) => ate > hoje))
  } catch { return {} }
}
export function adiar(r: RegistoSaude, hoje: string) {
  const todos = adiados(hoje)
  todos[chave(r)] = somarDias(hoje, DIAS_ADIAR)
  localStorage.setItem(ADIAR, JSON.stringify(todos))
}
export const chaveSaude = chave

/** Sugestões para a próxima vez: daqui a 1 e 2 semanas (a contar do dia em que se fez). */
export function sugestoesProxima(desde: string): { data: string; texto: string }[] {
  return [1, 2].map((n) => {
    const d = somarDias(desde, n * 7)
    return { data: d, texto: `${diaSemana(d)} ${formatarData(d).slice(0, 5)}` }
  })
}
