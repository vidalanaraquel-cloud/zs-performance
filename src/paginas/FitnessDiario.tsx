import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useCaes } from '../lib/dados'
import { SELECAO_FITNESS, limparTitulo } from '../lib/fitness'
import { formatarData, hojeISO } from '../lib/datas'
import { descarregarCSV } from '../lib/exportar'
import { NOMES_ESTADO_TREINO, type Cao, type SessaoFitness } from '../lib/tipos'
import { Carregando, Erro, LinkBotao, Vazio, traduzirErro } from '../componentes/Comuns'
import { Estrelas } from '../componentes/Treinos'
import { FiltroCaes } from '../componentes/FiltroCaes'
import { DiaDiario, LinhaDiario, agruparPorDia, contagem, type LinhaAgrupada } from '../componentes/Diario'
import { IcMais, IcTransferir, IcVoltar } from '../componentes/Icones'

/** De "Treino 7.1 · Circuito total" tira o nível, o número e o tipo. */
function lerTitulo(s: SessaoFitness): { nivel: number | null; numero: string | null; tipo: string | null } {
  const m = /^Treino (\d+)\.(\d+)(?: · (.*))?$/.exec(limparTitulo(s.titulo) ?? '')
  return m ? { nivel: Number(m[1]), numero: `${m[1]}.${m[2]}`, tipo: m[3] ?? null } : { nivel: null, numero: null, tipo: null }
}

const exercicios = (s: SessaoFitness) => (s.sessao_fitness_linhas ?? []).filter((l) => !l.aquecimento).sort((a, b) => a.ordem - b.ordem).map((l) => l.nome)

/** "Nível 7 · 7.1", "Treino livre" ou o título guardado. */
function nomeTreino(s: SessaoFitness): string {
  if (s.categoria === 'tecnica') return 'Técnica (5 min)'
  const { nivel, numero } = lerTitulo(s)
  if (nivel != null) return `Nível ${nivel} · ${numero}`
  return limparTitulo(s.titulo) ?? 'Treino livre'
}

