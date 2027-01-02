/** Ecrãs por onde se passou, pela posição no histórico (fica no separador: aguenta um recarregar). */
const CHAVE = 'zs-ecras'
const posicao = () => (window.history.state as { idx?: number } | null)?.idx ?? -1
function ler(): string[] {
  try { return JSON.parse(sessionStorage.getItem(CHAVE) ?? '[]') } catch { return [] }
}

export function anotarEcra(url: string) {
  const i = posicao()
  if (i < 0) return
  const ecras = ler().slice(0, i)
  ecras[i] = url
  try { sessionStorage.setItem(CHAVE, JSON.stringify(ecras)) } catch { /* sem espaço: volta-se ao ecrã de sempre */ }
}

const NOMES: Record<string, string> = {
  '/': 'A Team', '/agility': 'Agility', '/fitness': 'Fitness', '/provas': 'Provas', '/calendario': 'Calendário', '/evolucao': 'Evolução',
  '/agility/grids': 'Grids', '/agility/exercicios': 'Fichas dos exercícios', '/fitness/exercicios': 'Fichas dos exercícios',
  '/agility/grids/fichas': 'Fichas', '/agility/diario': 'Diário', '/fitness/diario': 'Diário', '/fitness/programa': 'Programa', '/barf': 'BARF', '/provas/kit': 'Kit de prova', '/provas/dia': 'Dia de prova', '/objetivos': 'Objetivos',
}

/** O Calendário no dia guardado, na vista (Semana ou Mês) de onde se veio. */
export function calendarioNoDia(dia: string) {
  const antes = ecraAnterior()
  return `/calendario?${antes?.caminho === '/calendario' && /[?&]v=mes/.test(antes.url) ? 'v=mes&' : ''}d=${dia}`
}

/** O ecrã de onde se veio (Ana, 2/1/2027: da A Team abria um treino e o "voltar" ia para o Calendário). Null se a app abriu aqui. */
export function ecraAnterior(): { passos: number; url: string; caminho: string; nome: string | null } | null {
  const i = posicao()
  const ecras = ler()
  const aqui = window.location.hash.slice(1).split('?')[0]
  for (let n = i - 1; n >= 0; n--) {
    const caminho = ecras[n]?.split('?')[0]
    if (!caminho) return null
    if (caminho !== aqui) return { passos: i - n, url: ecras[n], caminho, nome: NOMES[caminho] ?? null }
  }
  return null
}
