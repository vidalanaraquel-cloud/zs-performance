import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useNavegarGuardado, usePorGuardar } from '../lib/saida'
import { useAuth } from '../lib/auth'
import { apagarFoto, enviarFoto, useFotoUrl } from '../lib/fotos'
import { CATEGORIAS, GRAUS, type Cao } from '../lib/tipos'
import { Carregando, Erro, traduzirErro } from '../componentes/Comuns'
import { IcAgility, IcCamara, IcVoltar } from '../componentes/Icones'

const CORES = ['#0f766e', '#0369a1', '#7c3aed', '#db2777', '#ea580c', '#ca8a04', '#16a34a', '#475569']

export default function CaoForm() {
  const { id } = useParams()
  const editar = Boolean(id)
  const navegar = useNavegarGuardado()
  const { utilizador } = useAuth()
  const [cao, setCao] = useState<Partial<Cao> | null>(editar ? null : { nome: '', cor_calendario: CORES[0], ativo: true })
  const [ficheiro, setFicheiro] = useState<File | null>(null)
  const [previa, setPrevia] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [aGuardar, setAGuardar] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const fotoAtual = useFotoUrl(cao?.foto_caminho)

  useEffect(() => {
    if (!id) return
    supabase.from('caes').select('*').eq('id', id).single().then(({ data, error }) => {
      if (error) setErro(traduzirErro(error))
      setCao(data ?? {})
    })
  }, [id])

  useEffect(() => () => { if (previa) URL.revokeObjectURL(previa) }, [previa])

  usePorGuardar(cao && [cao, ficheiro?.name ?? null])

  if (!cao) return <div className="pagina"><Carregando /></div>
  const mudar = (campo: keyof Cao, valor: unknown) => setCao({ ...cao, [campo]: valor })

  function escolherFoto(f: File | undefined) {
    if (!f) return
    setFicheiro(f)
    setPrevia(URL.createObjectURL(f))
  }

  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (!utilizador || !cao) return
    setAGuardar(true); setErro(null)
    try {
      let foto_caminho = cao.foto_caminho ?? null
      const antiga = foto_caminho
      if (ficheiro) foto_caminho = await enviarFoto(utilizador.id, 'caes', ficheiro)
      const dados = {
        nome: (cao.nome ?? '').trim(),
        foto_caminho,
        raca: cao.raca?.trim() || null,
        data_nascimento: cao.data_nascimento || null,
        grau_competicao: cao.grau_competicao?.trim() || null,
        categoria_competicao: cao.categoria_competicao || null,
        altura_cm: cao.altura_cm != null && String(cao.altura_cm) !== '' ? Number(cao.altura_cm) : null,
        cor_calendario: cao.cor_calendario || CORES[0],
        notas: cao.notas?.trim() || null,
        ativo: cao.ativo ?? true,
      }
      const { data, error } = editar
        ? await supabase.from('caes').update(dados).eq('id', id!).select().single()
        : await supabase.from('caes').insert(dados).select().single()
      if (error) throw error
      if (ficheiro && antiga && antiga !== foto_caminho) await apagarFoto(antiga)
      navegar(`/agility/${data.id}`, { replace: true })
    } catch (e) {
      setErro(traduzirErro(e))
      setAGuardar(false)
    }
  }

  async function apagar() {
    if (!id || !cao) return
    if (!window.confirm(`Apagar o perfil de ${cao.nome}? Esta ação não pode ser desfeita. (Se preferir guardar o histórico, desmarque "Ativo" em vez de apagar.)`)) return
    const { error } = await supabase.from('caes').delete().eq('id', id)
    if (error) return setErro(traduzirErro(error))
    await apagarFoto(cao.foto_caminho ?? null)
    navegar('/', { replace: true })
  }

  const imagem = previa ?? fotoAtual

  return (
    <div className="pagina estreita">
      <Link to={editar ? `/agility/${id}` : '/'} className="voltar"><IcVoltar tamanho={18} /> Voltar</Link>
      <h1 className="titulo-pagina cor-texto-agility">{editar ? `Editar ${cao.nome}` : 'Novo cão'}</h1>
      <form className="cartao formulario" onSubmit={guardar}>
        <div className="escolher-foto">
          <button type="button" className="foto-cao grande" onClick={() => input.current?.click()} aria-label="Escolher fotografia">
            {imagem ? <img src={imagem} alt="" /> : <IcAgility tamanho={56} />}
            <span className="foto-camara"><IcCamara tamanho={18} /></span>
          </button>
          <div>
            <button type="button" className="botao botao-secundario" onClick={() => input.current?.click()}>
              {imagem ? 'Trocar fotografia' : 'Escolher fotografia'}
            </button>
            <p className="detalhe">Do computador ou do telemóvel. Fica guardada de forma privada.</p>
          </div>
          <input ref={input} type="file" accept="image/*" hidden onChange={(e) => escolherFoto(e.target.files?.[0])} />
        </div>

        <label>Nome *
          <input required value={cao.nome ?? ''} onChange={(e) => mudar('nome', e.target.value)} placeholder="Ex.: Zybú" />
        </label>
        <div className="duas-colunas">
          <label>Raça
            <input value={cao.raca ?? ''} onChange={(e) => mudar('raca', e.target.value)} />
          </label>
          <label>Data de nascimento
            <input type="date" value={cao.data_nascimento ?? ''} onChange={(e) => mudar('data_nascimento', e.target.value)} />
          </label>
        </div>
        <fieldset>
          <legend>Grau em competição</legend>
          <div className="chips">
            {[...GRAUS.map((g) => `Grau ${g}`), ...(cao.grau_competicao && !GRAUS.some((g) => `Grau ${g}` === cao.grau_competicao) ? [cao.grau_competicao] : [])].map((g) => (
              <button type="button" key={g} aria-pressed={cao.grau_competicao === g} className={`chip ${cao.grau_competicao === g ? 'ativo' : ''}`} onClick={() => mudar('grau_competicao', cao.grau_competicao === g ? null : g)}>{g}</button>
            ))}
          </div>
        </fieldset>
        <div className="duas-colunas">
          <label>Altura ao garrote (cm)
            <input type="number" inputMode="decimal" min={10} max={100} step={0.5} value={cao.altura_cm ?? ''} onChange={(e) => mudar('altura_cm', e.target.value === '' ? null : Number(e.target.value))} placeholder="Ex.: 52" />
          </label>
          <fieldset>
            <legend>Categoria</legend>
            <div className="chips">
              {CATEGORIAS.map((c) => (
                <button type="button" key={c} aria-pressed={cao.categoria_competicao === c} className={`chip ${cao.categoria_competicao === c ? 'ativo' : ''}`} onClick={() => mudar('categoria_competicao', cao.categoria_competicao === c ? null : c)}>{c}</button>
              ))}
            </div>
          </fieldset>
        </div>
        <p className="detalhe">O grau e a categoria passam a vir preenchidos em cada prova nova. Quando o cão subir de grau, basta mudar aqui.</p>
        <fieldset>
          <legend>Cor no calendário</legend>
          <div className="cores">
            {CORES.map((c) => (
              <button type="button" key={c} className={`cor ${cao.cor_calendario === c ? 'escolhida' : ''}`} style={{ background: c }} onClick={() => mudar('cor_calendario', c)} aria-label={`Cor ${c}`} />
            ))}
          </div>
        </fieldset>
        <label>Notas
          <textarea rows={4} value={cao.notas ?? ''} onChange={(e) => mudar('notas', e.target.value)} placeholder="Personalidade, cuidados, o que o motiva…" />
        </label>
        {editar && (
          <label className="caixa">
            <input type="checkbox" checked={cao.ativo ?? true} onChange={(e) => mudar('ativo', e.target.checked)} /> Ativo (desmarque se deixar de treinar com este cão)
          </label>
        )}
        <Erro mensagem={erro} />
        <div className="acoes">
          <button className="botao botao-agility" disabled={aGuardar}>{aGuardar ? 'A guardar…' : 'Guardar'}</button>
          {editar && <button type="button" className="botao botao-perigo" onClick={apagar}>Apagar</button>}
        </div>
      </form>
    </div>
  )
}
