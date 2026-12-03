import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { apagarFoto, enviarFoto, useFotoUrl } from '../lib/fotos'
import { useCaes, useCompetencias } from '../lib/dados'
import { hojeISO, segundaDe } from '../lib/datas'
import { NOMES_ESTADO_TREINO, TIPOS_TREINO, type Anexo, type EstadoTreino, type Treino, type TreinoCompetencia } from '../lib/tipos'
import { Carregando, Erro, traduzirErro } from '../componentes/Comuns'
import { Estrelas } from '../componentes/Treinos'
import { IcCamara, IcLixo, IcVoltar } from '../componentes/Icones'

type Rascunho = Partial<Treino> & { cao_id: string; data: string; estado: EstadoTreino }
type FotoNova = { chave: string; ficheiro: File; previa: string }

function Miniatura({ caminho, aoRemover }: { caminho: string; aoRemover: () => void }) {
  const url = useFotoUrl(caminho)
  return (
    <div className="miniatura">
      {url ? <a href={url} target="_blank" rel="noreferrer"><img src={url} alt="Fotografia do treino" /></a> : <span className="carregando"><span /></span>}
      <button type="button" className="remover" aria-label="Remover fotografia" onClick={aoRemover}><IcLixo tamanho={16} /></button>
    </div>
  )
}

const texto = (v: string | null | undefined) => (v ?? '').trim() || null

