import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { apagarFoto, enviarFoto, useFotoUrl } from '../lib/fotos'
import { useCaes } from '../lib/dados'
import { hojeISO, somarDias } from '../lib/datas'
import {
  CATEGORIAS, GRAUS, NOMES_ESTADO_COMPETICAO, OBSTACULOS_FALTA, naoAconteceu, porAcontecer, NOMES_QUALIFICACAO, NOMES_TIPO_MANGA, TIPOS_PROVA,
  type Anexo, type Competicao, type EstadoCompeticao, type Manga, type Qualificacao, type TipoManga,
} from '../lib/tipos'
import { Carregando, Erro, traduzirErro } from '../componentes/Comuns'
import { Estrelas } from '../componentes/Treinos'
import { penalizacao } from '../componentes/Competicoes'
import { IcCamara, IcLixo, IcMais, IcVoltar } from '../componentes/Icones'

type Rascunho = Partial<Competicao> & { cao_id: string; data: string; estado: EstadoCompeticao }
type MangaRascunho = Manga & { chave: string }
type FotoNova = { chave: string; ficheiro: File; previa: string }

const texto = (v: string | null | undefined) => (v ?? '').trim() || null
const numero = (v: string) => (v === '' ? null : Number(v))

function novaManga(tipo: TipoManga, ordem: number): MangaRascunho {
  return { chave: crypto.randomUUID(), ordem, tipo, nome: null, outra_de: null, juiz: null, faltas: null, faltas_obstaculos: [], recusas: null, eliminado: false, tempo: null, tsp: null, lugar: null, participantes: null, qualificacao: null, estrelas: null, nota: null }
}
/** Uma manga sem nada preenchido além do tipo não é guardada. */
const mangaVazia = (m: Manga) => !m.nome && !m.outra_de && !m.juiz && m.faltas == null && !m.faltas_obstaculos.length && m.recusas == null && !m.eliminado && m.tempo == null && m.tsp == null && !m.lugar && !m.participantes && !m.qualificacao && !m.estrelas && !m.nota

/** Extrai "1", "2" ou "3" do grau escrito no perfil do cão (ex.: "Grau 2"). */
function grauDoCao(g: string | null | undefined): string | null {
  const m = (g ?? '').match(/[123]/)
  return m ? m[0] : null
}

function Miniatura({ caminho, aoRemover }: { caminho: string; aoRemover: () => void }) {
  const url = useFotoUrl(caminho)
  return (
    <div className="miniatura">
      {url ? <a href={url} target="_blank" rel="noreferrer"><img src={url} alt="Fotografia da prova" /></a> : <span className="carregando"><span /></span>}
      <button type="button" className="remover" aria-label="Remover fotografia" onClick={aoRemover}><IcLixo tamanho={16} /></button>
    </div>
  )
}

/** Balões de escolha única; tocar no escolhido outra vez limpa. */
function Escolha({ opcoes, valor, aoMudar, rotulo }: { opcoes: { v: string; n: string }[]; valor: string | null | undefined; aoMudar: (v: string | null) => void; rotulo: string }) {
  return (
    <div className="chips" role="radiogroup" aria-label={rotulo}>
      {opcoes.map((o) => (
        <button type="button" key={o.v} role="radio" aria-checked={valor === o.v} className={`chip chip-sub ${valor === o.v ? 'ativo' : ''}`} onClick={() => aoMudar(valor === o.v ? null : o.v)}>{o.n}</button>
      ))}
    </div>
  )
}

