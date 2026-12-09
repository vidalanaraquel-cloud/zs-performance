import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { SELECAO_TREINO, nomeCaminho, nomeCurto, pontas, useCaes, useCompetencias } from '../lib/dados'
import { dataCurta, formatarData, hojeISO } from '../lib/datas'
import { descarregarCSV } from '../lib/exportar'
import { NOMES_CATEGORIA, NOMES_ESTADO_TREINO, type Cao, type Competencia, type Treino } from '../lib/tipos'
import { Carregando, Erro, LinkBotao, Vazio, traduzirErro } from '../componentes/Comuns'
import { Estrelas } from '../componentes/Treinos'
import { FiltroCaes } from '../componentes/FiltroCaes'
import { IcMais, IcTransferir, IcVoltar } from '../componentes/Icones'

export default function Diario() {
  const [params, setParams] = useSearchParams()
  const caes = useCaes()
  const competencias = useCompetencias()
  const [treinos, setTreinos] = useState<Treino[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  const f = {
    cao: params.get('cao') ?? '',
    cat: params.get('cat') ?? '',
    treinador: params.get('treinador') ?? '',
    de: params.get('de') ?? '',
    ate: params.get('ate') ?? '',
    texto: params.get('q') ?? '',
    cancelados: params.get('cancelados') === '1',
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
      if (f.cat && (t.categoria ?? 'treino') !== f.cat) return false
      if (f.treinador === '*' && !t.treinador) return false
      if (f.treinador && f.treinador !== '*' && (t.treinador ?? '').trim().toLowerCase() !== f.treinador.toLowerCase()) return false
      if (f.de && t.data < f.de) return false
      if (f.ate && t.data > f.ate) return false
      if (!f.cancelados && t.estado === 'cancelado') return false
      if (t.estado === 'planeado') return false
      if (q) {
        const tudo = [t.treinador, t.tipo, t.objetivo_sessao, t.exercicios_planeados, t.exercicios_realizados, t.correu_bem, t.correu_menos_bem, t.dificuldades, t.observacoes, t.proxima_sessao, ...(t.treino_competencias ?? []).map((c) => c.nota)].join(' ').toLowerCase()
        if (!tudo.includes(q)) return false
      }
      return true
    })
  }, [treinos, f.cao, f.cat, f.treinador, f.de, f.ate, f.texto, f.cancelados])

  const temFiltros = Boolean(f.cao || f.cat || f.treinador || f.de || f.ate || f.texto || f.cancelados)
  const maisAtivos = [f.treinador, f.de, f.ate, f.texto, f.cancelados].filter(Boolean).length
  const maisAberto = maisAtivos > 0
  const dias = useMemo(() => agruparDias(lista), [lista])
  const nCancelados = (treinos ?? []).filter((t) => t.estado === 'cancelado' && (!f.cao || t.cao_id === f.cao) && (!f.cat || (t.categoria ?? 'treino') === f.cat)).length
  const nomeComp = (id: string) => competencias.find((c) => c.id === id)?.nome ?? ''
  const cao = caes?.find((c) => c.id === f.cao)
  const treinadores = [...new Set((treinos ?? []).map((t) => t.treinador?.trim()).filter((n): n is string => Boolean(n)))].sort((a, b) => a.localeCompare(b, 'pt'))
  const realizados = lista.filter((t) => t.estado === 'realizado')
  const nTreinos = realizados.filter((t) => (t.categoria ?? 'treino') === 'treino').length
  const km = realizados.filter((t) => t.categoria === 'trilho').reduce((s, t) => s + Number(t.km ?? 0), 0)
  const descansos = realizados.filter((t) => t.categoria === 'descanso').length

  function exportar() {
    descarregarCSV(`treinos-agility-${hojeISO()}.csv`,
      ['Data', 'Cão', 'O que é', 'Com treinador', 'Estado', 'Tipo', 'Objetivo da sessão', 'Escolhas', 'Notas das escolhas', 'Estrelas por escolha', 'Km', 'Nadou', 'Exercícios realizados', 'Duração (min)', 'Estrelas', 'Correu bem', 'Correu menos bem', 'Dificuldades', 'Observações', 'A trabalhar a seguir'],
      lista.map((t) => {
        const tcs = t.treino_competencias ?? []
        return [
          formatarData(t.data), caes?.find((c) => c.id === t.cao_id)?.nome, NOMES_CATEGORIA[t.categoria ?? 'treino'], t.treinador ?? '', t.categoria === 'descanso' ? '' : NOMES_ESTADO_TREINO[t.estado], t.tipo, t.objetivo_sessao,
          pontas(competencias, tcs.map((c) => c.competencia_id)).map((id) => nomeCaminho(competencias, id)).join(' | '),
          tcs.filter((c) => c.nota).map((c) => `${nomeComp(c.competencia_id)}: ${c.nota}`).join(' | '),
          tcs.filter((c) => c.estrelas).map((c) => `${nomeCaminho(competencias, c.competencia_id)}: ${c.estrelas}`).join(' | '),
          t.km != null ? String(t.km).replace('.', ',') : '', t.categoria === 'trilho' ? (t.nadou ? 'Sim' : 'Não') : '',
          t.exercicios_realizados, t.duracao_min, t.estrelas, t.correu_bem, t.correu_menos_bem, t.dificuldades, t.observacoes, t.proxima_sessao,
        ]
      }))
  }

  return (
    <div className="pagina">
      <Link to={cao ? `/agility/${cao.id}` : '/agility'} className="voltar"><IcVoltar tamanho={18} /> {cao ? cao.nome : 'Agility'}</Link>
      <div className="cabecalho-pagina">
        <h1 className="titulo-pagina cor-texto-agility">Diário</h1>
        <div className="acoes">
          <LinkBotao para={`/agility/treino/novo?estado=realizado${f.cao ? `&cao=${f.cao}` : ''}`}><IcMais tamanho={18} /> Registar</LinkBotao>
        </div>
      </div>

      {caes && <FiltroCaes caes={caes} atual={f.cao} aoMudar={(id) => filtrar('cao', id)} />}
      <div className="chips filtro-tipo" role="radiogroup" aria-label="O que mostrar">
        {([['', 'Tudo'], ['treino', 'Treinos'], ['trilho', 'Trilhos'], ['descanso', 'Descansos']] as const).map(([v, n]) => (
          <button key={v} type="button" role="radio" aria-checked={f.cat === v} className={`chip ${f.cat === v ? 'ativo' : ''}`} onClick={() => filtrar('cat', v)}>{n}</button>
        ))}
      </div>

      <details className="mais-filtros" open={maisAberto || undefined}>
        <summary>Mais filtros{maisAtivos > 0 ? ` (${maisAtivos})` : ''}</summary>
        <div className="filtros">
          <label>De
            <input type="date" value={f.de} onChange={(e) => filtrar('de', e.target.value)} />
          </label>
          <label>Até
            <input type="date" value={f.ate} onChange={(e) => filtrar('ate', e.target.value)} />
          </label>
          {(treinadores.length > 0 || f.treinador) && (
            <label>Com treinador
              <select value={f.treinador} onChange={(e) => filtrar('treinador', e.target.value)}>
                <option value="">Todos os treinos</option>
                <option value="*">Só com treinador</option>
                {treinadores.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
          )}
          <label className="filtro-texto">Procurar nas notas
            <input type="search" value={f.texto} onChange={(e) => filtrar('q', e.target.value)} placeholder="Ex.: contacto, recusa, motivação…" />
          </label>
          <label className="caixa"><input type="checkbox" checked={f.cancelados} onChange={(e) => filtrar('cancelados', e.target.checked ? '1' : '')} /> Mostrar os cancelados</label>
          <div className="acoes">
            {lista.length > 0 && <button className="botao botao-secundario pequeno" onClick={exportar}><IcTransferir tamanho={16} /> Exportar para Excel</button>}
            {temFiltros && <button className="link" onClick={() => setParams({}, { replace: true })}>Limpar filtros</button>}
          </div>
        </div>
      </details>

      <Erro mensagem={erro} />
      {!treinos || !caes ? <Carregando /> : treinos.length === 0 ? (
        <Vazio titulo="Ainda não há treinos" texto="Registe o primeiro em Registar."
          acao={<LinkBotao para="/agility/treino/novo?estado=realizado"><IcMais tamanho={18} /> Registar</LinkBotao>} />
      ) : lista.length === 0 ? <Vazio titulo="Nada com estes filtros" /> : (
        <>
          <p className="resumo-diario">
            {[contagem(nTreinos, 'treino', 'treinos'), km > 0 ? `${String(Math.round(km * 10) / 10).replace('.', ',')} km de trilho` : null, descansos > 0 ? contagem(descansos, 'descanso', 'descansos') : null].filter(Boolean).join(' · ')}
          </p>
          {dias.map(([data, linhas]) => (
            <section key={data} className="diario-dia">
              <h3>{data === hojeISO() ? 'Hoje' : dataCurta(data)}</h3>
              <div className="cartao diario-linhas">
                {linhas.map((l) => <LinhaDiario key={l.t.id} l={l} caes={caes} competencias={competencias} />)}
              </div>
            </section>
          ))}
          {!f.cancelados && nCancelados > 0 && (
            <button type="button" className="link ver-cancelados" onClick={() => filtrar('cancelados', '1')}>Ver também os {nCancelados} cancelados</button>
          )}
        </>
      )}
    </div>
  )
}

