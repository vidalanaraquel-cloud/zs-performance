import { useState } from 'react'
import type { CatGrid, Desenho, ElementoLinha, ExercicioGrid, Medida3, Montagem, PassoGrid } from '../lib/grids'

const COR_CAMINHO = '#7c3aed'
const COR_ALVO = '#16a34a'
const COR_TRACO = '#1f2937'

/** Valor de uma medida para a categoria (ou as três, "S / M / L", se não houver categoria). */
export function valorMedida(m: Medida3 | undefined, cat: CatGrid | null): string {
  if (!m) return ''
  const cm = (v?: string) => (v && /\d$/.test(v) ? `${v} cm` : v ?? '')
  if (cat) return cm(m[cat])
  const vs = (['S', 'M', 'L'] as CatGrid[]).map((c) => m[c] ?? '–')
  return vs.every((v) => v === vs[0]) ? cm(vs[0]) : `${vs.join(' / ')}${/\d$/.test(vs[2]) ? ' cm' : ''}`
}

/** Grid em linha reta, desenhado de baixo (cão) para cima (alvo), com as distâncias e as alturas. */
function EsquemaLinha({ seq, cat }: { seq: ElementoLinha[]; cat: CatGrid | null }) {
  const passo = 44
  const larg = 300
  const cx = 150
  const n = seq.length
  const alt = (n - 1) * passo + 40
  const y = (i: number) => alt - 20 - i * passo
  return (
    <svg className="esquema-grid linha" viewBox={`0 0 ${larg} ${alt}`} role="img" aria-label="Esquema do grid">
      <defs>
        <marker id="seta-l" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill={COR_CAMINHO} /></marker>
      </defs>
      <line x1={cx} y1={y(0) + 8} x2={cx} y2={y(n - 1) + 10} stroke={COR_CAMINHO} strokeWidth="1.6" markerEnd="url(#seta-l)" />
      {seq.map((e, i) => {
        const yy = y(i)
        const ant = i > 0 ? y(i - 1) : null
        return (
          <g key={i}>
            {e.d && ant !== null && (
              <>
                <line x1={cx - 52} y1={ant - 3} x2={cx - 52} y2={yy + 3} stroke="#9ca3af" strokeDasharray="3 3" />
                <text x={cx - 60} y={(ant + yy) / 2 + 4} textAnchor="end" className="esq-dist">{valorMedida(e.d, cat)}</text>
              </>
            )}
            {e.t === 'salto' && (
              <>
                <line x1={cx - 40} y1={yy} x2={cx + 40} y2={yy} stroke={COR_TRACO} strokeWidth="2.4" />
                <line x1={cx - 40} y1={yy - 8} x2={cx - 40} y2={yy + 8} stroke={COR_TRACO} strokeWidth="3" />
                <line x1={cx + 40} y1={yy - 8} x2={cx + 40} y2={yy + 8} stroke={COR_TRACO} strokeWidth="3" />
                {e.h && <text x={cx + 50} y={yy + 4} className="esq-alt">↕ {valorMedida(e.h, cat)}</text>}
              </>
            )}
            {e.t === 'reg' && <rect x={cx - 38} y={yy - 5} width="76" height="10" fill="#fff" stroke={COR_TRACO} strokeWidth="1.4" />}
            {e.t === 'alvo' && (
              <g transform={`translate(${cx} ${yy - 2})`}>
                <rect x="-8" y="-8" width="16" height="16" fill="#fff" stroke={COR_ALVO} strokeWidth="1.6" />
                <path d="M-4 -4 L4 4 M4 -4 L-4 4" stroke={COR_ALVO} strokeWidth="1.6" />
              </g>
            )}
            {e.t === 'cao' && <circle cx={cx} cy={yy} r="7" fill={COR_CAMINHO} />}
          </g>
        )
      })}
    </svg>
  )
}

