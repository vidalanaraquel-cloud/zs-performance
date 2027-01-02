import { supabase } from './supabase'

/*
 * A Team mais rápida (pedido da Ana, 21/12): os avisos faziam ~25 pedidos pequenos ao Supabase, uns atrás dos outros.
 * Agora vai-se buscar tudo o que os avisos precisam de uma só vez (11 pedidos, todos ao mesmo tempo) e cada aviso
 * filtra aqui, no telemóvel, com as MESMAS regras de antes (eq, in, gte, lte, order…). O que se vê não muda.
 * Nada fica guardado: o pacote só é reaproveitado enquanto está a chegar e nos 2 segundos seguintes
 * (o tempo de a página montar todos os avisos). Depois disso, volta-se sempre a buscar dados frescos.
 */

type Linha = Record<string, unknown>
type Tabela = 'competicoes' | 'competicao_mangas' | 'treinos_agility' | 'treinos_grids' | 'sessoes_fitness' | 'focos_treino' | 'saude_registos' | 'epocas' | 'barf_compras' | 'barf_config' | 'kit_itens'
type Resultado = { data: Linha[] | null; error: unknown }

// O Supabase devolve no máximo 1000 linhas por pedido; os pedidos antigos já tinham esse limite na prática.
const CARREGAR: Record<Exclude<Tabela, 'competicao_mangas'>, () => PromiseLike<Resultado>> = {
  competicoes: () => supabase.from('competicoes').select('*, competicao_mangas(*)').order('data').order('criado_em').limit(3000),
  treinos_agility: () => supabase.from('treinos_agility').select('id, cao_id, data, estado, categoria').order('data', { ascending: false }).limit(2000),
  treinos_grids: () => supabase.from('treinos_grids').select('id, cao_id, data, estado').order('data', { ascending: false }).limit(2000),
  sessoes_fitness: () => supabase.from('sessoes_fitness').select('id, cao_id, data, estado, categoria').order('data', { ascending: false }).limit(2000),
  focos_treino: () => supabase.from('focos_treino').select('cao_id, prova_chave'),
  saude_registos: () => supabase.from('saude_registos').select('*').order('data', { ascending: false }),
  epocas: () => supabase.from('epocas').select('*'),
  barf_compras: () => supabase.from('barf_compras').select('data, kg').order('data', { ascending: false }),
  barf_config: () => supabase.from('barf_config').select('*'),
  kit_itens: () => supabase.from('kit_itens').select('pronto_para'),
}

const EMBUTIDAS = ['competicao_mangas']

export class Pacote {
  private tabelas: Record<Tabela, Resultado>
  constructor(tabelas: Record<Tabela, Resultado>) { this.tabelas = tabelas }
  from(t: Tabela) { return new Consulta(this.tabelas[t]) }
}

let atual: Promise<Pacote> | null = null
let largado = 0

/** Os dados dos avisos da A Team, numa só ida à internet. */
export function pacote(): Promise<Pacote> {
  if (atual && (largado === 0 || Date.now() - largado < 2000)) return atual
  largado = 0
  const nomes = Object.keys(CARREGAR) as (keyof typeof CARREGAR)[]
  const p = Promise.all(nomes.map((n) => Promise.resolve(CARREGAR[n]()).then((r) => r, (error) => ({ data: null, error }) as Resultado)))
    .then((rs) => {
      const t = {} as Record<Tabela, Resultado>
      nomes.forEach((n, i) => { t[n] = { data: (rs[i].data as Linha[] | null) ?? null, error: rs[i].error ?? null } })
      // As mangas vêm dentro das provas: servem também como tabela própria
      const c = t.competicoes
      t.competicao_mangas = { data: c.data ? c.data.flatMap((x) => (x.competicao_mangas as Linha[] | undefined) ?? []) : null, error: c.error }
      return new Pacote(t)
    })
  atual = p
  const largar = () => { if (atual === p) largado = Date.now() }
  p.then(largar, largar)
  return p
}

