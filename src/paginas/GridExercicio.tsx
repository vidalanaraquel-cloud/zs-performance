import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { esquecerPorGuardar, useNavegarGuardado, usePorGuardar } from '../lib/saida'
import { useCaes } from '../lib/dados'
import { catDoCao, imagemPequena, type CatGrid, type ExercicioGrid } from '../lib/grids'
import { Carregando, Erro, traduzirErro } from '../componentes/Comuns'
import { FichaGrid } from '../componentes/Grids'
import { IcCamara, IcEditar, IcVoltar } from '../componentes/Icones'

const VAZIO: ExercicioGrid = { id: '', curso: '', unidade: null, nome: '', ordem: 9999, sequencia: null, desenho: null, medidas: null, imagem: null, notas: null, passos: null, ativo: true }

/** Escolher de que cão (categoria) se veem as medidas, ou todas. */
export function EscolhaCategoria({ cat, aoMudar }: { cat: CatGrid | null; aoMudar: (c: CatGrid | null) => void }) {
  const caes = useCaes(true)
  const comCat = (caes ?? []).map((c) => ({ c, k: catDoCao(c.categoria_competicao) })).filter((x) => x.k)
  return (
    <div className="chips escolha-cat" role="radiogroup" aria-label="Medidas de">
      {comCat.map(({ c, k }) => (
        <button type="button" key={c.id} role="radio" aria-checked={cat === k} className={`chip chip-sub ${cat === k ? 'ativo' : ''}`} onClick={() => aoMudar(k)}>{c.nome} ({k})</button>
      ))}
      <button type="button" role="radio" aria-checked={cat === null} className={`chip chip-sub ${cat === null ? 'ativo' : ''}`} onClick={() => aoMudar(null)}>S / M / L</button>
    </div>
  )
}

/** Ficha de um exercício de grids: ver e (ao tocar em Editar) mudar. */
export default function GridExercicio() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const novo = id === 'novo'
  const navegar = useNavegarGuardado()
  const caes = useCaes(true)
  const [e, setE] = useState<ExercicioGrid | null>(novo ? VAZIO : null)
  const [editar, setEditar] = useState(novo)
  const [cat, setCat] = useState<CatGrid | null | undefined>((params.get('cat') as CatGrid) || undefined)
  const [erro, setErro] = useState<string | null>(null)
  const [aGuardar, setAGuardar] = useState(false)
  const inputFoto = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (novo) return
    supabase.from('grids_exercicios').select('*').eq('id', id!).single().then(({ data, error }) => {
      if (error) setErro(traduzirErro(error))
      setE(data as ExercicioGrid)
    })
  }, [id, novo])

  // Por defeito, as medidas do primeiro cão com categoria
  useEffect(() => {
    if (cat !== undefined || !caes) return
    setCat(caes.map((c) => catDoCao(c.categoria_competicao)).find(Boolean) ?? null)
  }, [caes, cat])

  usePorGuardar(editar ? e : null)

  if (erro && !e) return <div className="pagina estreita"><Erro mensagem={erro} /></div>
  if (!e) return <div className="pagina"><Carregando /></div>

  async function juntarFoto(f: File | undefined) {
    if (!f || !e) return
    try { setE({ ...e, imagem: await imagemPequena(f) }) } catch { setErro('Não consegui ler essa fotografia.') }
  }

  async function guardar(ev: FormEvent) {
    ev.preventDefault()
    if (!e) return
    setAGuardar(true); setErro(null)
    const limpo = (v: string | null) => (v ?? '').trim() || null
    const dados = { curso: e.curso.trim() || 'Grids', nome: e.nome.trim(), notas: limpo(e.notas), imagem: e.imagem, ativo: e.ativo }
    const res = novo
      ? await supabase.from('grids_exercicios').insert({ ...dados, ordem: 9999 }).select('*').single()
      : await supabase.from('grids_exercicios').update(dados).eq('id', e.id).select('*').single()
    setAGuardar(false)
    if (res.error) return setErro(traduzirErro(res.error))
    if (novo) { setEditar(false); navegar(`/agility/grid/${res.data.id}`, { replace: true }) }
    else { setE(res.data as ExercicioGrid); setEditar(false) }
  }

  const titulo = e.nome

  return (
    <div className="pagina estreita tema-grids">
      <Link to="/agility/grids" className="voltar"><IcVoltar tamanho={18} /> Grids</Link>
      {!editar ? (
        <>
          <div className="cabecalho-pagina">
            <div>
              <span className="detalhe">{e.curso}</span>
              <h1 className="titulo-pagina cor-texto-agility">{titulo}</h1>
            </div>
            <button type="button" className="botao botao-secundario" onClick={() => setEditar(true)}><IcEditar tamanho={16} /> Editar</button>
          </div>
          <EscolhaCategoria cat={cat ?? null} aoMudar={setCat} />
          <section className="cartao"><FichaGrid e={e} cat={cat ?? null} /></section>
        </>
      ) : (
        <form className="formulario" onSubmit={guardar}>
          <h1 className="titulo-pagina cor-texto-agility">{novo ? 'Novo exercício de grids' : 'Editar exercício'}</h1>
          <section className="cartao formulario">
            <div className="duas-colunas">
              <label>Curso
                <input value={e.curso} onChange={(x) => setE({ ...e, curso: x.target.value })} placeholder="Ex.: Grids janeiro" />
              </label>
              <label>Nome *
                <input required value={e.nome} onChange={(x) => setE({ ...e, nome: x.target.value })} placeholder="Ex.: Unidade 1" />
              </label>
            </div>
            {!e.sequencia?.length && !e.desenho && !e.passos?.length && (
              <div className="campo">
                <span>Esquema (fotografia)</span>
                {e.imagem && <img className="esquema-grid foto" src={e.imagem} alt="Esquema" />}
                <div className="acoes">
                  <button type="button" className="botao botao-secundario pequeno" onClick={() => inputFoto.current?.click()}><IcCamara tamanho={16} /> {e.imagem ? 'Trocar fotografia' : 'Juntar fotografia'}</button>
                  {e.imagem && <button type="button" className="link perigo" onClick={() => setE({ ...e, imagem: null })}>Tirar</button>}
                </div>
                <input ref={inputFoto} type="file" accept="image/*" hidden onChange={(x) => { juntarFoto(x.target.files?.[0]); x.target.value = '' }} />
              </div>
            )}
            <label>{e.sequencia?.length || e.medidas?.length || e.passos?.length ? 'Notas' : 'Distâncias, alturas e notas'}
              <textarea rows={4} value={e.notas ?? ''} onChange={(x) => setE({ ...e, notas: x.target.value })} placeholder="Ex.: regulador → 1.º salto 60 cm; entre saltos 120 cm; altura 30 cm" />
            </label>
            <label className="caixa"><input type="checkbox" checked={e.ativo} onChange={(x) => setE({ ...e, ativo: x.target.checked })} /> Aparece na lista ao registar o treino</label>
          </section>
          <Erro mensagem={erro} />
          <div className="acoes barra-acoes">
            <button className="botao botao-agility" disabled={aGuardar}>{aGuardar ? 'A guardar…' : 'Guardar'}</button>
            {novo ? <Link to="/agility/grids" className="botao botao-secundario" onClick={esquecerPorGuardar}>Voltar sem guardar</Link>
              : <button type="button" className="botao botao-secundario" onClick={() => setEditar(false)}>Voltar sem guardar</button>}
          </div>
        </form>
      )}
    </div>
  )
}
