import { useFotoUrl } from '../lib/fotos'
import { DETALHE_ELIMINACAO, MOTIVOS_ELIMINACAO, NOMES_QUALIFICACAO, NOMES_TIPO_MANGA, OBSTACULOS_FALTA, type Competicao, type Manga, type Qualificacao, type TipoManga } from '../lib/tipos'
import { Estrelas } from './Treinos'
import { EtiquetaPontos, penalizacao } from './Competicoes'
import { IcLixo } from './Icones'

export type MangaRascunho = Manga & { chave: string }
export type FotoNova = { chave: string; ficheiro: File; previa: string }

export const texto = (v: string | null | undefined) => (v ?? '').trim() || null
export const numero = (v: string) => (v === '' ? null : Number(v))

export function novaManga(tipo: TipoManga, ordem: number): MangaRascunho {
  return { chave: crypto.randomUUID(), ordem, tipo, nome: null, outra_de: null, juiz: null, faltas: null, faltas_obstaculos: [], recusas: null, eliminado: false, eliminacao_motivos: [], eliminacao_onde: [], eliminacao_outro: null, tempo: null, tsp: null, velocidade: null, penalizacao_tempo: null, lugar: null, participantes: null, qualificacao: null, estrelas: null, nota: null }
}
/** Uma manga sem nada preenchido além do tipo não é guardada. */
export const mangaVazia = (m: Manga) => !m.nome && !m.outra_de && !m.juiz && m.faltas == null && !m.faltas_obstaculos.length && m.recusas == null && !m.eliminado && m.tempo == null && m.velocidade == null && m.penalizacao_tempo == null && !m.lugar && !m.participantes && !m.qualificacao && !m.estrelas && !m.nota

/** Extrai "1", "2" ou "3" do grau escrito no perfil do cão (ex.: "Grau 2"). */
export function grauDoCao(g: string | null | undefined): string | null {
  const m = (g ?? '').match(/[123]/)
  return m ? m[0] : null
}

export function Miniatura({ caminho, aoRemover }: { caminho: string; aoRemover: () => void }) {
  const url = useFotoUrl(caminho)
  return (
    <div className="miniatura">
      {url ? <a href={url} target="_blank" rel="noreferrer"><img src={url} alt="Fotografia da prova" /></a> : <span className="carregando"><span /></span>}
      <button type="button" className="remover" aria-label="Remover fotografia" onClick={aoRemover}><IcLixo tamanho={16} /></button>
    </div>
  )
}

/** Balões de escolha única; tocar no escolhido outra vez limpa. */
export function Escolha({ opcoes, valor, aoMudar, rotulo }: { opcoes: { v: string; n: string }[]; valor: string | null | undefined; aoMudar: (v: string | null) => void; rotulo: string }) {
  return (
    <div className="chips" role="radiogroup" aria-label={rotulo}>
      {opcoes.map((o) => (
        <button type="button" key={o.v} role="radio" aria-checked={valor === o.v} className={`chip chip-sub ${valor === o.v ? 'ativo' : ''}`} onClick={() => aoMudar(valor === o.v ? null : o.v)}>{o.n}</button>
      ))}
    </div>
  )
}