type Linha = { t: Treino; caes: string[] }

function contagem(n: number, um: string, varios: string) { return `${n} ${n === 1 ? um : varios}` }

/** Junta no mesmo dia os descansos e trilhos iguais dos dois cães numa só linha. */
function agruparDias(lista: Treino[]): [string, Linha[]][] {
  const mapa = new Map<string, Linha[]>()
  for (const t of lista) {
    const linhas = mapa.get(t.data) ?? []
    const igual = (t.categoria === 'descanso' || t.categoria === 'trilho') && t.estado === 'realizado'
      ? linhas.find((l) => l.t.categoria === t.categoria && l.t.estado === 'realizado' && Number(l.t.km ?? 0) === Number(t.km ?? 0) && Boolean(l.t.nadou) === Boolean(t.nadou) && !l.caes.includes(t.cao_id))
      : undefined
    if (igual) igual.caes.push(t.cao_id)
    else linhas.push({ t, caes: [t.cao_id] })
    mapa.set(t.data, linhas)
  }
  const ordem = { treino: 0, trilho: 1, descanso: 2 } as Record<string, number>
  for (const linhas of mapa.values()) linhas.sort((a, b) => (a.t.estado === 'cancelado' ? 1 : 0) - (b.t.estado === 'cancelado' ? 1 : 0) || ordem[a.t.categoria ?? 'treino'] - ordem[b.t.categoria ?? 'treino'])
  return [...mapa.entries()]
}

