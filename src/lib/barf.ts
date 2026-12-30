import { dataCurta, segundaDe, somarDias } from './datas'

export type CompraBarf = { id: string; data: string; loja: string; kg: number; valor: number | null; sabores: string | null; criado_em: string }
export type ComeBarf = { nome: string; gramas: number; cor?: string }
export type ConfigBarf = { comem: ComeBarf[]; acerto_kg: number | null; acerto_data: string | null }

export const CONFIG_VAZIA: ConfigBarf = { comem: [], acerto_kg: null, acerto_data: null }

// A Ana encomenda às segundas e chega à quarta (29/12)
const DIAS_ENTREGA = 2
export const chegaEm = (data: string) => somarDias(data, DIAS_ENTREGA)

const diasEntre = (a: string, b: string) => Math.round((Date.parse(b.slice(0, 10)) - Date.parse(a.slice(0, 10))) / 86400000)
export const gramasDia = (c: ConfigBarf) => c.comem.reduce((s, x) => s + (Number(x.gramas) || 0), 0)

/**
 * Quanto há no congelador: o último acerto + o que chegou depois − o que comem por dia.
 * null = ainda não se disse quanto há (sem ponto de partida não se inventa).
 *
 * comprarAte = a última segunda-feira em que a encomenda ainda chega (à quarta) antes de acabar a comida.
 * Avisa quando só há para uma semana (regra da Ana, 29/12) e, para nunca ser tarde demais, também no
 * fim de semana e na própria segunda, se for essa a última segunda a tempo.
 */
export function congelador(c: ConfigBarf, compras: Pick<CompraBarf, 'data' | 'kg'>[], hoje: string) {
  if (c.acerto_kg === null || !c.acerto_data) return null
  const dia = c.acerto_data
  const g = gramasDia(c)
  const depois = compras.map((x) => ({ kg: Number(x.kg), chega: chegaEm(x.data) })).filter((x) => x.chega > dia).sort((a, b) => a.chega.localeCompare(b.chega))
  // De chegada em chegada, para o congelador nunca ficar abaixo de zero pelo caminho
  let kg = Number(c.acerto_kg)
  let ultimo = dia
  const comer = (ate: string) => { kg = Math.max(0, kg - (g * Math.max(0, diasEntre(ultimo, ate))) / 1000); ultimo = ate }
  for (const x of depois.filter((y) => y.chega <= hoje)) { comer(x.chega); kg += x.kg }
  comer(hoje)
  const porChegar = depois.filter((x) => x.chega > hoje)
  const aChegar = porChegar.length ? { kg: porChegar.reduce((s, x) => s + x.kg, 0), dia: porChegar[0].chega } : null
  if (g === 0) return { kg, aChegar, dias: null, ate: null, comprarAte: null, avisar: false }
  const dias = Math.floor(((kg + (aChegar?.kg ?? 0)) * 1000) / g + 1e-9)
  const ate = somarDias(hoje, dias)
  const comprarAte = segundaDe(somarDias(ate, -DIAS_ENTREGA))
  return { kg, aChegar, dias, ate, comprarAte, avisar: dias <= 7 || comprarAte <= somarDias(hoje, 2) }
}

/** "Encomendar segunda, 04/01", "hoje" ou "já" (se a última segunda a tempo já passou). */
export function textoEncomendar(comprarAte: string, hoje: string): string {
  if (comprarAte < hoje) return 'Encomendar já'
  if (comprarAte === hoje) return 'Encomendar hoje'
  return `Encomendar até ${dataCurta(comprarAte).toLowerCase()}`
}

/**
 * A Ana conta embalagens de 2 kg e de 500 g (30/12), mas só para escrever: a app guarda e mostra quilos,
 * porque ela mistura as duas e não quer apontar o que gasta.
 */
export const kgEmbalagens = (grandes: string, pequenas: string) => Number(grandes) * 2 + Number(pequenas) * 0.5
export const soAlgarismos = (t: string) => t.replace(/\D/g, '').slice(0, 3)

/** Preço médio por kg do último ano. Compras sem valor apontado ficam de fora; 0 € (oferta) conta. */
export function precoMedio(compras: CompraBarf[], hoje: string): number | null {
  const l = compras.filter((c) => c.valor !== null && c.data > somarDias(hoje, -365) && c.data <= hoje)
  const kg = l.reduce((s, c) => s + Number(c.kg), 0)
  return kg > 0 ? l.reduce((s, c) => s + Number(c.valor), 0) / kg : null
}

export function somaCompras(compras: CompraBarf[]) {
  return { kg: compras.reduce((s, c) => s + Number(c.kg), 0), valor: compras.reduce((s, c) => s + Number(c.valor ?? 0), 0) }
}

const num = (casas: number, min = casas) => new Intl.NumberFormat('pt-PT', { minimumFractionDigits: min, maximumFractionDigits: casas })
export const euros = (n: number) => `${num(2).format(n)} €`
export const quilos = (n: number) => `${num(1, 0).format(n)} kg`
/** "12,5" ou "12.5" -> 12.5 (null se não for número) */
export function lerNumero(t: string): number | null {
  const s = t.trim().replace(',', '.')
  return s !== '' && Number.isFinite(Number(s)) ? Number(s) : null
}

const ADIAR = 'zs-barf-adiar'
export const barfAdiado = (hoje: string) => { try { return (localStorage.getItem(ADIAR) ?? '') > hoje } catch { return false } }
export const adiarBarf = (hoje: string) => { try { localStorage.setItem(ADIAR, somarDias(hoje, 1)) } catch { /* sem memória no navegador */ } }
