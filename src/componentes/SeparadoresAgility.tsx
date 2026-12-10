import { Link } from 'react-router-dom'

/** Separadores grandes no topo da área Agility: Treinos · Grids · Competições. */
export function SeparadoresAgility({ atual, cao }: { atual: 'treinos' | 'grids' | 'competicoes'; cao?: string }) {
  const q = cao ? `?cao=${cao}` : ''
  const itens = [
    { id: 'treinos', nome: 'Treinos', para: `/agility${q}` },
    { id: 'grids', nome: 'Grids', para: '/agility/grids' },
  ] as const
  return (
    <nav className="separadores-agility" aria-label="Agility">
      {itens.map((i) => (
        <Link key={i.id} to={i.para} className={`sep-${i.id}${i.id === atual ? ' ativo' : ''}`} aria-current={i.id === atual ? 'page' : undefined}>{i.nome}</Link>
      ))}
    </nav>
  )
}