function LinhaDiario({ l, caes, competencias }: { l: Linha; caes: Cao[]; competencias: Competencia[] }) {
  const { t } = l
  const cat = t.categoria ?? 'treino'
  const nomes = l.caes.map((id) => caes.find((c) => c.id === id)).filter((c): c is Cao => Boolean(c))
  const exercicios = pontas(competencias, (t.treino_competencias ?? []).map((c) => c.competencia_id)).map((id) => nomeCurto(competencias, id)).filter(Boolean)
  const cancelado = t.estado === 'cancelado'
  return (
    <Link to={`/agility/treino/${t.id}`} className={`linha-diario cat-${cat} ${cancelado ? 'cancelada' : ''}`}>
      <span className="linha-caes">
        {nomes.map((c, i) => <span key={c.id}>{i > 0 && <span className="detalhe"> e </span>}<strong style={{ color: c.cor_calendario }}>{c.nome}</strong></span>)}
      </span>
      <span className={`etiqueta etiqueta-${cat}`}>{cancelado ? 'Cancelado' : NOMES_CATEGORIA[cat]}</span>
      <span className="linha-texto">
        {cat === 'trilho' && [t.km != null ? `${String(t.km).replace('.', ',')} km` : null, t.nadou ? 'nadou' : null].filter(Boolean).join(' · ')}
        {cat === 'treino' && (exercicios.length > 0 ? exercicios.join(' · ') : t.tipo)}
        {cancelado && t.observacoes && <span className="detalhe"> — {t.observacoes}</span>}
        {t.treinador && <span className="detalhe"> · com {t.treinador}</span>}
      </span>
      {!cancelado && <Estrelas valor={t.estrelas} tamanho={15} />}
    </Link>
  )
}