export default function FitnessDiario() {
  const [params, setParams] = useSearchParams()
  const caes = useCaes()
  const [sessoes, setSessoes] = useState<SessaoFitness[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  const f = {
    cao: params.get('cao') ?? '',
    nivel: params.get('nivel') ?? '',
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
    supabase.from('sessoes_fitness').select(SELECAO_FITNESS).neq('categoria', 'descanso').neq('estado', 'planeado')
      .order('data', { ascending: false }).order('criado_em', { ascending: false }).limit(2000)
      .then(({ data, error }) => {
        if (error) setErro(traduzirErro(error))
        setSessoes((data as SessaoFitness[]) ?? [])
      })
  }, [])

  const doCao = useMemo(() => (sessoes ?? []).filter((s) => !f.cao || s.cao_id === f.cao), [sessoes, f.cao])
  const niveis = useMemo(() => [...new Set((sessoes ?? []).map((s) => lerTitulo(s).nivel).filter((n): n is number => n != null))].sort((a, b) => a - b), [sessoes])
  const temLivre = (sessoes ?? []).some((s) => s.categoria === 'treino' && lerTitulo(s).nivel == null)

  const lista = useMemo(() => {
    const q = f.texto.trim().toLowerCase()
    return doCao.filter((s) => {
      const nivel = lerTitulo(s).nivel
      if (f.nivel === 'livre' && nivel != null) return false
      if (f.nivel && f.nivel !== 'livre' && String(nivel) !== f.nivel) return false
      if (f.de && s.data < f.de) return false
      if (f.ate && s.data > f.ate) return false
      if (!f.cancelados && s.estado === 'cancelado') return false
      if (q) {
        const tudo = [s.titulo, s.como_correu, s.nota, s.motivo, ...exercicios(s)].join(' ').toLowerCase()
        if (!tudo.includes(q)) return false
      }
      return true
    })
  }, [doCao, f.nivel, f.de, f.ate, f.texto, f.cancelados])

  // Os dois cães fizeram o mesmo treino no mesmo dia, com as mesmas estrelas → uma só linha.
  const dias = useMemo(() => {
    const d = agruparPorDia(lista, (s) => s.estado === 'realizado'
      ? `${s.modelo_id ?? `livre:${exercicios(s).join('|')}`}|${s.estrelas ?? ''}` : null)
    for (const [, linhas] of d) linhas.sort((a, b) => (a.item.estado === 'cancelado' ? 1 : 0) - (b.item.estado === 'cancelado' ? 1 : 0))
    return d
  }, [lista])

  const maisAtivos = [f.nivel, f.de, f.ate, f.texto, f.cancelados].filter(Boolean).length
  const temFiltros = Boolean(f.cao) || maisAtivos > 0
  const nCancelados = doCao.filter((s) => s.estado === 'cancelado').length
  const nFeitos = lista.filter((s) => s.estado === 'realizado').length

  function exportar() {
    descarregarCSV(`fitness-${hojeISO()}.csv`,
      ['Data', 'Cão', 'Treino', 'Tipo', 'Estado', 'Exercícios', 'Repetições', 'Séries', 'Estrelas', 'Como correu', 'Notas', 'Motivo'],
      lista.map((s) => [
        formatarData(s.data), caes?.find((c) => c.id === s.cao_id)?.nome, nomeTreino(s), lerTitulo(s).tipo, NOMES_ESTADO_TREINO[s.estado],
        exercicios(s).join(' | '),
        (s.sessao_fitness_linhas ?? []).filter((l) => !l.aquecimento && l.repeticoes != null).sort((a, b) => a.ordem - b.ordem).map((l) => `${l.nome}: ${l.repeticoes}`).join(' | '),
        s.series, s.estrelas, s.como_correu, s.nota, s.motivo,
      ]))
  }

  return (
    <div className="pagina">
      <Link to="/fitness" className="voltar"><IcVoltar tamanho={18} /> Fitness</Link>
      <div className="cabecalho-pagina">
        <h1 className="titulo-pagina cor-texto-fitness">Diário de Fitness</h1>
        <div className="acoes">
          <LinkBotao para={`/fitness/sessao/nova?data=${hojeISO()}&estado=realizado${f.cao ? `&cao=${f.cao}` : ''}`} cor="fitness"><IcMais tamanho={18} /> Registar</LinkBotao>
        </div>
      </div>

      {caes && <FiltroCaes caes={caes} atual={f.cao} aoMudar={(id) => filtrar('cao', id)} cor="fitness" />}

      <details className="mais-filtros" open={maisAtivos > 0 || undefined}>
        <summary>Mais filtros{maisAtivos > 0 ? ` (${maisAtivos})` : ''}</summary>
        <div className="filtros">
          <label>De
            <input type="date" value={f.de} onChange={(e) => filtrar('de', e.target.value)} />
          </label>
          <label>Até
            <input type="date" value={f.ate} onChange={(e) => filtrar('ate', e.target.value)} />
          </label>
          {(niveis.length > 0 || temLivre || f.nivel) && (
            <label>Nível
              <select value={f.nivel} onChange={(e) => filtrar('nivel', e.target.value)}>
                <option value="">Todos</option>
                {niveis.map((n) => <option key={n} value={String(n)}>Nível {n}</option>)}
                <option value="livre">Treino livre</option>
              </select>
            </label>
          )}
          <label className="filtro-texto">Procurar nas notas e exercícios
            <input type="search" value={f.texto} onChange={(e) => filtrar('q', e.target.value)} placeholder="Ex.: prancha, cansado, equilíbrio…" />
          </label>
          <label className="caixa"><input type="checkbox" checked={f.cancelados} onChange={(e) => filtrar('cancelados', e.target.checked ? '1' : '')} /> Mostrar os cancelados</label>
          <div className="acoes">
            {lista.length > 0 && <button className="botao botao-secundario pequeno" onClick={exportar}><IcTransferir tamanho={16} /> Exportar para Excel</button>}
            {temFiltros && <button className="link" onClick={() => setParams({}, { replace: true })}>Limpar filtros</button>}
          </div>
        </div>
      </details>

      <Erro mensagem={erro} />
      {!sessoes || !caes ? <Carregando /> : sessoes.length === 0 ? (
        <Vazio titulo="Ainda não há treinos de fitness" texto="Registe o primeiro em Registar." />
      ) : lista.length === 0 ? <Vazio titulo="Nada com estes filtros" /> : (
        <>
          <p className="resumo-diario">{contagem(nFeitos, 'treino de fitness', 'treinos de fitness')}</p>
          {dias.map(([data, linhas]) => (
            <DiaDiario key={data} data={data}>
              {linhas.map((l) => <LinhaFitness key={l.item.id} l={l} caes={caes} />)}
            </DiaDiario>
          ))}
          {!f.cancelados && nCancelados > 0 && (
            <button type="button" className="link ver-cancelados" onClick={() => filtrar('cancelados', '1')}>{nCancelados === 1 ? 'Ver também o cancelado' : `Ver também os ${nCancelados} cancelados`}</button>
          )}
        </>
      )}
    </div>
  )
}

function LinhaFitness({ l, caes }: { l: LinhaAgrupada<SessaoFitness>; caes: Cao[] }) {
  const s = l.item
  const cancelado = s.estado === 'cancelado'
  const { nivel, tipo } = lerTitulo(s)
  const livre = s.categoria === 'treino' && nivel == null
  const exs = exercicios(s)
  return (
    <LinhaDiario para={`/fitness/sessao/${s.id}`} caoIds={l.caes} caes={caes} classe="cat-fitness" cancelado={cancelado}
      etiqueta="Fitness" classeEtiqueta="etiqueta-fitness"
      texto={<>
        {nomeTreino(s)}
        {!cancelado && tipo && <span className="detalhe"> · {tipo}</span>}
        {!cancelado && livre && exs.length > 0 && <span className="detalhe"> · {exs.join(', ')}</span>}
        {cancelado && s.motivo && <span className="detalhe"> — {s.motivo}</span>}
      </>}
      fim={<Estrelas valor={s.estrelas} tamanho={15} />} />
  )
}
