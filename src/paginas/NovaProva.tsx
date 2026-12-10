import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useCaes } from '../lib/dados'
import { hojeISO, somarDias } from '../lib/datas'
import { Carregando, Erro, traduzirErro } from '../componentes/Comuns'
import { Escolha, ListaJuizes, grauDoCao, limparJuizes, texto } from '../componentes/Mangas'
import { TIPOS_PROVA } from '../lib/tipos'
import { IcVoltar } from '../componentes/Icones'
import { AvisoDatas } from '../componentes/AvisoDatas'

/** Nova prova: só o essencial. O grau e a categoria vêm do perfil do cão. */
export default function NovaProva() {
  const [params] = useSearchParams()
  const navegar = useNavigate()
  const caes = useCaes()
  const [caoId, setCaoId] = useState(params.get('cao') ?? '')
  const [nome, setNome] = useState('')
  const [organizador, setOrganizador] = useState('')
  const [tipoProva, setTipoProva] = useState<string | null>(null)
  const [juizes, setJuizes] = useState<string[]>([])
  const [datas, setDatas] = useState<string[]>([params.get('data') ?? ''])
  const [erro, setErro] = useState<string | null>(null)
  const [aGuardar, setAGuardar] = useState(false)

  // Se só há um cão ativo, escolhe-o logo
  useEffect(() => {
    const ativos = (caes ?? []).filter((c) => c.ativo)
    if (!caoId && ativos.length === 1) setCaoId(ativos[0].id)
  }, [caes, caoId])

  if (!caes) return <div className="pagina"><Carregando /></div>
  const cao = caes.find((c) => c.id === caoId)

  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (!cao) return setErro('Escolha o cão.')
    const dias = Array.from(new Set(datas.filter(Boolean))).sort()
    if (!dias.length) return setErro('Escreva pelo menos uma data.')
    setAGuardar(true); setErro(null)
    const evento_id = crypto.randomUUID()
    const { error } = await supabase.from('competicoes').insert(dias.map((data) => ({
      evento_id, cao_id: cao.id, data, estado: data <= hojeISO() ? 'inscrita' : 'planeada',
      nome: texto(nome), organizador: texto(organizador), tipo_prova: tipoProva, juizes: limparJuizes(juizes),
      grau: grauDoCao(cao.grau_competicao), categoria: cao.categoria_competicao,
    })))
    if (error) { setErro(traduzirErro(error)); setAGuardar(false); return }
    // Se a prova já aconteceu, abre-a logo para pôr os resultados
    navegar(dias[0] <= hojeISO() ? `/provas/prova/${evento_id}` : `/provas?cao=${cao.id}`)
  }

  return (
    <div className="pagina estreita">
      <Link to="/provas" className="voltar"><IcVoltar tamanho={18} /> Provas</Link>
      <h1 className="titulo-pagina cor-texto-agility">Nova prova</h1>
      <form className="formulario" onSubmit={guardar}>
        <section className="cartao formulario">
          <label>Cão *
            <select required value={caoId} onChange={(e) => setCaoId(e.target.value)}>
              <option value="" disabled>Escolher…</option>
              {caes.filter((c) => c.ativo).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </label>
          {cao && (cao.grau_competicao || cao.categoria_competicao) && (
            <p className="detalhe">{[cao.grau_competicao, cao.categoria_competicao].filter(Boolean).join(' · ')} (do perfil de {cao.nome})</p>
          )}
          <label>Nome da prova
            <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Prova de Primavera" />
          </label>
          <label>Clube organizador
            <input value={organizador} onChange={(e) => setOrganizador(e.target.value)} />
          </label>
          <fieldset>
            <legend>Tipo de prova</legend>
            <Escolha rotulo="Tipo de prova" valor={tipoProva} aoMudar={setTipoProva} opcoes={TIPOS_PROVA.map((t) => ({ v: t, n: t }))} />
          </fieldset>
          <ListaJuizes valor={juizes} aoMudar={setJuizes} />
          {datas.map((d, k) => (
            <div key={k} className="linha-data">
              <label>Data {datas.length > 1 ? k + 1 : ''}{k === 0 ? ' *' : ''}
                <input type="date" required={k === 0} value={d} onChange={(e) => setDatas(datas.map((x, y) => (y === k ? e.target.value : x)))} />
              </label>
              {k > 0 && <button type="button" className="link perigo" onClick={() => setDatas(datas.filter((_, y) => y !== k))}>Tirar</button>}
            </div>
          ))}
          <button type="button" className="link alinhar-esquerda" onClick={() => setDatas([...datas, datas[datas.length - 1] ? somarDias(datas[datas.length - 1], 1) : ''])}>+ Acrescentar data</button>
          <AvisoDatas datas={datas} caes={caes} />
        </section>
        <Erro mensagem={erro} />
        <div className="acoes barra-acoes">
          <button className="botao botao-agility" disabled={aGuardar}>{aGuardar ? 'A guardar…' : 'Guardar'}</button>
          <Link to="/provas" className="botao botao-secundario">Voltar sem guardar</Link>
        </div>
      </form>
    </div>
  )
}
