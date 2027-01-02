import { useState } from 'react'
import { useVoltarFecha } from '../lib/saida'
import { formatarData, hojeISO, somarDias } from '../lib/datas'
import { FISIO, MINUTOS_FISIO, NA_CLINICA, ZONAS, diaSemana, notaFisio, lerNotaFisio, sugestoesProxima, type RegistoSaude } from '../lib/saude'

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

/** Silhueta do cão (de lado, a olhar para a esquerda). As zonas são "fatias" recortadas por ela. */
const SILHUETA = 'M10 62 C10 54 20 50 32 48 C40 40 46 34 52 32 L56 16 C58 12 64 12 66 16 L72 34 C80 40 88 48 94 56 C110 62 126 62 144 60 C172 58 202 58 228 60 C242 61 250 64 256 70 C268 60 280 46 288 32 C292 26 298 30 296 38 C288 60 276 78 262 90 C268 102 268 114 262 122 L268 140 C270 148 270 156 274 166 L256 166 L250 146 L244 132 L238 134 L242 150 C244 158 246 162 248 166 L230 166 L224 150 L216 122 C198 116 176 114 156 118 C152 120 150 122 148 124 L150 150 C150 158 152 162 154 166 L136 166 L132 150 L128 128 L122 128 L122 150 C122 158 124 162 126 166 L108 166 L106 150 L102 124 C94 116 90 104 86 92 C78 84 66 78 54 76 C40 76 28 74 20 70 C14 68 10 66 10 62 Z'

/** Cada zona: o pedaço do desenho (antes de recortar pela silhueta). */
const FATIAS: Record<string, string> = {
  'Cabeça': '0,0 74,0 80,40 64,80 0,90',
  'Pescoço': '74,0 100,0 108,70 92,112 64,80 80,40',
  'Ombros': '100,0 150,0 150,126 98,126 92,112 108,70',
  'Costas': '150,0 205,0 205,126 150,126',
  'Ancas': '205,0 262,0 262,90 270,130 205,130',
  'Cauda': '262,0 300,0 300,100 262,90',
  'Patas da frente': '92,126 160,126 160,172 92,172',
  'Patas de trás': '205,130 270,130 300,172 205,172',
}

/** Desenho do cão (de lado): toca nas zonas onde fez a sessão. */
export function CaoZonas({ escolhidas, aoTocar, cor }: { escolhidas: string[]; aoTocar: (z: string) => void; cor: string }) {
  return (
    <svg viewBox="0 0 300 172" className="cao-zonas" role="group" aria-label="Zonas do corpo">
      <defs><clipPath id="cao-silhueta"><path d={SILHUETA} /></clipPath></defs>
      <g clipPath="url(#cao-silhueta)" stroke="#fff" strokeWidth="2.5" strokeLinejoin="round">
        {ZONAS.map((z) => {
          const sim = escolhidas.includes(z)
          return (
            <polygon key={z} points={FATIAS[z]} role="button" aria-pressed={sim} aria-label={z} tabIndex={0} className="cao-zona"
              fill={sim ? cor : '#e2e8f0'}
              onClick={() => aoTocar(z)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); aoTocar(z) } }} />
          )
        })}
      </g>
      <circle cx="42" cy="50" r="3" fill="#1e293b" pointerEvents="none" />
      <ellipse cx="13" cy="60" rx="4" ry="3.4" fill="#1e293b" pointerEvents="none" />
    </svg>
  )
}