export default function TreinoForm() {
  const { tid } = useParams()
  const [params] = useSearchParams()
  const navegar = useNavigate()
  const { utilizador } = useAuth()
  const caes = useCaes()
  const competencias = useCompetencias()
  const inputFoto = useRef<HTMLInputElement>(null)

  const [t, setT] = useState<Rascunho | null>(tid ? null : {
    cao_id: params.get('cao') ?? '',
    data: params.get('data') ?? hojeISO(),
    estado: (params.get('estado') as EstadoTreino) || 'planeado',
  })
  const [comps, setComps] = useState<TreinoCompetencia[]>([])
  const [anexos, setAnexos] = useState<Anexo[]>([])
  const [removidos, setRemovidos] = useState<Anexo[]>([])
  const [fotosNovas, setFotosNovas] = useState<FotoNova[]>([])
  const [erro, setErro] = useState<string | null>(null)
  const [aGuardar, setAGuardar] = useState(false)

  useEffect(() => {
    if (!tid) return
    supabase.from('treinos_agility').select('*, treino_competencias(id, competencia_id, estrelas, nota)').eq('id', tid).single().then(({ data, error }) => {
      if (error) { setErro(traduzirErro(error)); return }
      const { treino_competencias, ...resto } = data as Treino
      setT(resto)
      setComps(treino_competencias ?? [])
    })
    supabase.from('anexos').select('*').eq('treino_agility_id', tid).order('criado_em').then(({ data }) => setAnexos(data ?? []))
  }, [tid])

  // Se só há um cão ativo, escolhe-o logo.
  useEffect(() => {
    if (t && !t.cao_id && caes) {
      const ativos = caes.filter((c) => c.ativo)
      if (ativos.length === 1) setT({ ...t, cao_id: ativos[0].id })
    }
  }, [caes, t])

  // Liberta as pré-visualizações das fotografias quando se sai da página
  const previas = useRef<string[]>([])
  useEffect(() => () => previas.current.forEach((u) => URL.revokeObjectURL(u)), [])

  if (erro && !t) return <div className="pagina estreita"><Erro mensagem={erro} /></div>
  if (!t || !caes) return <div className="pagina"><Carregando /></div>

  const mudar = <K extends keyof Rascunho>(campo: K, valor: Rascunho[K]) => setT({ ...t, [campo]: valor })
  const cao = caes.find((c) => c.id === t.cao_id)
  const voltarPara = t.cao_id ? `/agility/${t.cao_id}/semana?s=${segundaDe(t.data)}` : '/agility'
  const escolhida = (id: string) => comps.some((c) => c.competencia_id === id)
  const visivel = (c: { id: string; ativa: boolean }) => c.ativa || escolhida(c.id)
  const principais = competencias.filter((c) => !c.pai_id && visivel(c))
  const subsDe = (id: string) => competencias.filter((c) => c.pai_id === id && visivel(c))
  // Avaliação pela ordem das competências (cada sub-escolha logo depois da principal)
  const compsOrdenadas = [...comps].sort((a, b) => competencias.findIndex((c) => c.id === a.competencia_id) - competencias.findIndex((c) => c.id === b.competencia_id))
  const ehSub = (id: string) => Boolean(competencias.find((c) => c.id === id)?.pai_id)

  function alternarComp(id: string) {
    if (escolhida(id)) {
      // Tirar uma competência principal tira também as suas sub-escolhas
      const filhos = competencias.filter((c) => c.pai_id === id).map((c) => c.id)
      setComps(comps.filter((c) => c.competencia_id !== id && !filhos.includes(c.competencia_id)))
    } else {
      const pai = competencias.find((c) => c.id === id)?.pai_id
      const novas = [{ competencia_id: id, estrelas: null, nota: null }]
      if (pai && !escolhida(pai)) novas.unshift({ competencia_id: pai, estrelas: null, nota: null })
      setComps([...comps, ...novas])
    }
  }
  function mudarComp(id: string, dados: Partial<TreinoCompetencia>) {
    setComps(comps.map((c) => (c.competencia_id === id ? { ...c, ...dados } : c)))
  }

  function juntarFotos(lista: FileList | null) {
    if (!lista) return
    const novas = Array.from(lista).map((f) => ({ chave: crypto.randomUUID(), ficheiro: f, previa: URL.createObjectURL(f) }))
    previas.current.push(...novas.map((f) => f.previa))
    setFotosNovas([...fotosNovas, ...novas])
  }

  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (!utilizador || !t) return
    if (!t.cao_id) return setErro('Escolha o cão.')
    setAGuardar(true); setErro(null)
    try {
      const realizado = t.estado === 'realizado'
      const dados = {
        cao_id: t.cao_id,
        data: t.data,
        estado: t.estado,
        tipo: texto(t.tipo),
        objetivo_sessao: texto(t.objetivo_sessao),
        exercicios_planeados: texto(t.exercicios_planeados),
        exercicios_realizados: texto(t.exercicios_realizados),
        duracao_min: t.duracao_min ? Math.round(Number(t.duracao_min)) : null,
        estrelas: realizado ? t.estrelas ?? null : null,
        correu_bem: texto(t.correu_bem),
        correu_menos_bem: texto(t.correu_menos_bem),
        dificuldades: texto(t.dificuldades),
        observacoes: texto(t.observacoes),
        proxima_sessao: texto(t.proxima_sessao),
      }
      let id = t.id
      if (id) {
        const { error } = await supabase.from('treinos_agility').update(dados).eq('id', id)
        if (error) throw error
      } else {
        const { data, error } = await supabase.from('treinos_agility').insert(dados).select('id').single()
        if (error) throw error
        id = data.id as string
      }

      // Competências: apaga as que saíram e grava as escolhidas
      const ids = comps.map((c) => c.competencia_id)
      let apagar = supabase.from('treino_competencias').delete().eq('treino_id', id)
      if (ids.length) apagar = apagar.not('competencia_id', 'in', `(${ids.join(',')})`)
      const { error: e1 } = await apagar
      if (e1) throw e1
      if (ids.length) {
        const { error: e2 } = await supabase.from('treino_competencias').upsert(
          comps.map((c) => ({ treino_id: id, competencia_id: c.competencia_id, estrelas: realizado ? c.estrelas : null, nota: texto(c.nota) })),
          { onConflict: 'treino_id,competencia_id' },
        )
        if (e2) throw e2
      }

      // Anexos removidos
      for (const a of removidos) {
        const { error } = await supabase.from('anexos').delete().eq('id', a.id)
        if (error) throw error
        await apagarFoto(a.caminho)
      }
      // Fotografias novas
      const novos: { tipo: 'foto'; caminho: string; treino_agility_id: string }[] = []
      for (const f of fotosNovas) novos.push({ tipo: 'foto', caminho: await enviarFoto(utilizador.id, 'treinos', f.ficheiro), treino_agility_id: id })
      if (novos.length) {
        const { error } = await supabase.from('anexos').insert(novos)
        if (error) throw error
      }
      navegar(`/agility/${t.cao_id}/semana?s=${segundaDe(t.data)}`)
    } catch (err) {
      setErro(traduzirErro(err))
      setAGuardar(false)
    }
  }

  async function apagarTreino() {
    if (!t?.id || !window.confirm('Apagar este treino? Esta ação não pode ser desfeita.')) return
    const fotos = anexos.map((a) => a.caminho)
    const { error } = await supabase.from('treinos_agility').delete().eq('id', t.id)
    if (error) return setErro(traduzirErro(error))
    for (const c of fotos) await apagarFoto(c)
    navegar(voltarPara)
  }

  const fotos = anexos

  return (
    <div className="pagina estreita">
      <Link to={voltarPara} className="voltar"><IcVoltar tamanho={18} /> {cao ? `Semana de ${cao.nome}` : 'Agility'}</Link>
      <h1 className="titulo-pagina cor-texto-agility">{t.id ? (t.estado === 'planeado' ? 'Treino planeado' : t.estado === 'realizado' ? 'Treino realizado' : 'Treino cancelado') : t.estado === 'realizado' ? 'Registar treino' : 'Planear treino'}</h1>

      <form className="formulario" onSubmit={guardar}>
        <section className="cartao formulario">
          <div className="duas-colunas">
            <label>Cão *
              <select required value={t.cao_id} onChange={(e) => mudar('cao_id', e.target.value)}>
                <option value="" disabled>Escolher…</option>
                {caes.filter((c) => c.ativo || c.id === t.cao_id).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
              </select>
            </label>
            <label>Data *
              <input type="date" required value={t.data} onChange={(e) => mudar('data', e.target.value)} />
            </label>
          </div>
          <fieldset>
            <legend>Estado</legend>
            <div className="segmentos" role="radiogroup">
              {(Object.keys(NOMES_ESTADO_TREINO) as EstadoTreino[]).map((s) => (
                <button type="button" key={s} role="radio" aria-checked={t.estado === s} className={`seg-${s} ${t.estado === s ? 'ativo' : ''}`} onClick={() => mudar('estado', s)}>
                  {NOMES_ESTADO_TREINO[s]}
                </button>
              ))}
            </div>
            {t.estado === 'planeado' && t.id && t.data <= hojeISO() && (
              <p className="detalhe">Já treinou? Toque em <strong>Realizado</strong> para preencher o diário deste treino.</p>
            )}
          </fieldset>
        </section>

        <section className="cartao formulario">
          <h2>Plano da sessão</h2>
          <label>Tipo de treino
            <input list="tipos-treino" value={t.tipo ?? ''} onChange={(e) => mudar('tipo', e.target.value)} placeholder="Escolha da lista ou escreva" />
            <datalist id="tipos-treino">{TIPOS_TREINO.map((x) => <option key={x} value={x} />)}</datalist>
          </label>
          <label>Objetivo da sessão
            <input value={t.objetivo_sessao ?? ''} onChange={(e) => mudar('objetivo_sessao', e.target.value)} placeholder="Ex.: entradas no slalom pela esquerda" />
          </label>
          <fieldset>
            <legend>Competências trabalhadas</legend>
            <div className="chips">
              {principais.map((c) => (
                <button type="button" key={c.id} aria-pressed={escolhida(c.id)} className={`chip ${escolhida(c.id) ? 'ativo' : ''}`} onClick={() => alternarComp(c.id)}>{c.nome}</button>
              ))}
            </div>
            {principais.filter((p) => escolhida(p.id) && subsDe(p.id).length > 0).map((p) => (
              <div key={p.id} className="sub-escolhas">
                <span className="detalhe">{p.nome}: o que trabalhou?</span>
                <div className="chips">
                  {subsDe(p.id).map((c) => (
                    <button type="button" key={c.id} aria-pressed={escolhida(c.id)} className={`chip chip-sub ${escolhida(c.id) ? 'ativo' : ''}`} onClick={() => alternarComp(c.id)}>{c.nome}</button>
                  ))}
                </div>
              </div>
            ))}
          </fieldset>
          <label>Exercícios planeados
            <textarea rows={3} value={t.exercicios_planeados ?? ''} onChange={(e) => mudar('exercicios_planeados', e.target.value)} placeholder="Um exercício por linha" />
          </label>
        </section>

        {t.estado === 'realizado' && (
          <section className="cartao formulario borda-realizado">
            <h2>Diário do treino</h2>
            <div className="duas-colunas">
              <label>Duração (minutos)
                <input type="number" inputMode="numeric" min={1} max={600} value={t.duracao_min ?? ''} onChange={(e) => mudar('duracao_min', e.target.value ? Number(e.target.value) : null)} />
              </label>
              <div className="campo">
                <span>Avaliação global</span>
                <Estrelas valor={t.estrelas ?? null} aoMudar={(v) => mudar('estrelas', v)} rotulo="Avaliação global" />
              </div>
            </div>
            {comps.length > 0 && (
              <fieldset>
                <legend>Avaliação por competência</legend>
                <ul className="lista-avaliacao">
                  {compsOrdenadas.map((c) => (
                    <li key={c.competencia_id} className={ehSub(c.competencia_id) ? 'sub' : ''}>
                      <div className="avaliacao-linha">
                        <strong>{competencias.find((x) => x.id === c.competencia_id)?.nome ?? 'Competência'}</strong>
                        <Estrelas valor={c.estrelas} tamanho={22} aoMudar={(v) => mudarComp(c.competencia_id, { estrelas: v })} rotulo="Estrelas da competência" />
                      </div>
                      <input value={c.nota ?? ''} onChange={(e) => mudarComp(c.competencia_id, { nota: e.target.value })} placeholder="Nota curta (opcional)" aria-label="Nota da competência" />
                    </li>
                  ))}
                </ul>
              </fieldset>
            )}
            <label>Exercícios realizados
              <textarea rows={3} value={t.exercicios_realizados ?? ''} onChange={(e) => mudar('exercicios_realizados', e.target.value)} placeholder={t.exercicios_planeados ? 'Deixe vazio se fez exatamente o planeado' : ''} />
            </label>
            <label>O que correu bem
              <textarea rows={2} value={t.correu_bem ?? ''} onChange={(e) => mudar('correu_bem', e.target.value)} />
            </label>
            <label>O que correu menos bem
              <textarea rows={2} value={t.correu_menos_bem ?? ''} onChange={(e) => mudar('correu_menos_bem', e.target.value)} />
            </label>
            <label>Dificuldades
              <textarea rows={2} value={t.dificuldades ?? ''} onChange={(e) => mudar('dificuldades', e.target.value)} />
            </label>
            <label>Observações
              <textarea rows={2} value={t.observacoes ?? ''} onChange={(e) => mudar('observacoes', e.target.value)} />
            </label>
            <label>O que trabalhar a seguir
              <textarea rows={2} value={t.proxima_sessao ?? ''} onChange={(e) => mudar('proxima_sessao', e.target.value)} />
            </label>
          </section>
        )}

        {t.estado === 'cancelado' && (
          <section className="cartao formulario">
            <label>Porque foi cancelado? (opcional)
              <textarea rows={2} value={t.observacoes ?? ''} onChange={(e) => mudar('observacoes', e.target.value)} placeholder="Ex.: chuva, cão cansado…" />
            </label>
          </section>
        )}

        <section className="cartao formulario">
          <h2>Fotografias</h2>
          <div className="galeria">
            {fotos.map((a) => <Miniatura key={a.id} caminho={a.caminho} aoRemover={() => { setAnexos(anexos.filter((x) => x.id !== a.id)); setRemovidos([...removidos, a]) }} />)}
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

        <Erro mensagem={erro} />
        <div className="acoes barra-acoes">
          <button className="botao botao-agility" disabled={aGuardar}>{aGuardar ? 'A guardar…' : 'Guardar'}</button>
          <Link to={voltarPara} className="botao botao-secundario">Voltar sem guardar</Link>
          {t.id && <button type="button" className="botao botao-perigo" onClick={apagarTreino}>Apagar</button>}
        </div>
      </form>
    </div>
  )
}
