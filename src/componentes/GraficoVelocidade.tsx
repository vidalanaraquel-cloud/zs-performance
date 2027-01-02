import { useState } from 'react'
import type { Cao, Competicao } from '../lib/tipos'
import { baseManga, type TipoPontos } from '../lib/pontos'

/** Mostra as últimas N mangas com velocidade: mais do que isto não se lê no telemóvel. */
const MAXIMO = 10
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const ms = (n: number) => n.toFixed(2).replace('.', ',')

type Ponto = { prova: string; data: string; v: number }

/** As mangas de um cão com velocidade escrita, da mais antiga para a mais recente (todas as provas). */
function velocidades(provas: Competicao[], caoId: string, tipo: TipoPontos): Ponto[] {
  return provas
    .filter((p) => p.cao_id === caoId && p.estado === 'realizada')
    .sort((a, b) => a.data.localeCompare(b.data))
    .flatMap((p) => [...(p.competicao_mangas ?? [])].sort((a, b) => a.ordem - b.ordem)
      .filter((m) => !m.eliminado && m.velocidade != null && baseManga(m) === tipo)
      .map((m) => ({ prova: p.evento_id ?? p.id, data: p.data, v: Number(m.velocidade) })))
}

/** "⚡ Velocidade" › "Ver gráfico" (só abre ao tocar, pedido da Ana): gráfico dos m/s de cada manga, Agility e Jumping à parte. */
export function GraficoVelocidade({ cao, provas, minimos }: { cao: Cao; provas: Competicao[]; minimos: Record<TipoPontos, number> }) {
  const [tipo, setTipo] = useState<TipoPontos>('agility')
  const [aberto, setAberto] = useState(false)
  const todos = velocidades(provas, cao.id, tipo)
  if (!todos.length && !velocidades(provas, cao.id, tipo === 'agility' ? 'jumping' : 'agility').length) return null
  return (
    <>
      <button type="button" className="link ver-grafico" aria-expanded={aberto} onClick={() => setAberto(!aberto)}>{aberto ? 'Fechar gráfico' : 'Ver gráfico'}</button>
      {aberto && <div className="caixa-grafico">
      <div className="chips filtro-evolucao" role="radiogroup" aria-label="Tipo de manga">
        {(['agility', 'jumping'] as const).map((t) => (
          <button key={t} type="button" role="radio" aria-checked={tipo === t} className={`chip chip-sub ${tipo === t ? 'ativo' : ''}`} onClick={() => setTipo(t)}>{t === 'agility' ? 'Agility' : 'Jumping'}</button>
        ))}
      </div>
      {todos.length < 2
        ? <p className="detalhe">Aparece com pelo menos 2 mangas com velocidade.</p>
        : <Grafico pontos={todos.slice(-MAXIMO)} minimo={minimos[tipo]} cor={cao.cor_calendario} />}
      </div>}
    </>
  )
}

function Grafico({ pontos, minimo, cor }: { pontos: Ponto[]; minimo: number; cor: string }) {
  const L = 320, A = 190, esq = 20, dir = 20, topo = 26, base = 148
  const valores = pontos.map((p) => p.v)
  const min = Math.min(minimo, ...valores) - 0.2, max = Math.max(minimo, ...valores)
  const x = (i: number) => esq + ((L - esq - dir) * i) / (pontos.length - 1)
  const y = (v: number) => base - ((v - min) / (max - min)) * (base - topo)
  // Um rótulo por prova (fim de semana), por baixo das mangas dela
  const grupos: { de: number; ate: number; texto: string }[] = []
  pontos.forEach((p, i) => {
    const g = grupos[grupos.length - 1]
    if (g && pontos[g.de].prova === p.prova) g.ate = i
    else grupos.push({ de: i, ate: i, texto: '' })
  })
  for (const g of grupos) g.texto = `${Number(pontos[g.de].data.slice(8))} ${MESES[Number(pontos[g.de].data.slice(5, 7)) - 1]}`
  const melhor = Math.max(...valores)
  const media = valores.reduce((s, v) => s + v, 0) / valores.length
  return (
    <>
      <svg className="grafico-vel" viewBox={`0 0 ${L} ${A}`} role="img" aria-label={`Velocidade em m/s: ${pontos.map((p) => `${p.data} ${ms(p.v)}`).join('; ')}`}>
        <line className="vel-minimo" x1={0} x2={L} y1={y(minimo)} y2={y(minimo)} />
        <text className="vel-eixo" x={0} y={y(minimo) + 14}>Mínimo para o ponto: {String(minimo).replace('.', ',')}</text>
        <polyline points={pontos.map((p, i) => `${x(i)},${y(p.v)}`).join(' ')} fill="none" stroke={cor} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {pontos.map((p, i) => (
          <g key={i}>
            <circle cx={x(i)} cy={y(p.v)} r={5} fill={cor} stroke="#f1f5f9" strokeWidth={2} />
            <text className={`vel-valor ${p.v === melhor ? 'melhor' : ''}`} x={x(i)} y={y(p.v) - 11}>{ms(p.v)}</text>
          </g>
        ))}
        {grupos.map((g) => (
          <g key={g.de}>
            {g.ate > g.de && <line className="vel-grupo" x1={x(g.de) - 6} x2={x(g.ate) + 6} y1={168} y2={168} />}
            <text className="vel-eixo meio" x={(x(g.de) + x(g.ate)) / 2} y={184}>{g.texto}</text>
          </g>
        ))}
      </svg>
      <p className="detalhe">Média <strong>{ms(media)} m/s</strong> · Melhor <strong>{ms(melhor)} m/s</strong></p>
    </>
  )
}
