import { useState, type ReactNode } from 'react'
import { hojeISO, somarDias } from '../lib/datas'
import { FISIO, MINUTOS_FISIO, ZONAS, notaFisio, lerNotaFisio, type RegistoSaude } from '../lib/saude'

/** Ícone do laser: uma luz vermelha (a cor do laser). */
export function IconeLaser({ tamanho = 28 }: { tamanho?: number }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 32 32" aria-hidden>
      <g stroke="#ef4444" strokeWidth="2.4" strokeLinecap="round">
        <line x1="16" y1="2" x2="16" y2="6" /><line x1="16" y1="26" x2="16" y2="30" />
        <line x1="2" y1="16" x2="6" y2="16" /><line x1="26" y1="16" x2="30" y2="16" />
        <line x1="6" y1="6" x2="8.8" y2="8.8" /><line x1="23.2" y1="23.2" x2="26" y2="26" />
        <line x1="26" y1="6" x2="23.2" y2="8.8" /><line x1="8.8" y1="23.2" x2="6" y2="26" />
      </g>
      <circle cx="16" cy="16" r="7.5" fill="#dc2626" />
      <circle cx="13.5" cy="13.5" r="2.4" fill="#fca5a5" />
    </svg>
  )
}

export function IconeFisio({ nome, tamanho = 28 }: { nome: string; tamanho?: number }) {
  if (nome === 'Laser em casa') return <IconeLaser tamanho={tamanho} />
  return <span style={{ fontSize: tamanho * 0.9, lineHeight: 1 }} aria-hidden>{FISIO.find((f) => f.nome === nome)?.icone}</span>
}

/** Cada zona do desenho: o que se desenha e onde fica o nome. */
const DESENHO: Record<string, ReactNode> = {
  'Cabeça': <path d="M18 62 Q14 50 30 44 Q40 30 58 32 Q76 36 76 54 Q74 70 58 74 Q40 78 24 72 Q16 70 18 62 Z" />,
  'Pescoço': <path d="M70 40 Q84 40 100 50 L106 96 Q90 100 78 92 Q74 72 70 40 Z" />,
  'Ombros': <path d="M100 50 Q120 48 146 52 L146 118 Q124 122 104 112 L106 96 Z" />,
  'Costas': <path d="M146 52 Q176 48 204 52 L204 114 Q176 120 146 118 Z" />,
  'Ancas': <path d="M204 52 Q236 50 252 66 Q262 90 252 112 Q232 120 204 114 Z" />,
  'Patas da frente': <path d="M106 112 L122 116 L124 168 L132 168 L134 118 L146 118 L146 172 Q146 178 140 178 L126 178 Q118 178 116 172 L112 140 Z" />,
  'Patas de trás': <path d="M212 114 L230 117 L236 168 L242 168 L240 112 L252 112 L256 172 Q256 178 250 178 L234 178 Q226 178 226 172 L222 144 Q214 132 212 114 Z" />,
  'Cauda': <path d="M250 64 Q272 52 282 28 Q286 22 290 26 Q290 52 258 78 Z" />,
}

/** Desenho do cão (de lado): toca nas zonas onde fez a sessão. */
export function CaoZonas({ escolhidas, aoTocar, cor }: { escolhidas: string[]; aoTocar: (z: string) => void; cor: string }) {
  return (
    <svg viewBox="0 0 300 186" className="cao-zonas" role="group" aria-label="Zonas do corpo">
      {ZONAS.map((z) => {
        const sim = escolhidas.includes(z)
        return (
          <g key={z} role="button" aria-pressed={sim} aria-label={z} tabIndex={0} className="cao-zona"
            onClick={() => aoTocar(z)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); aoTocar(z) } }}
            fill={sim ? cor : '#e2e8f0'} stroke="#fff" strokeWidth="3" strokeLinejoin="round">
            {DESENHO[z]}
          </g>
        )
      })}
      {/* orelha, olho e nariz, só para enfeitar */}
      <path d="M50 36 Q60 20 72 30 Q76 46 66 56 Q58 48 50 36 Z" fill="#94a3b8" stroke="#fff" strokeWidth="2" pointerEvents="none" />
      <circle cx="42" cy="50" r="3.5" fill="#1e293b" pointerEvents="none" />
      <ellipse cx="18" cy="60" rx="5" ry="4" fill="#1e293b" pointerEvents="none" />
    </svg>
  )
}