/** Desenho livre (viragens, serpentina, IN…). */
function EsquemaDesenho({ d }: { d: Desenho }) {
  return (
    <svg className="esquema-grid desenho" viewBox={`0 0 ${d.w} ${d.h}`} role="img" aria-label="Esquema do exercício">
      <defs>
        <marker id="seta-d" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill={COR_CAMINHO} /></marker>
      </defs>
      {(d.p ?? []).map((p, i) => <path key={i} d={p} fill="none" stroke={COR_CAMINHO} strokeWidth="0.9" markerEnd="url(#seta-d)" />)}
      {d.el.map((el, i) => {
        const [t, x, y, a] = el as [string, number, number, number | string | undefined]
        const rot = typeof a === 'number' ? a : 0
        const tr = `translate(${x} ${y}) rotate(${rot})`
        switch (t) {
          case 's': return (
            <g key={i} transform={tr}>
              <line x1="-11" y1="0" x2="11" y2="0" stroke={COR_TRACO} strokeWidth="1.3" />
              <line x1="-11" y1="-3" x2="-11" y2="3" stroke={COR_TRACO} strokeWidth="1.6" />
              <line x1="11" y1="-3" x2="11" y2="3" stroke={COR_TRACO} strokeWidth="1.6" />
            </g>
          )
          case 'r': return <rect key={i} transform={tr} x="-12" y="-2.2" width="24" height="4.4" fill="#fff" stroke={COR_TRACO} strokeWidth="0.7" />
          case 'w': return <rect key={i} transform={tr} x="-2" y="-5" width="4" height="10" fill={COR_TRACO} />
          case 'x': return (
            <g key={i} transform={tr}>
              <rect x="-3" y="-3" width="6" height="6" fill="#fff" stroke={COR_ALVO} strokeWidth="0.7" />
              <path d="M-1.6 -1.6 L1.6 1.6 M1.6 -1.6 L-1.6 1.6" stroke={COR_ALVO} strokeWidth="0.7" />
            </g>
          )
          case 'c': return <circle key={i} cx={x} cy={y} r="2.6" fill={COR_CAMINHO} />
          case 'm': { // medida entre dois pontos: x1, y1, x2, y2, texto, x e y do texto
            const [, x1, y1, x2, y2, texto, tx, ty] = el
            return (
              <g key={i}>
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#64748b" strokeWidth="0.8" strokeDasharray="1.6 1.4" />
                <text x={tx} y={ty} textAnchor="middle" className="esq-texto">{texto}</text>
              </g>
            )
          }
          case 't': return <text key={i} x={x} y={y} textAnchor="middle" className="esq-texto">{String(a ?? '')}</text>
          default: return null
        }
      })}
    </svg>
  )
}

/** O esquema do exercício: grid em linha, desenho, ou a fotografia que a pessoa juntou. */
type ConteudoGrid = { nome: string; sequencia?: ElementoLinha[] | null; desenho?: Desenho | null; imagem?: string | null; medidas?: ({ rotulo: string } & Medida3)[] | null; notas?: string | null; montagem?: Montagem }

export function EsquemaGrid({ e, cat }: { e: ConteudoGrid; cat: CatGrid | null }) {
  if (e.sequencia?.length) return <EsquemaLinha seq={e.sequencia} cat={cat} />
  if (e.desenho) return <EsquemaDesenho d={e.desenho} />
  if (e.imagem) return <a href={e.imagem} target="_blank" rel="noreferrer"><img className="esquema-grid foto" src={e.imagem} alt={`Esquema de ${e.nome}`} /></a>
  return null
}

/** Distâncias e alturas (para os esquemas que não são em linha). */
export function MedidasGrid({ e, cat }: { e: ConteudoGrid; cat: CatGrid | null }) {
  if (!e.medidas?.length) return null
  return (
    <dl className="medidas-grid">
      {e.medidas.map((m, i) => (<div key={i}><dt>{m.rotulo}</dt><dd>{valorMedida(m, cat)}</dd></div>))}
    </dl>
  )
}

