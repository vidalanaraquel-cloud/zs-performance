import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useCaes } from '../lib/dados'
import { hojeISO } from '../lib/datas'
import type { Competicao } from '../lib/tipos'
import { Carregando, Erro, LinkBotao, Vazio, traduzirErro } from '../componentes/Comuns'
import { ResumoCompeticao, SELECAO_COMPETICAO, penalizacao } from '../componentes/Competicoes'
import { IcMais, IcVoltar } from '../componentes/Icones'

export default function Competicoes() {
  const [params, setParams] = useSearchParams()
  const filtroCao = params.get('cao') ?? ''
  const caes = useCaes()
  const [provas, setProvas] = useState<Competicao[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const hoje = hojeISO()

  useEffect(() => {
    supabase.from('competicoes').select(SELECAO_COMPETICAO).order('data', { ascending: false }).limit(2000).then(({ data, error }) => {
      if (error) setErro(traduzirErro(error))
      setProvas((data as Competicao[]) ?? [])
    })
  }, [])

  const lista = useMemo(() => (provas ?? []).filter((p) => !filtroCao || p.cao_id === filtroCao), [provas, filtroCao])
  const proximas = lista.filter((p) => p.estado === 'inscrita' && p.data >= hoje).sort((a, b) => a.data.localeCompare(b.data))
  // Provas que estavam marcadas e já passaram: falta dizer como correu
  const porRegistar = lista.filter((p) => p.estado === 'inscrita' && p.data < hoje).sort((a, b) => a.data.localeCompare(b.data))
  const anteriores = lista.filter((p) => !proximas.includes(p) && !porRegistar.includes(p))

  // Pequeno balanço do ano (base para a etapa Evolução)
  const ano = hoje.slice(0, 4)
  const doAno = lista.filter((p) => p.estado === 'realizada' && p.data.startsWith(ano))
  const mangas = doAno.flatMap((p) => p.competicao_mangas ?? [])
  const limpas = mangas.filter((m) => !m.eliminado && penalizacao(m) === 0).length
  const excelentes = mangas.filter((m) => m.qualificacao === 'excelente').length
  const eliminados = mangas.filter((m) => m.eliminado).length
  const caoDe = (id: string) => caes?.find((c) => c.id === id)
  const novaLigacao = `/agility/competicao/nova${filtroCao ? `?cao=${filtroCao}` : ''}`

  return (
    <div className="pagina">
      <Link to={filtroCao ? `/agility/${filtroCao}` : '/agility'} className="voltar"><IcVoltar tamanho={18} /> {filtroCao ? caoDe(filtroCao)?.nome ?? 'Agility' : 'Agility'}</Link>
      <div className="cabecalho-pagina">
        <h1 className="titulo-pagina cor-texto-agility">Competições</h1>
        <div className="acoes">
          <LinkBotao para={novaLigacao}><IcMais tamanho={18} /> Nova prova</LinkBotao>
        </div>
      </div>

      {caes && caes.length > 1 && (
        <div className="chips filtros-caes">
          <button type="button" className={`chip ${!filtroCao ? 'ativo' : ''}`} onClick={() => setParams({}, { replace: true })}>Todos</button>
          {caes.map((c) => (
            <button type="button" key={c.id} className={`chip ${filtroCao === c.id ? 'ativo' : ''}`} onClick={() => setParams({ cao: c.id }, { replace: true })}>{c.nome}</button>
          ))}
        </div>
      )}

      <Erro mensagem={erro} />
      {!provas ? <Carregando /> : (
        <>
          {doAno.length > 0 && (
            <section className="cartao">
              <h2>Em {ano}</h2>
              <div className="contadores">
                <span><strong>{doAno.length}</strong> {doAno.length === 1 ? 'prova' : 'provas'}</span>
                <span><strong>{mangas.length}</strong> {mangas.length === 1 ? 'manga' : 'mangas'}</span>
                <span><strong>{limpas}</strong> {limpas === 1 ? 'limpa' : 'limpas'}</span>
                <span><strong>{excelentes}</strong> {excelentes === 1 ? 'Excelente' : 'Excelentes'}</span>
                <span><strong>{eliminados}</strong> {eliminados === 1 ? 'eliminação' : 'eliminações'}</span>
              </div>
            </section>
          )}

          {porRegistar.length > 0 && (
            <section className="secao">
              <h2>Por registar</h2>
              <p className="detalhe">Toque na prova para dizer se foi Realizada, Cancelada ou se não foi.</p>
              <div className="lista-treinos">{porRegistar.map((p) => <ResumoCompeticao key={p.id} c={p} cao={caoDe(p.cao_id)} mostrarCao={!filtroCao} />)}</div>
            </section>
          )}

          <section className="secao">
            <h2>Próximas provas</h2>
            {proximas.length === 0 ? <Vazio titulo="Sem provas marcadas" texto="Marque as próximas provas para as ver no Início e na semana do cão." acao={<LinkBotao para={novaLigacao}><IcMais tamanho={18} /> Marcar prova</LinkBotao>} /> : (
              <div className="lista-treinos">{proximas.map((p) => <ResumoCompeticao key={p.id} c={p} cao={caoDe(p.cao_id)} mostrarCao={!filtroCao} />)}</div>
            )}
          </section>

          <section className="secao">
            <h2>Provas anteriores</h2>
            {anteriores.length === 0 ? <Vazio titulo="Ainda sem provas registadas" /> : (
              <div className="lista-treinos">{anteriores.map((p) => <ResumoCompeticao key={p.id} c={p} cao={caoDe(p.cao_id)} mostrarCao={!filtroCao} />)}</div>
            )}
          </section>
        </>
      )}
    </div>
  )
}
