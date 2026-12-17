import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import type { ExercicioFitness } from '../lib/tipos'
import { Carregando, Erro, traduzirErro } from '../componentes/Comuns'
import { CAMPOS_FICHA, DetalhesFicha, NomeExercicio } from '../componentes/Fitness'
import { IcEditar, IcVoltar } from '../componentes/Icones'
import { grupoDe, temaGrupo } from '../lib/fitness'

const VAZIA: ExercicioFitness = { id: '', codigo: null, nome: '', descricao: null, equipamento: null, duracao: null, o_que_procurar: null, o_que_trabalha: null, ordem: 999, ativo: true }

/** Ficha de um exercício: ver e (ao tocar em Editar) mudar. */
export default function FitnessExercicio() {
  const { id } = useParams()
  const nova = id === 'nova'
  const navegar = useNavigate()
  const [e, setE] = useState<ExercicioFitness | null>(nova ? VAZIA : null)
  const [editar, setEditar] = useState(nova)
  const [erro, setErro] = useState<string | null>(null)
  const [aGuardar, setAGuardar] = useState(false)

  useEffect(() => {
    if (nova) return
    supabase.from('fitness_exercicios').select('*').eq('id', id!).single().then(({ data, error }) => {
      if (error) setErro(traduzirErro(error))
      setE(data as ExercicioFitness)
    })
  }, [id, nova])

  if (erro && !e) return <div className="pagina estreita"><Erro mensagem={erro} /></div>
  if (!e) return <div className="pagina"><Carregando /></div>

  async function guardar(ev: FormEvent) {
    ev.preventDefault()
    if (!e) return
    setAGuardar(true); setErro(null)
    const limpo = (v: unknown) => (typeof v === 'string' ? v.trim() || null : v)
    const dados = { nome: e.nome.trim(), codigo: limpo(e.codigo), descricao: limpo(e.descricao), equipamento: limpo(e.equipamento), duracao: limpo(e.duracao), o_que_procurar: limpo(e.o_que_procurar), o_que_trabalha: limpo(e.o_que_trabalha), ativo: e.ativo }
    const res = nova
      ? await supabase.from('fitness_exercicios').insert({ ...dados, ordem: 999 }).select('*').single()
      : await supabase.from('fitness_exercicios').update(dados).eq('id', e.id).select('*').single()
    setAGuardar(false)
    if (res.error) return setErro(traduzirErro(res.error))
    if (nova) { setEditar(false); navegar(`/fitness/exercicio/${res.data.id}`, { replace: true }) }
    else { setE(res.data as ExercicioFitness); setEditar(false) }
  }

  return (
    <div className={`pagina estreita ${temaGrupo(grupoDe(e.codigo))}`}>
      <Link to="/fitness/exercicios" className="voltar"><IcVoltar tamanho={18} /> Fichas dos exercícios</Link>
      {!editar ? (
        <>
          <div className="cabecalho-pagina">
            <h1 className="titulo-pagina cor-texto-fitness titulo-ficha">{e.codigo && <span className="titulo-codigo">{e.codigo}</span>}<NomeExercicio nome={e.nome} /></h1>
            <button type="button" className="botao botao-secundario" onClick={() => setEditar(true)}><IcEditar tamanho={16} /> Editar</button>
          </div>
          <section className="cartao"><DetalhesFicha e={e} /></section>
        </>
      ) : (
        <form className="formulario" onSubmit={guardar}>
          <h1 className="titulo-pagina cor-texto-fitness">{nova ? 'Nova ficha' : 'Editar ficha'}</h1>
          <section className="cartao formulario">
            <label>Nome *
              <input required value={e.nome} onChange={(x) => setE({ ...e, nome: x.target.value })} />
              <small className="detalhe">Dica: o que fica fixo → o que o cão faz (ex.: Patas de trás fixas → Frente desce)</small>
            </label>
            <label>Código
              <input value={e.codigo ?? ''} onChange={(x) => setE({ ...e, codigo: x.target.value })} placeholder="Ex.: F8 (F frente fixa · T trás fixa · P posições · M movimento)" />
            </label>
            {CAMPOS_FICHA.map(([k, nome]) => (
              <label key={k}>{nome}
                <textarea rows={2} value={(e[k] as string | null) ?? ''} onChange={(x) => setE({ ...e, [k]: x.target.value })} />
              </label>
            ))}
            <label className="caixa"><input type="checkbox" checked={e.ativo} onChange={(x) => setE({ ...e, ativo: x.target.checked })} /> Aparece na lista para acrescentar</label>
          </section>
          <Erro mensagem={erro} />
          <div className="acoes barra-acoes">
            <button className="botao botao-fitness" disabled={aGuardar}>{aGuardar ? 'A guardar…' : 'Guardar'}</button>
            {nova ? <Link to="/fitness/exercicios" className="botao botao-secundario">Voltar sem guardar</Link>
              : <button type="button" className="botao botao-secundario" onClick={() => setEditar(false)}>Voltar sem guardar</button>}
          </div>
        </form>
      )}
    </div>
  )
}
