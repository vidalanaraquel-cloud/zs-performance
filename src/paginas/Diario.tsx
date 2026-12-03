import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { SELECAO_TREINO, useCaes, useCompetencias } from '../lib/dados'
import { formatarData, hojeISO } from '../lib/datas'
import { descarregarCSV } from '../lib/exportar'
import { NOMES_ESTADO_TREINO, type EstadoTreino, type Treino } from '../lib/tipos'
import { Carregando, Erro, LinkBotao, Vazio, traduzirErro } from '../componentes/Comuns'
import { ResumoTreino } from '../componentes/Treinos'
import { IcMais, IcTransferir, IcVoltar } from '../componentes/Icones'

export default function Diario() {
  const [params, setParams] = useSearchParams()
  const caes = useCaes()
  const competencias = useCompetencias()
  const [treinos, setTreinos] = useState<Treino[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  const f = {
    cao: params.get('cao') ?? '',
    estado: params.get('estado') ?? '',
    comp: params.get('comp') ?? '',
    estrelas: Number(params.get('estrelas') ?? 0),
    de: params.get('de') ?? '',
    ate: params.get('ate') ?? '',
    texto: params.get('q') ?? '',
  }
  function filtrar(chave: string, valor: string) {
    const p = new URLSearchParams(params)
    if (valor) p.set(chave, valor); else p.delete(chave)
    setParams(p, { replace: true })
  }

  useEffect(() => {
    supabase.from('treinos_agility').select(SELECAO_TREINO).order('data', { ascending: false }).order('criado_em', { ascending: false }).limit(2000)
      .then(({ data, error }) => {
        if (error) setErro(traduzirErro(error))
        setTreinos((data as Treino[]) ?? [])
      })
  }, [])

  const lista = useMemo(() => {
    const q = f.texto.trim().toLowerCase()
    return (treinos ?? []).filter((t) => {
      if (f.cao && t.cao_id !== f.cao) return false
      if (f.estado && t.estado !== f.estado) return false
      if (f.de && t.data < f.de) return false
      if (f.ate && t.data > f.ate) return false
      if (f.comp && !(t.treino_competencias ?? []).some((c) => c.competencia_id === f.comp)) return false
      if (f.estrelas) {
        // Com uma competência escolhida, conta a estrela dessa competência; senão, a global.
        const e = f.comp ? t.treino_competencias?.find((c) => c.competencia_id === f.comp)?.estrelas : t.estrelas
        if (!e || e < f.estrelas) return false
      }
      if (q) {
        const tudo = [t.tipo, t.objetivo_sessao, t.exercicios_planeados, t.exercicios_realizados, t.correu_bem, t.correu_menos_bem, t.dificuldades, t.observacoes, t.proxima_sessao, ...(t.treino_competencias ?? []).map((c) => c.nota)].join(' ').toLowerCase()
        if (!tudo.includes(q)) return false
      }
      return true
    })
  }, [treinos, f.cao, f.estado, f.comp, f.estrelas, f.de, f.ate, f.texto])

  const temFiltros = Boolean(f.cao || f.estado || f.comp || f.estrelas || f.de || f.ate || f.texto)
  const nomeComp = (id: string) => competencias.find((c) => c.id === id)?.nome ?? ''
  const cao = caes?.find((c) => c.id === f.cao)
  const realizados = lista.filter((t) => t.estado === 'realizado')
  const comEstrelas = realizados.filter((t) => t.estrelas)
  const media = comEstrelas.length ? comEstrelas.reduce((s, t) => s + (t.estrelas ?? 0), 0) / comEstrelas.length : null
  const minutos = realizados.reduce((s, t) => s + (t.duracao_min ?? 0), 0)

  function exportar() {
    descarregarCSV(`treinos-agility-${hojeISO()}.csv`,
      ['Data', 'Cão', 'Estado', 'Tipo', 'Objetivo da sessão', 'Competências', 'Estrelas por competência', 'Exercícios planeados', 'Exercícios realizados', 'Duração (min)', 'Estrelas', 'Correu bem', 'Correu menos bem', 'Dificuldades', 'Observações', 'A trabalhar a seguir'],
      lista.map((t) => [
        formatarData(t.data), caes?.find((c) => c.id === t.cao_id)?.nome, NOMES_ESTADO_TREINO[t.estado], t.tipo, t.objetivo_sessao,
        (t.treino_competencias ?? []).map((c) => nomeComp(c.competencia_id)).join(', '),
        (t.treino_competencias ?? []).filter((c) => c.estrelas).map((c) => `${nomeComp(c.competencia_id)}: ${c.estrelas}`).join(', '),
        t.exercicios_planeados, t.exercicios_realizados, t.duracao_min, t.estrelas, t.correu_bem, t.correu_menos_bem, t.dificuldades, t.observacoes, t.proxima_sessao,
      ]))
  }

  return (
    <div className="pagina">
      <Link to={cao ? `/agility/${cao.id}` : '/agility'} className="voltar"><IcVoltar tamanho={18} /> {cao ? cao.nome : 'Agility'}</Link>
      <div className="cabecalho-pagina">
        <h1 className="titulo-pagina cor-texto-agility">Diário de treinos</h1>
        <div className="acoes">
          {lista.length > 0 && <button className="botao botao-secundario" onClick={exportar}><IcTransferir tamanho={18} /> Exportar para Excel</button>}
          <LinkBotao para={`/agility/treino/novo?estado=realizado${f.cao ? `&cao=${f.cao}` : ''}`}><IcMais tamanho={18} /> Registar treino</LinkBotao>
        </div>
      </div>

      <section className="cartao filtros">
        <label>Cão
          <select value={f.cao} onChange={(e) => filtrar('cao', e.target.value)}>
            <option value="">Todos</option>
            {(caes ?? []).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </label>
        <label>Estado
          <select value={f.estado} onChange={(e) => filtrar('estado', e.target.value)}>
            <option value="">Todos</option>
            {(Object.keys(NOMES_ESTADO_TREINO) as EstadoTreino[]).map((s) => <option key={s} value={s}>{NOMES_ESTADO_TREINO[s]}</option>)}
          </select>
        </label>
        <label>Competência
          <select value={f.comp} onChange={(e) => filtrar('comp', e.target.value)}>
            <option value="">Todas</option>
            {competencias.map((c) => <option key={c.id} value={c.id}>{c.pai_id ? `\u00a0\u00a0\u00a0– ${c.nome}` : c.nome}</option>)}
          </select>
        </label>
        <label>Estrelas
          <select value={f.estrelas || ''} onChange={(e) => filtrar('estrelas', e.target.value)}>
            <option value="">Qualquer</option>
            {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n === 5 ? '5 estrelas' : `${n} ou mais`}</option>)}
          </select>
        </label>
        <label>De
          <input type="date" value={f.de} onChange={(e) => filtrar('de', e.target.value)} />
        </label>
        <label>Até
          <input type="date" value={f.ate} onChange={(e) => filtrar('ate', e.target.value)} />
        </label>
        <label className="filtro-texto">Procurar nas notas
          <input type="search" value={f.texto} onChange={(e) => filtrar('q', e.target.value)} placeholder="Ex.: contacto, recusa, motivação…" />
        </label>
        {temFiltros && <button className="link limpar" onClick={() => setParams({}, { replace: true })}>Limpar filtros</button>}
      </section>

      <Erro mensagem={erro} />
      {!treinos || !caes ? <Carregando /> : treinos.length === 0 ? (
        <Vazio titulo="Ainda não há treinos" texto="Planeie a semana na página de cada cão, ou registe já um treino feito."
          acao={<LinkBotao para="/agility/treino/novo?estado=realizado"><IcMais tamanho={18} /> Registar treino</LinkBotao>} />
      ) : (
        <>
          <div className="contadores">
            <span><strong>{lista.length}</strong> {lista.length === 1 ? 'treino' : 'treinos'}</span>
            <span><strong>{realizados.length}</strong> realizados</span>
            {media !== null && <span>média <strong>{media.toFixed(1).replace('.', ',')}</strong> ★</span>}
            {minutos > 0 && <span><strong>{minutos}</strong> min de treino</span>}
          </div>
          {lista.length === 0 ? <Vazio titulo="Nenhum treino com estes filtros" /> : (
            <div className="lista-treinos">
              {lista.map((t) => <ResumoTreino key={t.id} t={t} cao={caes.find((c) => c.id === t.cao_id)} competencias={competencias} mostrarCao={!f.cao} />)}
            </div>
          )}
        </>
      )}
    </div>
  )
}
