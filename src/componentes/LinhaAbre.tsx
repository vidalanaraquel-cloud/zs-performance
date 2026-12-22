import type { ReactNode } from 'react'

/**
 * Linha do cartão do cão que só abre ao tocar ("⚠️ Precisa de treinar: 9", "✓ Em dia: 4"),
 * igual no Agility e no Fitness (pedido da Ana, 22/12: à vista ficam só essas frases).
 */
export function LinhaAbre({ titulo, tipo = '', children }: { titulo: string; tipo?: 'aviso' | 'em-dia' | 'foco' | ''; children: ReactNode }) {
  return (
    <details className={`linha-abre ${tipo ? `linha-abre-${tipo}` : ''}`}>
      <summary>{titulo}</summary>
      <div className="linha-abre-dentro">{children}</div>
    </details>
  )
}