const AMARELO = '#f2b705'
const ROSA = '#ec3b95'
/** Um salto visto de cima: pé [x1, y1, x2, y2], poste [x, y], ponta da asa [x, y] e fim da vara [x, y]. */
type SaltoDeCima = { cor: string; pe: number[]; poste: number[]; asa: number[]; vara: number[] }
/** Tirado das fotografias da montagem real (mesma orientação): amarelo = 1.º e 4.º saltos, rosa = os 2 do meio. */
const MONTAGENS: Record<'separadas' | 'cruzadas', SaltoDeCima[]> = {
  separadas: [
    { cor: AMARELO, pe: [-9, 50, 45, 50], poste: [18, 50], asa: [20, 93], vara: [15, 16] },
    { cor: AMARELO, pe: [-9, 142, 45, 140], poste: [20, 141], asa: [20, 104], vara: [19, 176] },
    { cor: ROSA, pe: [52, 45, 79, 91], poste: [66, 69], asa: [34, 92], vara: [108, 40] },
    { cor: ROSA, pe: [84, 102, 53, 145], poste: [69, 122], asa: [38, 102], vara: [108, 149] },
  ],
  cruzadas: [
    { cor: AMARELO, pe: [5, 50, 55, 50], poste: [31, 50], asa: [33, 89], vara: [30, 16] },
    { cor: AMARELO, pe: [8, 156, 57, 149], poste: [33, 152], asa: [29, 122], vara: [37, 176] },
    { cor: ROSA, pe: [42, 57, 71, 98], poste: [57, 79], asa: [14, 116], vara: [108, 38] },
    { cor: ROSA, pe: [65, 93, 43, 142], poste: [54, 120], asa: [14, 104], vara: [108, 146] },
  ],
}

function SaltosDeCima({ tipo }: { tipo: keyof typeof MONTAGENS }) {
  const linha = ([x1, y1]: number[], [x2, y2]: number[]) => ({ x1, y1, x2, y2 })
  return (
    <svg viewBox="-14 14 124 164" role="img" aria-label={tipo === 'cruzadas' ? 'Saltos do meio com as laterais cruzadas' : 'Saltos com os pés quase a tocar, em estrela'} strokeLinecap="round">
      {MONTAGENS[tipo].map((s, i) => <line key={i} {...linha(s.poste, s.vara)} stroke="#d5dbe3" strokeWidth="4" />)}
      {MONTAGENS[tipo].map((s, i) => (
        <g key={i} stroke={s.cor} strokeWidth="5" fill={s.cor}>
          <line {...linha(s.pe, s.pe.slice(2))} />
          <line {...linha(s.poste, s.asa)} />
          <circle cx={s.pe[0]} cy={s.pe[1]} r="2" />
          <circle cx={s.pe[2]} cy={s.pe[3]} r="2" />
        </g>
      ))}
    </svg>
  )
}

/** "Como montar": a disposição dos saltos para a categoria do cão (as duas, se não houver uma só). */
function ComoMontar({ cat }: { cat: CatGrid | null }) {
  const opcoes = [{ c: 'L', tipo: 'separadas', texto: 'Os pés quase se tocam, em estrela' }, { c: 'S', tipo: 'cruzadas', texto: 'As laterais do meio cruzam-se e entram entre os outros dois saltos' }] as const
  const uma = opcoes.filter((o) => o.c === cat)
  return (
    <div className="como-montar">
      {(uma.length ? uma : opcoes).map((o) => (
        <figure key={o.c}>
          <SaltosDeCima tipo={o.tipo} />
          <figcaption><strong>Como montar{uma.length ? '' : ` (${o.c})`}</strong>{o.texto}</figcaption>
        </figure>
      ))}
    </div>
  )
}

function Conteudo({ e, cat }: { e: ConteudoGrid; cat: CatGrid | null }) {
  return (
    <>
      <EsquemaGrid e={e} cat={cat} />
      {e.montagem === 'viragem' && <ComoMontar cat={cat} />}
      <MedidasGrid e={e} cat={cat} />
      {e.notas && <p className="notas-grid">{e.notas}</p>}
    </>
  )
}

/** Ficha compacta: esquema + medidas + notas; se o exercício tiver passos, escolhe-se o passo com um toque. */
export function FichaGrid({ e, cat }: { e: ExercicioGrid; cat: CatGrid | null }) {
  const passos: PassoGrid[] = e.passos ?? []
  const [i, setI] = useState(0)
  const passo = passos[Math.min(i, passos.length - 1)]
  return (
    <div className="ficha-grid">
      {passos.length > 1 && (
        <div className="chips passos-grid" role="tablist" aria-label="Passos">
          {passos.map((p, k) => (
            <button type="button" key={k} role="tab" aria-selected={k === i} className={`chip chip-sub ${k === i ? 'ativo' : ''}`} onClick={() => setI(k)}>{p.nome}</button>
          ))}
        </div>
      )}
      {passo ? <Conteudo e={passo} cat={cat} /> : <Conteudo e={e} cat={cat} />}
      {passo && e.notas && <p className="notas-grid">{e.notas}</p>}
    </div>
  )
}