/** Janela que abre ao tocar em Clínica / Laser / Massagem: quando, minutos e onde. */
export function FichaFisio({ nome, nomeCao, anterior, marcada, aoGuardar, aoFechar }: {
  nome: string
  nomeCao: string
  anterior: RegistoSaude | null
  /** sessão que já está marcada para depois de hoje (fica escolhida como "próxima") */
  marcada: string | null
  aoGuardar: (v: { data: string; nota: string | null; peso: number | null; seguro: boolean; proxima: string | null }) => Promise<void>
  aoFechar: () => void
}) {
  useVoltarFecha(aoFechar)
  const hoje = hojeISO()
  const f = FISIO.find((x) => x.nome === nome)!
  // Em casa repete a última escolha; na clínica é sempre surpresa, por isso começa vazia
  const antes = lerNotaFisio(nome === 'Na clínica' ? null : anterior?.nota ?? null)
  const opcoes = MINUTOS_FISIO[nome]
  const [data, setData] = useState(hoje)
  const [outroDia, setOutroDia] = useState(false)
  const [minutos, setMinutos] = useState<number | null>(antes.minutos ?? null)
  const [zonas, setZonas] = useState<string[]>(antes.zonas)
  const clinica = nome === 'Na clínica'
  const [oQue, setOQue] = useState<string[]>(antes.oQue)
  const [peso, setPeso] = useState('')
  const [seguro, setSeguro] = useState(false)
  const pesoNum = Number(peso.replace(',', '.'))
  const pesoOk = peso.trim() !== '' && pesoNum > 0 && pesoNum < 150
  // Próxima sessão: só a que já estava marcada; nunca marca nada sem a Ana escolher
  const [proxima, setProxima] = useState<string | null>(marcada)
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

        {clinica && <>
          <p className="confirmar-sub">O que fez?</p>
          <div className="chips">
            {NA_CLINICA.map((t) => (
              <button key={t} type="button" aria-pressed={oQue.includes(t)} className={`chip ${oQue.includes(t) ? 'ativo' : ''}`}
                onClick={() => setOQue((l) => (l.includes(t) ? l.filter((x) => x !== t) : [...l, t]))}>{t}</button>
            ))}
          </div>
        </>}

        <p className="confirmar-sub">Quantos minutos?</p>
        <div className="chips">
          {opcoes.map((m) => (
            <button key={m} type="button" aria-pressed={minutos === m} className={`chip chip-grande ${minutos === m ? 'ativo' : ''}`} onClick={() => setMinutos(minutos === m ? null : m)}>{m} min</button>
          ))}
        </div>

        <p className="confirmar-sub">Onde? Toque no {nomeCao}</p>
        <CaoZonas escolhidas={zonas} aoTocar={tocar} cor={cor} />
        <p className="fisio-zonas-texto">{zonas.length ? ZONAS.filter((z) => zonas.includes(z)).join(', ') : 'Corpo todo (ou toque nas zonas)'}</p>

        <EscolherProxima desde={data} valor={proxima} aoMudar={setProxima} />

        {clinica && (
          <label className="fisio-peso">⚖️ Peso <span>(opcional)</span>
            <input type="text" inputMode="decimal" value={peso} onChange={(e) => setPeso(e.target.value.replace(/[^0-9.,]/g, ''))} placeholder="kg" />
            <span>kg</span>
          </label>
        )}
        {clinica && <CaixaSeguro valor={seguro} aoMudar={setSeguro} />}

        <div className="confirmar-botoes">
          <button type="button" className="botao botao-agility confirmar-grande" disabled={aGuardar}
            onClick={async () => { setAGuardar(true); await aoGuardar({ data, nota: notaFisio(minutos, zonas, clinica ? oQue : []), peso: clinica && pesoOk ? Math.round(pesoNum * 10) / 10 : null, seguro: clinica && seguro, proxima }); setAGuardar(false) }}>✓ Guardar</button>
          <button type="button" className="botao botao-secundario confirmar-grande" onClick={aoFechar}>Cancelar</button>
        </div>
      </div>
    </div>
  )
}

/** Quadradinho discreto: a despesa foi enviada para o seguro (conta no PDF, em Saúde). */
export function CaixaSeguro({ valor, aoMudar }: { valor: boolean; aoMudar: (v: boolean) => void }) {
  return <label className="caixa caixa-seguro"><input type="checkbox" checked={valor} onChange={(e) => aoMudar(e.target.checked)} /> Enviado para o seguro</label>
}