function CartaoManga({ m, i, mudar, remover }: { m: MangaRascunho; i: number; mudar: (d: Partial<Manga>) => void; remover: () => void }) {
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
        <label>Juiz
          <input value={m.juiz ?? ''} onChange={(e) => mudar({ juiz: e.target.value })} />
        </label>
      </div>
      <label className="caixa">
        <input type="checkbox" checked={m.eliminado} onChange={(e) => mudar({ eliminado: e.target.checked })} /> Eliminado
      </label>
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
        <label>TSP (s)
          <input type="number" inputMode="decimal" min={0} max={999} step={0.01} value={m.tsp ?? ''} onChange={(e) => mudar({ tsp: numero(e.target.value) })} title="Tempo standard da pista" />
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

export default function CompeticaoForm() {
  const { cid } = useParams()
  const [params] = useSearchParams()
  const navegar = useNavigate()
  const { utilizador } = useAuth()
  const caes = useCaes()
  const inputFoto = useRef<HTMLInputElement>(null)
  const hoje = hojeISO()

  const [c, setC] = useState<Rascunho | null>(cid ? null : (() => {
    const data = params.get('data') ?? hoje
    return { cao_id: params.get('cao') ?? '', data, estado: data < hoje ? 'realizada' : 'planeada' }
  })())
  // Numa prova nova, pode ter vários dias (ex.: sexta, sábado e domingo)
  const [datasExtra, setDatasExtra] = useState<string[]>([])
  const [mangas, setMangas] = useState<MangaRascunho[]>(cid ? [] : [novaManga('agility', 0), novaManga('jumping', 1)])
  const [anexos, setAnexos] = useState<Anexo[]>([])
  const [removidos, setRemovidos] = useState<Anexo[]>([])
  const [fotosNovas, setFotosNovas] = useState<FotoNova[]>([])
  const [erro, setErro] = useState<string | null>(null)
  const [aGuardar, setAGuardar] = useState(false)

  useEffect(() => {
    if (!cid) return
    supabase.from('competicoes').select('*, competicao_mangas(*)').eq('id', cid).single().then(({ data, error }) => {
      if (error) { setErro(traduzirErro(error)); return }
      const { competicao_mangas, ...resto } = data as Competicao
      setC(resto)
      const lista = [...(competicao_mangas ?? [])].sort((a, b) => a.ordem - b.ordem).map((m) => ({ ...m, chave: m.id ?? crypto.randomUUID() }))
      setMangas(lista.length ? lista : [novaManga('agility', 0), novaManga('jumping', 1)])
    })
    supabase.from('anexos').select('*').eq('competicao_id', cid).order('criado_em').then(({ data }) => setAnexos(data ?? []))
  }, [cid])

  // Se só há um cão ativo, escolhe-o logo. O grau e a categoria vêm do perfil/última prova do cão.
  useEffect(() => {
    if (c && !c.cao_id && caes) {
      const ativos = caes.filter((x) => x.ativo)
      if (ativos.length === 1) setC({ ...c, cao_id: ativos[0].id })
    }
  }, [caes, c])
  // Numa prova nova, o grau e a categoria vêm do perfil do cão (e mudam se trocar de cão)
  const caoEscolhido = c?.cao_id
  const novo = !cid
  const perfilAplicado = useRef<string | null>(null)
  const [mudarGrau, setMudarGrau] = useState(false)
  useEffect(() => {
    if (!novo || !caoEscolhido || !caes || perfilAplicado.current === caoEscolhido) return
    perfilAplicado.current = caoEscolhido
    const perfil = caes.find((x) => x.id === caoEscolhido)
    setC((atual) => atual && { ...atual, grau: grauDoCao(perfil?.grau_competicao), categoria: perfil?.categoria_competicao ?? null })
  }, [novo, caoEscolhido, caes])

  const previas = useRef<string[]>([])
  useEffect(() => () => previas.current.forEach((u) => URL.revokeObjectURL(u)), [])

  if (erro && !c) return <div className="pagina estreita"><Erro mensagem={erro} /></div>
  if (!c || !caes) return <div className="pagina"><Carregando /></div>

  const mudar = <K extends keyof Rascunho>(campo: K, valor: Rascunho[K]) => setC({ ...c, [campo]: valor })
  const cao = caes.find((x) => x.id === c.cao_id)
  // Datas futuras: inscrita ou cancelada. Hoje ou antes: realizada ou cancelada
  // (a "inscrita" só aparece hoje se a prova já estava marcada).
  const estados = (Object.keys(NOMES_ESTADO_COMPETICAO) as EstadoCompeticao[]).filter((s) =>
    naoAconteceu(s) || (porAcontecer(s) ? c.data > hoje || (c.data === hoje && (porAcontecer(c.estado) || !c.id)) || c.estado === s : c.data <= hoje))
  function mudarData(data: string) {
    if (!c) return
    let estado = c.estado
    if (data > hoje && estado === 'realizada') estado = 'planeada'
    if (data < hoje && porAcontecer(estado)) estado = 'realizada'
    setC({ ...c, data, estado })
  }
  // Prova nova para hoje ou para o futuro: fica Planeada e pode ter vários dias
  const futura = !c.id && c.data >= hoje
  const voltarPara = c.cao_id ? `/agility/competicoes?cao=${c.cao_id}` : '/agility/competicoes'
  const mudarManga = (chave: string, d: Partial<Manga>) => setMangas(mangas.map((m) => (m.chave === chave ? { ...m, ...d } : m)))

  function juntarFotos(lista: FileList | null) {
    if (!lista) return
    const novas = Array.from(lista).map((f) => ({ chave: crypto.randomUUID(), ficheiro: f, previa: URL.createObjectURL(f) }))
    previas.current.push(...novas.map((f) => f.previa))
    setFotosNovas([...fotosNovas, ...novas])
  }

  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (!utilizador || !c) return
    if (!c.cao_id) return setErro('Escolha o cão.')
    setAGuardar(true); setErro(null)
    try {
      const realizada = c.estado === 'realizada'
      const dados = {
        cao_id: c.cao_id,
        data: c.data,
        estado: futura ? 'planeada' as const : c.estado,
        nome: texto(c.nome),
        local: texto(c.local),
        organizador: texto(c.organizador),
        tipo_prova: texto(c.tipo_prova),
        grau: texto(c.grau),
        categoria: texto(c.categoria),
        estrelas: realizada ? c.estrelas ?? null : null,
        correu_bem: realizada ? texto(c.correu_bem) : null,
        correu_menos_bem: realizada ? texto(c.correu_menos_bem) : null,
        notas: texto(c.notas),
      }
      let id = c.id
      if (id) {
        const { error } = await supabase.from('competicoes').update(dados).eq('id', id)
        if (error) throw error
        // Os outros dias do mesmo evento ficam com o mesmo nome, organização, local e tipo
        if (c.evento_id) {
          const { error: e0 } = await supabase.from('competicoes')
            .update({ nome: dados.nome, local: dados.local, organizador: dados.organizador, tipo_prova: dados.tipo_prova })
            .eq('evento_id', c.evento_id).neq('id', id)
          if (e0) throw e0
        }
      } else {
        const evento_id = crypto.randomUUID()
        const { data, error } = await supabase.from('competicoes').insert({ ...dados, evento_id }).select('id').single()
        if (error) throw error
        id = data.id as string
        const outros = futura ? Array.from(new Set(datasExtra.filter((d) => d && d !== c.data))) : []
        if (outros.length) {
          const { error: e0 } = await supabase.from('competicoes').insert(outros.map((d) => ({ ...dados, data: d, estado: d < hoje ? 'realizada' : 'planeada', evento_id })))
          if (e0) throw e0
        }
      }

      // Mangas: só se guardam numa prova realizada (as vazias ficam de fora)
      const aGravar = realizada ? mangas.filter((m) => !mangaVazia(m)) : []
      const manter = aGravar.filter((m) => m.id).map((m) => m.id!)
      let apagar = supabase.from('competicao_mangas').delete().eq('competicao_id', id)
      if (manter.length) apagar = apagar.not('id', 'in', `(${manter.join(',')})`)
      const { error: e1 } = await apagar
      if (e1) throw e1
      for (const [ordem, m] of aGravar.entries()) {
        const el = m.eliminado
        const linha = {
          competicao_id: id, ordem, tipo: m.tipo, nome: m.tipo === 'outra' ? texto(m.nome) : null, outra_de: m.tipo === 'outra' ? m.outra_de : null, juiz: texto(m.juiz),
          // Eliminado: só ficam as estrelas e a nota
          faltas: el ? null : m.faltas, faltas_obstaculos: el ? [] : m.faltas_obstaculos ?? [], recusas: el ? null : m.recusas, eliminado: m.eliminado, tempo: el ? null : m.tempo, tsp: el ? null : m.tsp,
          lugar: el ? null : m.lugar, participantes: el ? null : m.participantes, qualificacao: el ? null : m.qualificacao, estrelas: m.estrelas, nota: texto(m.nota),
        }
        const { error } = m.id
          ? await supabase.from('competicao_mangas').update(linha).eq('id', m.id)
          : await supabase.from('competicao_mangas').insert(linha)
        if (error) throw error
      }

      for (const a of removidos) {
        const { error } = await supabase.from('anexos').delete().eq('id', a.id)
        if (error) throw error
        await apagarFoto(a.caminho)
      }
      const novos: { tipo: 'foto'; caminho: string; competicao_id: string }[] = []
      for (const f of fotosNovas) novos.push({ tipo: 'foto', caminho: await enviarFoto(utilizador.id, 'competicoes', f.ficheiro), competicao_id: id })
      if (novos.length) {
        const { error } = await supabase.from('anexos').insert(novos)
        if (error) throw error
      }
      navegar(`/agility/competicoes?cao=${c.cao_id}`)
    } catch (err) {
      setErro(traduzirErro(err))
      setAGuardar(false)
    }
  }

  async function apagarProva() {
    if (!c?.id || !window.confirm('Apagar esta prova? Esta ação não pode ser desfeita.')) return
    const fotos = anexos.map((a) => a.caminho)
    const { error } = await supabase.from('competicoes').delete().eq('id', c.id)
    if (error) return setErro(traduzirErro(error))
    for (const f of fotos) await apagarFoto(f)
    navegar(voltarPara)
  }

  const titulo = !c.id ? (futura ? 'Nova prova' : 'Registar prova') : c.estado === 'planeada' ? 'Prova planeada' : c.estado === 'inscrita' ? 'Prova inscrita' : c.estado === 'realizada' ? 'Prova realizada' : c.estado === 'nao_foi' ? 'Não fui a esta prova' : 'Prova cancelada'

  return (
    <div className="pagina estreita">
      <Link to={voltarPara} className="voltar"><IcVoltar tamanho={18} /> Competições{cao ? ` de ${cao.nome}` : ''}</Link>
      <h1 className="titulo-pagina cor-texto-agility">{titulo}</h1>

      <form className="formulario" onSubmit={guardar}>
        <section className="cartao formulario">
          <div className="duas-colunas">
            <label>Cão *
              <select required value={c.cao_id} onChange={(e) => mudar('cao_id', e.target.value)}>
                <option value="" disabled>Escolher…</option>
                {caes.filter((x) => x.ativo || x.id === c.cao_id).map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
              </select>
            </label>
            <label>{futura ? (datasExtra.length ? '1.º dia *' : 'Data *') : 'Data *'}
              <input type="date" required value={c.data} onChange={(e) => mudarData(e.target.value)} />
            </label>
          </div>
          {futura ? (
            <div className="campo">
              {datasExtra.map((d, k) => (
                <div key={k} className="linha-data">
                  <input type="date" value={d} min={hoje} onChange={(e) => setDatasExtra(datasExtra.map((x, y) => (y === k ? e.target.value : x)))} aria-label={`Dia ${k + 2}`} />
                  <button type="button" className="link perigo" onClick={() => setDatasExtra(datasExtra.filter((_, y) => y !== k))}>Tirar</button>
                </div>
              ))}
              <button type="button" className="link" onClick={() => setDatasExtra([...datasExtra, somarDias(datasExtra[datasExtra.length - 1] || c.data, 1)])}>+ Acrescentar outro dia</button>
              <p className="detalhe">Fica como <strong>Planeada</strong>. Quando se inscrever, toque no visto ao lado da prova, na lista.</p>
            </div>
          ) : (
          <fieldset>
            <legend>Estado</legend>
            <div className="segmentos" role="radiogroup">
              {estados.map((s) => (
                <button type="button" key={s} role="radio" aria-checked={c.estado === s} className={`seg-${s} ${c.estado === s ? 'ativo' : ''}`} onClick={() => mudar('estado', s)}>
                  {NOMES_ESTADO_COMPETICAO[s]}
                </button>
              ))}
            </div>
            {c.estado === 'planeada' && c.data > hoje && (
              <p className="detalhe">Já se inscreveu? Toque em <strong>Inscrita ✓</strong>.</p>
            )}
            {porAcontecer(c.estado) && c.id && c.data <= hoje && (
              <p className="detalhe">Já competiu? Toque em <strong>Realizada</strong> para registar os resultados.</p>
            )}
          </fieldset>
          )}
        </section>

        {!naoAconteceu(c.estado) && (
        <section className="cartao formulario">
          <h2>A prova</h2>
          <label>Nome da prova
            <input value={c.nome ?? ''} onChange={(e) => mudar('nome', e.target.value)} placeholder="Ex.: Prova Oficial de Primavera" />
          </label>
          <div className="duas-colunas">
            <label>Local
              <input value={c.local ?? ''} onChange={(e) => mudar('local', e.target.value)} placeholder="Ex.: Leiria" />
            </label>
            <label>Clube organizador
              <input value={c.organizador ?? ''} onChange={(e) => mudar('organizador', e.target.value)} />
            </label>
          </div>
          <fieldset>
            <legend>Tipo de prova</legend>
            <Escolha rotulo="Tipo de prova" valor={c.tipo_prova} aoMudar={(v) => mudar('tipo_prova', v)} opcoes={TIPOS_PROVA.map((t) => ({ v: t, n: t }))} />
          </fieldset>
          {(c.grau || c.categoria) && !mudarGrau ? (
            <div className="grau-resumo">
              <span><strong>{[c.grau ? `Grau ${c.grau}` : null, c.categoria].filter(Boolean).join(' · ')}</strong>
                {novo && cao && <span className="detalhe"> (do perfil de {cao.nome})</span>}</span>
              <button type="button" className="link" onClick={() => setMudarGrau(true)}>Alterar</button>
            </div>
          ) : (
            <div className="duas-colunas">
              <fieldset>
                <legend>Grau</legend>
                <Escolha rotulo="Grau" valor={c.grau} aoMudar={(v) => mudar('grau', v)} opcoes={GRAUS.map((g) => ({ v: g, n: `Grau ${g}` }))} />
              </fieldset>
              <fieldset>
                <legend>Categoria</legend>
                <Escolha rotulo="Categoria" valor={c.categoria} aoMudar={(v) => mudar('categoria', v)} opcoes={CATEGORIAS.map((g) => ({ v: g, n: g }))} />
              </fieldset>
              {cao && !cao.grau_competicao && !cao.categoria_competicao && <p className="detalhe">Dica: ponha o grau e a categoria no perfil de {cao.nome} para virem já preenchidos.</p>}
            </div>
          )}
          {!naoAconteceu(c.estado) && (
            <label>Notas
              <textarea rows={2} value={c.notas ?? ''} onChange={(e) => mudar('notas', e.target.value)} placeholder={porAcontecer(c.estado) ? 'Ex.: horário, inscrição paga, o que levar…' : ''} />
            </label>
          )}
        </section>
        )}

        {naoAconteceu(c.estado) && (
          <section className="cartao formulario">
            <label>Motivo
              <input value={c.notas ?? ''} onChange={(e) => mudar('notas', e.target.value)} placeholder={c.estado === 'nao_foi' ? 'Ex.: preferi descansar o cão, pista longe…' : 'Ex.: prova cancelada pela organização…'} />
            </label>
          </section>
        )}

        {c.estado === 'realizada' && (
          <section className="cartao formulario borda-realizado">
            <h2>Resultados por manga</h2>
            {mangas.map((m, i) => (
              <CartaoManga key={m.chave} m={m} i={i} mudar={(d) => mudarManga(m.chave, d)} remover={() => setMangas(mangas.filter((x) => x.chave !== m.chave))} />
            ))}
            <div className="acoes">
              <button type="button" className="botao botao-secundario pequeno" onClick={() => setMangas([...mangas, novaManga(mangas.length % 2 ? 'jumping' : 'agility', mangas.length)])}>
                <IcMais tamanho={16} /> Acrescentar manga
              </button>
            </div>
            <p className="detalhe">Uma manga sem nada preenchido não é guardada.</p>
          </section>
        )}

        {c.estado === 'realizada' && (
          <section className="cartao formulario">
            <h2>Balanço da prova</h2>
            <div className="campo">
              <span>Avaliação global</span>
              <Estrelas valor={c.estrelas ?? null} aoMudar={(v) => mudar('estrelas', v)} rotulo="Avaliação global" />
            </div>
            <label>O que correu bem
              <textarea rows={2} value={c.correu_bem ?? ''} onChange={(e) => mudar('correu_bem', e.target.value)} />
            </label>
            <label>O que correu menos bem
              <textarea rows={2} value={c.correu_menos_bem ?? ''} onChange={(e) => mudar('correu_menos_bem', e.target.value)} />
            </label>
          </section>
        )}

        {!naoAconteceu(c.estado) && (
          <section className="cartao formulario">
            <h2>Fotografias</h2>
            <div className="galeria">
              {anexos.map((a) => <Miniatura key={a.id} caminho={a.caminho} aoRemover={() => { setAnexos(anexos.filter((x) => x.id !== a.id)); setRemovidos([...removidos, a]) }} />)}
              {fotosNovas.map((f) => (
                <div key={f.chave} className="miniatura">
                  <img src={f.previa} alt="Fotografia nova" />
                  <button type="button" className="remover" aria-label="Remover fotografia" onClick={() => setFotosNovas(fotosNovas.filter((x) => x.chave !== f.chave))}><IcLixo tamanho={16} /></button>
                </div>
              ))}
              <button type="button" className="miniatura acrescentar-foto" onClick={() => inputFoto.current?.click()}>
                <IcCamara tamanho={26} /><span>Fotografia</span>
              </button>
              <input ref={inputFoto} type="file" accept="image/*" multiple hidden onChange={(e) => { juntarFotos(e.target.files); e.target.value = '' }} />
            </div>
            <p className="detalhe">As fotografias ficam guardadas quando carregar em Guardar.</p>
          </section>
        )}

        <Erro mensagem={erro} />
        <div className="acoes barra-acoes">
          <button className="botao botao-agility" disabled={aGuardar}>{aGuardar ? 'A guardar…' : 'Guardar'}</button>
          <Link to={voltarPara} className="botao botao-secundario">Voltar sem guardar</Link>
          {c.id && <button type="button" className="botao botao-perigo" onClick={apagarProva}>Apagar</button>}
        </div>
      </form>
    </div>
  )
}