/** Depois de guardar: a próxima leitura vai sempre buscar dados frescos, mesmo dentro dos 2 segundos. */
export function esquecerPacote() { atual = null }

// Ao sair da conta esquece tudo
supabase.auth.onAuthStateChange((evento) => { if (evento === 'SIGNED_OUT') atual = null })

/* ---------- Consulta local: as mesmas regras que o Supabase (PostgREST) ---------- */

const temValor = (v: unknown) => v !== null && v !== undefined
const igual = (a: unknown, b: unknown) => temValor(a) && temValor(b) && String(a) === String(b)
const comparar = (a: unknown, b: unknown) => String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0

/** Imita o construtor de pedidos do Supabase, mas sobre as linhas já carregadas (SQL: NULL nunca passa num filtro). */
export class Consulta implements PromiseLike<Resultado> {
  private filtros: ((l: Linha) => boolean)[] = []
  private ordens: { col: string; asc: boolean }[] = []
  private maximo: number | null = null
  private colunas = '*'
  private origem: Resultado
  constructor(origem: Resultado) { this.origem = origem }

  select(colunas = '*') { this.colunas = colunas; return this }
  eq(col: string, v: unknown) { this.filtros.push((l) => igual(l[col], v)); return this }
  neq(col: string, v: unknown) { this.filtros.push((l) => temValor(l[col]) && !igual(l[col], v)); return this }
  in(col: string, vs: readonly unknown[]) { this.filtros.push((l) => vs.some((v) => igual(l[col], v))); return this }
  gte(col: string, v: unknown) { this.filtros.push((l) => temValor(l[col]) && comparar(l[col], v) >= 0); return this }
  lte(col: string, v: unknown) { this.filtros.push((l) => temValor(l[col]) && comparar(l[col], v) <= 0); return this }
  lt(col: string, v: unknown) { this.filtros.push((l) => temValor(l[col]) && comparar(l[col], v) < 0); return this }
  order(col: string, o?: { ascending?: boolean }) { this.ordens.push({ col, asc: o?.ascending !== false }); return this }
  limit(n: number) { this.maximo = n; return this }

  executar(): Resultado {
    if (!this.origem.data) return { data: null, error: this.origem.error }
    let linhas = this.origem.data.filter((l) => this.filtros.every((f) => f(l)))
    if (this.ordens.length) {
      linhas = [...linhas].sort((a, b) => {
        for (const { col, asc } of this.ordens) {
          // Como no Postgres: NULL fica no fim quando é ascendente, no início quando é descendente
          const x = a[col], y = b[col]
          const r = !temValor(x) && !temValor(y) ? 0 : !temValor(x) ? 1 : !temValor(y) ? -1 : comparar(x, y)
          if (r) return asc ? r : -r
        }
        return 0
      })
    }
    if (this.maximo !== null) linhas = linhas.slice(0, this.maximo)
    return { data: linhas.map((l) => projetar(l, this.colunas)), error: null }
  }

  then<A = Resultado, B = never>(ok?: ((r: Resultado) => A | PromiseLike<A>) | null, falha?: ((e: unknown) => B | PromiseLike<B>) | null): PromiseLike<A | B> {
    return Promise.resolve().then(() => this.executar()).then(ok, falha)
  }
}

function projetar(l: Linha, colunas: string): Linha {
  const partes = colunas.split(/,(?![^(]*\))/).map((s) => s.trim()).filter(Boolean)
  let o: Linha = {}
  for (const p of partes) {
    const emb = p.match(/^(\w+)\(/)
    if (p === '*') { o = { ...o, ...l }; for (const e of EMBUTIDAS) if (!partes.some((q) => q.startsWith(e + '('))) delete o[e] }
    else if (emb) o[emb[1]] = l[emb[1]] ?? []
    else o[p] = l[p] ?? null
  }
  return o
}