export function CartaoManga({ m, i, mudar, remover, juizes = [], prova }: { m: MangaRascunho; i: number; mudar: (d: Partial<Manga>) => void; remover: () => void; juizes?: string[]; prova: Pick<Competicao, 'grau' | 'tipo_prova' | 'categoria'> }) {
  const grau = prova.grau
  const p = penalizacao(m)
  const obst = m.faltas_obstaculos ?? []
  // As faltas contam-se sozinhas a partir dos obstáculos (mas podem ser escritas à mão)
  const mudarObst = (lista: string[]) => mudar({ faltas_obstaculos: lista, faltas: lista.length || (m.faltas && m.faltas > obst.length ? m.faltas : null) })
  return (
    <div className="cartao-manga">
      <div className="cabecalho-secao sem-margem">
        <h3>Manga {i + 1}</h3>
        <button type="button" className="link perigo" onClick={remover}>Remover</button>
      </div>
      <div className="segmentos" role="radiogroup" aria-label="Tipo de manga">
        {(Object.keys(NOMES_TIPO_MANGA) as TipoManga[]).map((t) => (
          <button type="button" key={t} role="radio" aria-checked={m.tipo === t} className={m.tipo === t ? 'ativo' : ''} onClick={() => mudar({ tipo: t })}>{NOMES_TIPO_MANGA[t]}</button>
        ))}
      </div>
      {m.tipo === 'outra' && (
        <fieldset>
          <legend>Outra de…</legend>
          <Escolha rotulo="Outra de" valor={m.outra_de} aoMudar={(v) => mudar({ outra_de: v as Manga['outra_de'] })}
            opcoes={[{ v: 'agility', n: 'Agility' }, { v: 'jumping', n: 'Jumping' }]} />
        </fieldset>
      )}
      <div className="duas-colunas">
        {m.tipo === 'outra' && (
          <label>Nome da manga
            <input value={m.nome ?? ''} onChange={(e) => mudar({ nome: e.target.value })} placeholder="Ex.: Final, Equipas…" />
          </label>
        )}
        {juizes.length === 0 && (
          <label>Juiz
            <input value={m.juiz ?? ''} onChange={(e) => mudar({ juiz: e.target.value })} />
          </label>
        )}
      </div>
      {juizes.length > 0 && (
        <fieldset>
          <legend>Juiz</legend>
          {/* Os juízes da prova aparecem como balões; um juiz antigo que já não esteja na lista continua visível */}
          <Escolha rotulo="Juiz" valor={m.juiz} aoMudar={(v) => mudar({ juiz: v })}
            opcoes={[...juizes, ...(m.juiz && !juizes.includes(m.juiz) ? [m.juiz] : [])].map((j) => ({ v: j, n: j }))} />
        </fieldset>
      )}
      <label className="caixa">
        <input type="checkbox" checked={m.eliminado} onChange={(e) => mudar({ eliminado: e.target.checked })} /> Eliminado
      </label>
      {m.eliminado && <PorqueEliminado m={m} mudar={mudar} />}
      {!m.eliminado && <>
      <fieldset>
        <legend>Faltas: onde foram?</legend>
        <div className="chips">
          {OBSTACULOS_FALTA.map((o) => {
            const n = obst.filter((x) => x === o).length
            return (
              <button type="button" key={o} className={`chip chip-sub ${n ? 'ativo' : ''}`} onClick={() => mudarObst([...obst, o])} aria-label={`Acrescentar falta em ${o}`}>
                {o}{n > 1 ? ` ×${n}` : ''}
              </button>
            )
          })}
        </div>
        {obst.length > 0 && (
          <div className="faltas-escolhidas">
            {Array.from(new Set(obst)).map((o) => (
              <button type="button" key={o} className="chip-mini remover-falta" onClick={() => { const i = obst.lastIndexOf(o); mudarObst(obst.filter((_, j) => j !== i)) }} aria-label={`Tirar uma falta em ${o}`}>
                − {o}
              </button>
            ))}
          </div>
        )}
        <span className="detalhe">Toque no obstáculo uma vez por cada falta. Para corrigir, use o "−".</span>
      </fieldset>
      <div className="quatro-colunas">
        <label>Faltas
          <input type="number" inputMode="numeric" min={0} max={99} value={m.faltas ?? ''} onChange={(e) => mudar({ faltas: numero(e.target.value) })} />
        </label>
        <label>Recusas
          <input type="number" inputMode="numeric" min={0} max={99} value={m.recusas ?? ''} onChange={(e) => mudar({ recusas: numero(e.target.value) })} />
        </label>
        <label>Tempo (s)
          <input type="number" inputMode="decimal" min={0} max={999} step={0.01} value={m.tempo ?? ''} onChange={(e) => mudar({ tempo: numero(e.target.value) })} />
        </label>
        <label>Velocidade (m/s)
          <input type="number" inputMode="decimal" min={0} max={99} step={0.01} value={m.velocidade ?? ''} onChange={(e) => mudar({ velocidade: numero(e.target.value) })} placeholder="Ex.: 4,85" />
        </label>
        <label>Penalização de tempo
          <input type="number" inputMode="decimal" min={0} max={999} step={0.01} value={m.penalizacao_tempo ?? ''} onChange={(e) => mudar({ penalizacao_tempo: numero(e.target.value) })} placeholder="Só se houve" title="Penalização por excesso de tempo" />
        </label>
      </div>
      {p != null && <p className="detalhe">Penalização total: <strong>{String(Math.round(p * 100) / 100).replace('.', ',')}</strong>{p === 0 ? ' (percurso limpo!)' : ''}</p>}
      <div className="duas-colunas">
        <label>Lugar
          <input type="number" inputMode="numeric" min={1} max={999} value={m.lugar ?? ''} onChange={(e) => mudar({ lugar: numero(e.target.value) })} placeholder="Ex.: 3" />
        </label>
        <label>Número de participantes
          <input type="number" inputMode="numeric" min={1} max={999} value={m.participantes ?? ''} onChange={(e) => mudar({ participantes: numero(e.target.value) })} placeholder="Ex.: 25" />
        </label>
      </div>
      <fieldset>
        <legend>Qualificação</legend>
        <Escolha rotulo="Qualificação" valor={m.qualificacao} aoMudar={(v) => mudar({ qualificacao: v as Qualificacao | null })}
          opcoes={(Object.keys(NOMES_QUALIFICACAO) as Qualificacao[]).map((q) => ({ v: q, n: NOMES_QUALIFICACAO[q] }))} />
      </fieldset>
      {(m.qualificacao === 'excelente_zerado' || grau === '3') && (
        <p className="destaque-pontos"><EtiquetaPontos m={m} prova={prova} />{!grau && <span className="detalhe"> Para contar o ponto, ponha o grau no perfil do cão.</span>}</p>
      )}
      </>}
      <div className="campo">
        <span>Como se sentiu nesta manga</span>
        <Estrelas valor={m.estrelas} tamanho={24} aoMudar={(v) => mudar({ estrelas: v })} rotulo="Estrelas da manga" />
      </div>
      <label>Nota
        <input value={m.nota ?? ''} onChange={(e) => mudar({ nota: e.target.value })} placeholder="Ex.: recusa no túnel depois do balancé" />
      </label>
    </div>
  )
}


