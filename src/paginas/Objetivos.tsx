import { useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { NOMES_AREA, NOMES_ESTADO, type Area, type Cao, type EstadoObjetivo, type Objetivo } from '../lib/tipos'
import { formatarData } from '../lib/datas'
import { Carregando, Erro, Vazio, traduzirErro } from '../componentes/Comuns'
import { IcEditar, IcMais } from '../componentes/Icones'

const COR_AREA: Record<Area, string> = { agility: 'agility', fitness: 'fitness', global: 'evolucao' }
type Rascunho = Partial<Objetivo> & { area: Area }

function Formulario({ inicial, caes, aoFechar }: { inicial: Rascunho; caes: Cao[]; aoFechar: (mudou: boolean) => void }) {
  const [o, setO] = useState<Rascunho>(inicial)
  const [erro, setErro] = useState<string | null>(null)
  const [aGuardar, setAGuardar] = useState(false)

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setAGuardar(true); setErro(null)
    const dados = {
      area: o.area,
      cao_id: o.area === 'agility' ? o.cao_id || null : null,
      titulo: (o.titulo ?? '').trim(),
      descricao: o.descricao?.trim() || null,
      data_alvo: o.data_alvo || null,
      estado: o.estado ?? 'ativo',
    }
    const { error } = o.id
      ? await supabase.from('objetivos').update(dados).eq('id', o.id)
      : await supabase.from('objetivos').insert(dados)
    setAGuardar(false)
    if (error) return setErro(traduzirErro(error))
    aoFechar(true)
  }

  async function apagar() {
    if (!o.id || !window.confirm('Apagar este objetivo? Esta ação não pode ser desfeita.')) return
    const { error } = await supabase.from('objetivos').delete().eq('id', o.id)
    if (error) return setErro(traduzirErro(error))
    aoFechar(true)
  }

  return (
    <form className="cartao formulario" onSubmit={guardar}>
      <h2>{o.id ? 'Editar objetivo' : 'Novo objetivo'}</h2>
      <div className="duas-colunas">
        <label>Área
          <select value={o.area} onChange={(e) => setO({ ...o, area: e.target.value as Area })}>
            {(Object.keys(NOMES_AREA) as Area[]).map((a) => <option key={a} value={a}>{NOMES_AREA[a]}</option>)}
          </select>
        </label>
        {o.area === 'agility' && (
          <label>Cão (opcional)
            <select value={o.cao_id ?? ''} onChange={(e) => setO({ ...o, cao_id: e.target.value || null })}>
              <option value="">Ambos / nenhum em particular</option>
              {caes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </label>
        )}
      </div>
      <label>Título *
        <input required value={o.titulo ?? ''} onChange={(e) => setO({ ...o, titulo: e.target.value })} placeholder="Ex.: Slalom de 12 com entrada pela esquerda" />
      </label>
      <label>Descrição
        <textarea rows={3} value={o.descricao ?? ''} onChange={(e) => setO({ ...o, descricao: e.target.value })} />
      </label>
      <div className="duas-colunas">
        <label>Data alvo
          <input type="date" value={o.data_alvo ?? ''} onChange={(e) => setO({ ...o, data_alvo: e.target.value })} />
        </label>
        {o.id && (
          <label>Estado
            <select value={o.estado} onChange={(e) => setO({ ...o, estado: e.target.value as EstadoObjetivo })}>
              {(Object.keys(NOMES_ESTADO) as EstadoObjetivo[]).map((s) => <option key={s} value={s}>{NOMES_ESTADO[s]}</option>)}
            </select>
          </label>
        )}
      </div>
      <Erro mensagem={erro} />
      <div className="acoes">
        <button className="botao botao-agility" disabled={aGuardar}>{aGuardar ? 'A guardar…' : 'Guardar'}</button>
        <button type="button" className="botao botao-secundario" onClick={() => aoFechar(false)}>Cancelar</button>
        {o.id && <button type="button" className="botao botao-perigo" onClick={apagar}>Apagar</button>}
      </div>
    </form>
  )
}

export default function Objetivos() {
  const [params, setParams] = useSearchParams()
  const [objetivos, setObjetivos] = useState<Objetivo[] | null>(null)
  const [caes, setCaes] = useState<Cao[]>([])
  const [filtro, setFiltro] = useState<EstadoObjetivo>('ativo')
  const [edicao, setEdicao] = useState<Rascunho | null>(() => {
    const novo = params.get('novo') as Area | null
    return novo ? { area: novo, cao_id: params.get('cao') } : null
  })
  const [erro, setErro] = useState<string | null>(null)

  function carregar() {
    supabase.from('objetivos').select('*').order('data_alvo', { nullsFirst: false }).order('criado_em').then(({ data, error }) => {
      if (error) setErro(traduzirErro(error))
      setObjetivos(data ?? [])
    })
  }
  useEffect(() => {
    carregar()
    supabase.from('caes').select('*').eq('ativo', true).order('criado_em').then(({ data }) => setCaes(data ?? []))
  }, [])

  async function mudarEstado(o: Objetivo, estado: EstadoObjetivo) {
    const { error } = await supabase.from('objetivos').update({ estado }).eq('id', o.id)
    if (error) return setErro(traduzirErro(error))
    carregar()
  }

  function fechar(mudou: boolean) {
    setEdicao(null)
    if (params.has('novo')) setParams({}, { replace: true })
    if (mudou) carregar()
  }

  const nomeCao = (id: string | null) => caes.find((c) => c.id === id)?.nome
  const lista = (objetivos ?? []).filter((o) => o.estado === filtro)

  return (
    <div className="pagina">
      <div className="cabecalho-pagina">
        <h1 className="titulo-pagina">Objetivos</h1>
        {!edicao && <button className="botao botao-agility" onClick={() => setEdicao({ area: 'agility' })}><IcMais tamanho={18} /> Novo objetivo</button>}
      </div>
      {edicao && <Formulario key={edicao.id ?? 'novo'} inicial={edicao} caes={caes} aoFechar={fechar} />}
      <div className="separadores" role="tablist">
        {(Object.keys(NOMES_ESTADO) as EstadoObjetivo[]).map((s) => (
          <button key={s} role="tab" aria-selected={filtro === s} className={filtro === s ? 'ativo' : ''} onClick={() => setFiltro(s)}>
            {NOMES_ESTADO[s]} <span className="contagem">{(objetivos ?? []).filter((o) => o.estado === s).length}</span>
          </button>
        ))}
      </div>
      <Erro mensagem={erro} />
      {!objetivos ? <Carregando /> : lista.length === 0 ? (
        <Vazio titulo={filtro === 'ativo' ? 'Ainda não tem objetivos ativos' : `Nenhum objetivo ${NOMES_ESTADO[filtro].toLowerCase()}`} texto={filtro === 'ativo' ? 'Defina o que quer alcançar no Agility, no Fitness ou no geral.' : undefined}
          acao={filtro === 'ativo' && !edicao ? <button className="botao botao-agility" onClick={() => setEdicao({ area: 'agility' })}><IcMais tamanho={18} /> Criar o primeiro objetivo</button> : undefined} />
      ) : (
        <ul className="lista-objetivos">
          {lista.map((o) => (
            <li key={o.id} className={`cartao objetivo borda-${COR_AREA[o.area]}`}>
              <div className="objetivo-corpo">
                <div className="objetivo-etiquetas">
                  <span className={`etiqueta fundo-${COR_AREA[o.area]}`}>{NOMES_AREA[o.area]}</span>
                  {o.cao_id && <span className="etiqueta">{nomeCao(o.cao_id) ?? 'Cão'}</span>}
                  {o.data_alvo && <span className="detalhe">até {formatarData(o.data_alvo)}</span>}
                </div>
                <strong>{o.titulo}</strong>
                {o.descricao && <p className="detalhe">{o.descricao}</p>}
              </div>
              <div className="objetivo-acoes">
                {o.estado === 'ativo' ? (
                  <>
                    <button className="botao pequeno botao-sucesso" onClick={() => mudarEstado(o, 'concluido')}>Concluído</button>
                    <button className="botao pequeno botao-secundario" onClick={() => mudarEstado(o, 'abandonado')}>Abandonar</button>
                  </>
                ) : (
                  <button className="botao pequeno botao-secundario" onClick={() => mudarEstado(o, 'ativo')}>Reativar</button>
                )}
                <button className="botao-icone" aria-label="Editar" onClick={() => { setEdicao(o); window.scrollTo({ top: 0, behavior: 'smooth' }) }}><IcEditar tamanho={18} /></button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