/** Janela que abre ao tocar em Clínica / Laser / Massagem: quando, minutos e onde. */
export function FichaFisio({ nome, nomeCao, anterior, aoGuardar, aoFechar }: {
  nome: string
  nomeCao: string
  anterior: RegistoSaude | null
  aoGuardar: (v: { data: string; nota: string | null }) => Promise<void>
  aoFechar: () => void
}) {
  const hoje = hojeISO()
  const f = FISIO.find((x) => x.nome === nome)!
  const antes = lerNotaFisio(anterior?.nota ?? null)
  const opcoes = MINUTOS_FISIO[nome]
  const [data, setData] = useState(hoje)
  const [outroDia, setOutroDia] = useState(false)
  const [minutos, setMinutos] = useState<number | null>(antes.minutos ?? null)
  const [zonas, setZonas] = useState<string[]>(antes.zonas)
  const [aGuardar, setAGuardar] = useState(false)
  const cor = nome === 'Laser em casa' ? '#ef4444' : '#14b8a6'
  const tocar = (z: string) => setZonas((l) => (l.includes(z) ? l.filter((x) => x !== z) : [...l, z]))

  return (
    <div className="confirmar-fundo" onClick={aoFechar}>
      <div className="confirmar-caixa ficha-fisio" role="dialog" aria-modal="true" aria-labelledby="fisio-titulo" onClick={(e) => e.stopPropagation()}>
        <h2 id="fisio-titulo"><IconeFisio nome={nome} tamanho={26} /> {f.curto} · {nomeCao}</h2>

        <div className="chips">
          <button type="button" aria-pressed={!outroDia && data === hoje} className={`chip ${!outroDia && data === hoje ? 'ativo' : ''}`} onClick={() => { setOutroDia(false); setData(hoje) }}>Hoje</button>
          <button type="button" aria-pressed={!outroDia && data === somarDias(hoje, -1)} className={`chip ${!outroDia && data === somarDias(hoje, -1) ? 'ativo' : ''}`} onClick={() => { setOutroDia(false); setData(somarDias(hoje, -1)) }}>Ontem</button>
          <button type="button" aria-pressed={outroDia} className={`chip ${outroDia ? 'ativo' : ''}`} onClick={() => setOutroDia(true)}>Outro dia</button>
        </div>
        {outroDia && <input type="date" value={data} max={hoje} onChange={(e) => e.target.value && setData(e.target.value)} />}

        <p className="confirmar-sub">Quantos minutos?</p>
        <div className="chips">
          {opcoes.map((m) => (
            <button key={m} type="button" aria-pressed={minutos === m} className={`chip chip-grande ${minutos === m ? 'ativo' : ''}`} onClick={() => setMinutos(minutos === m ? null : m)}>{m} min</button>
          ))}
        </div>

        <p className="confirmar-sub">Onde? Toque no {nomeCao}</p>
        <CaoZonas escolhidas={zonas} aoTocar={tocar} cor={cor} />
        <p className="fisio-zonas-texto">{zonas.length ? ZONAS.filter((z) => zonas.includes(z)).join(', ') : 'Corpo todo (ou toque nas zonas)'}</p>

        <div className="confirmar-botoes">
          <button type="button" className="botao botao-agility confirmar-grande" disabled={aGuardar}
            onClick={async () => { setAGuardar(true); await aoGuardar({ data, nota: notaFisio(minutos, zonas) }); setAGuardar(false) }}>✓ Guardar</button>
          <button type="button" className="botao botao-secundario confirmar-grande" onClick={aoFechar}>Cancelar</button>
        </div>
      </div>
    </div>
  )
}