/** "Porquê?" numa manga eliminada: Discriminação (+ o que foi), Condução e Correção (+ o que houve). Pode ser mais de um. */
function PorqueEliminado({ m, mudar }: { m: Manga; mudar: (d: Partial<Manga>) => void }) {
  const motivos = m.eliminacao_motivos ?? []
  const detalhe = m.eliminacao_onde ?? []
  const alternar = (l: string[], v: string) => (l.includes(v) ? l.filter((x) => x !== v) : [...l, v])
  const comTexto = motivos.includes('Discriminação') || detalhe.some((d) => d.endsWith('› Outro'))
  function mudarMotivo(v: string) {
    const novos = alternar(motivos, v)
    const det = detalhe.filter((d) => novos.includes(d.split(' › ')[0]))
    const texto = novos.includes('Discriminação') || det.some((d) => d.endsWith('› Outro'))
    mudar({ eliminacao_motivos: novos, eliminacao_onde: det, ...(texto ? {} : { eliminacao_outro: null }) })
  }
  function mudarDetalhe(v: string) {
    const det = alternar(detalhe, v)
    const texto = motivos.includes('Discriminação') || det.some((d) => d.endsWith('› Outro'))
    mudar({ eliminacao_onde: det, ...(texto ? {} : { eliminacao_outro: null }) })
  }
  return (
    <fieldset className="porque-eliminado">
      <legend>Porquê?</legend>
      <div className="chips">
        {MOTIVOS_ELIMINACAO.map((o) => (
          <button type="button" key={o} aria-pressed={motivos.includes(o)} className={`chip chip-sub ${motivos.includes(o) ? 'ativo' : ''}`} onClick={() => mudarMotivo(o)}>{o}</button>
        ))}
      </div>
      {motivos.filter((mo) => DETALHE_ELIMINACAO[mo]).map((mo) => (
        <div key={mo} className="campo">
          <span className="detalhe">{mo === 'Correção' ? 'Correção: de quê?' : `${mo}: o que foi?`}</span>
          <div className="chips">
            {DETALHE_ELIMINACAO[mo].map((d) => {
              const v = `${mo} › ${d}`
              return <button type="button" key={v} aria-pressed={detalhe.includes(v)} className={`chip chip-sub ${detalhe.includes(v) ? 'ativo' : ''}`} onClick={() => mudarDetalhe(v)}>{d}</button>
            })}
          </div>
        </div>
      ))}
      {comTexto && (
        <input value={m.eliminacao_outro ?? ''} onChange={(e) => mudar({ eliminacao_outro: e.target.value })} placeholder={motivos.includes('Discriminação') ? 'O que foi? Ex.: túnel em vez da passarela' : 'O que foi?'} aria-label="O que foi" />
      )}
    </fieldset>
  )
}

/** Um ou mais juízes: uma linha por juiz, com "+ Acrescentar juiz". */
export function ListaJuizes({ valor, aoMudar }: { valor: string[]; aoMudar: (v: string[]) => void }) {
  const linhas = valor.length ? valor : ['']
  return (
    <div className="campo">
      {linhas.map((j, k) => (
        <div key={k} className="linha-data">
          <label>{linhas.length > 1 ? `Juiz ${k + 1}` : 'Juiz'}
            <input value={j} onChange={(e) => aoMudar(linhas.map((x, y) => (y === k ? e.target.value : x)))} placeholder="Nome do juiz" />
          </label>
          {k > 0 && <button type="button" className="link perigo" onClick={() => aoMudar(linhas.filter((_, y) => y !== k))}>Tirar</button>}
        </div>
      ))}
      <button type="button" className="link alinhar-esquerda" onClick={() => aoMudar([...linhas, ''])}>+ Acrescentar juiz</button>
    </div>
  )
}

/** Limpa a lista de juízes (sem linhas vazias nem repetidos). */
export const limparJuizes = (l: string[]) => Array.from(new Set(l.map((j) => j.trim()).filter(Boolean)))