/** "Próxima sessão?": não marcar, daqui a 1 ou 2 semanas, ou outro dia à escolha. */
function EscolherProxima({ desde, valor, aoMudar, semNao = false }: { desde: string; valor: string | null; aoMudar: (d: string | null) => void; semNao?: boolean }) {
  const hoje = hojeISO()
  const base = desde > hoje ? desde : hoje
  const sugestoes = sugestoesProxima(base)
  const [outro, setOutro] = useState(valor != null && !sugestoes.some((x) => x.data === valor))
  const amanha = somarDias(hoje, 1)
  return (
    <>
      <p className="confirmar-sub">{semNao ? 'Quando?' : '📅 Próxima sessão?'}</p>
      <div className="chips">
        {!semNao && <button type="button" aria-pressed={valor == null} className={`chip ${valor == null ? 'ativo' : ''}`} onClick={() => { setOutro(false); aoMudar(null) }}>Não marcar</button>}
        {semNao && <button type="button" aria-pressed={!outro && valor === amanha} className={`chip ${!outro && valor === amanha ? 'ativo' : ''}`} onClick={() => { setOutro(false); aoMudar(amanha) }}>Amanhã</button>}
        {sugestoes.map((x) => (
          <button key={x.data} type="button" aria-pressed={!outro && valor === x.data} className={`chip ${!outro && valor === x.data ? 'ativo' : ''}`} onClick={() => { setOutro(false); aoMudar(x.data) }}>{x.texto}</button>
        ))}
        <button type="button" aria-pressed={outro} className={`chip ${outro ? 'ativo' : ''}`} onClick={() => { setOutro(true); aoMudar(valor ?? somarDias(base, 7)) }}>Outro dia</button>
      </div>
      {outro && <input type="date" value={valor ?? ''} min={amanha} onChange={(e) => e.target.value && aoMudar(e.target.value)} />}
      {outro && valor && <p className="fisio-zonas-texto">{diaSemana(valor)} {formatarData(valor)}</p>}
    </>
  )
}

/** "📅 Marcar sessão": escolher Clínica / Laser / Massagem e o dia. Dá aviso na A Team 3 dias antes. */
export function MarcarFisio({ nomeCao, aoGuardar, aoFechar }: { nomeCao: string; aoGuardar: (nome: string, data: string) => Promise<void>; aoFechar: () => void }) {
  useVoltarFecha(aoFechar)
  const hoje = hojeISO()
  const [nome, setNome] = useState(FISIO[0].nome)
  const [data, setData] = useState<string | null>(somarDias(hoje, 7))
  const [aGuardar, setAGuardar] = useState(false)
  return (
    <div className="confirmar-fundo" onClick={aoFechar}>
      <div className="confirmar-caixa ficha-fisio" role="dialog" aria-modal="true" aria-labelledby="marcar-titulo" onClick={(e) => e.stopPropagation()}>
        <h2 id="marcar-titulo">📅 Marcar sessão · {nomeCao}</h2>
        <div className="chips">
          {FISIO.map((f) => (
            <button key={f.nome} type="button" aria-pressed={nome === f.nome} className={`chip chip-grande ${nome === f.nome ? 'ativo' : ''}`} onClick={() => setNome(f.nome)}>
              <IconeFisio nome={f.nome} tamanho={20} /> {f.curto}
            </button>
          ))}
        </div>
        <EscolherProxima desde={hoje} valor={data} aoMudar={setData} semNao />
        <p className="confirmar-sub">🔔 Aviso na A Team 3 dias antes.</p>
        <div className="confirmar-botoes">
          <button type="button" className="botao botao-agility confirmar-grande" disabled={aGuardar || !data}
            onClick={async () => { if (!data) return; setAGuardar(true); await aoGuardar(nome, data); setAGuardar(false) }}>✓ Marcar</button>
          <button type="button" className="botao botao-secundario confirmar-grande" onClick={aoFechar}>Cancelar</button>
        </div>
      </div>
    </div>
  )
}
