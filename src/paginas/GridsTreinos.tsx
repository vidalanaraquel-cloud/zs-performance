import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useCaes } from '../lib/dados'
import { agruparGrids, nomeCurtoGrid, useGrids } from '../lib/grids'
import type { TreinoGrid } from '../lib/gridsTreinos'
import { formatarData, hojeISO } from '../lib/datas'
import { Carregando, Erro, LinkBotao, Vazio, traduzirErro } from '../componentes/Comuns'
import { IcDiario } from '../componentes/Icones'
import { SeparadoresAgility } from '../componentes/SeparadoresAgility'
import { FiltroCaes, useFiltroCao } from '../componentes/FiltroCaes'
import { agruparDiasGrids } from '../componentes/LinhasDiario'
import { PlanoHojeGrids, ResumoGrid, cancelarPlano } from '../componentes/GridsTreinos'

/** Agility › Grids: registar e planear treinos de Grids, ver os últimos e os exercícios. */
export default function GridsTreinos() {
  const caes = useCaes(true)
  const exercicios = useGrids()
  const [filtro, setFiltro] = useFiltroCao()
  const [treinos, setTreinos] = useState<TreinoGrid[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [quantos, setQuantos] = useState(10)
  const hoje = hojeISO()

  useEffect(() => {
    supabase.from('treinos_grids').select('*').order('data', { ascending: false }).order('criado_em', { ascending: false }).limit(3000)
      .then(({ data, error }) => { if (error) setErro(traduzirErro(error)); setTreinos((data as TreinoGrid[]) ?? []) })
  }, [])

  const caoDe = (id: string) => caes?.find((c) => c.id === id)
  const lista = (treinos ?? []).filter((t) => !filtro || t.cao_id === filtro)
  const planeados = lista.filter((t) => t.estado === 'planeado').sort((a, b) => a.data.localeCompare(b.data))
  // O mesmo treino dos dois cães no mesmo dia é um só cartão, como no Calendário
  const feitos = agruparDiasGrids(lista.filter((t) => t.estado !== 'planeado')).flatMap(([, linhas]) => linhas)
  const q = filtro ? `&cao=${filtro}&so=1` : ''
  const mostrarCao = !filtro && (caes?.length ?? 0) > 1

  // Por exercício: quantas vezes cada cão fez e quando foi a última
  const contagem = (exId: string, caoId: string) => (treinos ?? []).filter((t) => t.exercicio_id === exId && t.cao_id === caoId && t.estado === 'realizado').length
  const ultimo = (exId: string) => (treinos ?? []).find((t) => t.exercicio_id === exId && t.estado === 'realizado' && (!filtro || t.cao_id === filtro))?.data

  return (
    <div className="pagina estreita tema-grids">
      <div className="cabecalho-pagina">
        <h1 className="titulo-pagina titulo-agility">Agility</h1>
      </div>
      <SeparadoresAgility atual="grids" cao={filtro} />
      {caes && <FiltroCaes caes={caes} atual={filtro} aoMudar={setFiltro} />}
      <Erro mensagem={erro} />

      <div className="grids-registar">
        <LinkBotao para={`/agility/grids/novo?data=${hoje}&estado=realizado${q}`}>Registar hoje</LinkBotao>
        <Link to={`/agility/grids/novo?data=${hoje}&estado=planeado${q}`} className="botao botao-secundario">Planear</Link>
      </div>
      <div className="fichas-grids-botao">
        <Link to="/agility/grids/fichas" className="botao botao-secundario"><IcDiario tamanho={18} /> Fichas dos exercícios</Link>
      </div>

      {!treinos || !caes ? <Carregando /> : (
        <>
          {planeados.length > 0 && (
            <section className="secao">
              <h2>Planeados</h2>
              <div className="lista-treinos">
                {planeados.map((t) => t.data === hoje
                  ? <PlanoHojeGrids key={t.id} t={t} exercicios={exercicios} cao={mostrarCao ? caoDe(t.cao_id) : undefined} aoCancelar={async (m, texto) => {
                      if (await cancelarPlano('treinos_grids', t.id, m, texto)) setTreinos((l) => (l ?? []).map((x) => (x.id === t.id ? { ...x, estado: 'cancelado' } : x)))
                    }} />
                  : <ResumoGrid key={t.id} t={t} exercicios={exercicios} cao={caoDe(t.cao_id)} mostrarCao={mostrarCao} />)}
              </div>
            </section>
          )}

          {feitos.length > 0 && (
          <section className="secao">
            <h2>Últimos treinos de Grids</h2>
            {(
              <div className="lista-treinos">
                {feitos.slice(0, quantos).map(({ item: t, caes: ids }) => <ResumoGrid key={t.id} t={t} exercicios={exercicios} cao={caoDe(t.cao_id)} juntos={caes.filter((c) => ids.includes(c.id))} mostrarCao={mostrarCao} />)}
                {feitos.length > quantos && <button type="button" className="botao botao-secundario" onClick={() => setQuantos(quantos + 20)}>Ver mais</button>}
              </div>
            )}
          </section>
          )}
        </>
      )}

      <section className="secao">
        <div className="cabecalho-secao">
          <h2>Exercícios</h2>
          <Link to="/agility/grid/novo" className="link">+ Exercício</Link>
        </div>
        {!exercicios ? <Carregando /> : exercicios.length === 0 ? <Vazio titulo="Ainda sem exercícios de grids" /> : agruparGrids(exercicios).map((c) => (
          <div key={c.curso} className="cartao grids-biblioteca">
            <h3>{c.curso}</h3>
            {c.exercicios.map((e) => {
              const u = ultimo(e.id)
              return (
                <Link key={e.id} to={`/agility/grid/${e.id}`} className={`grids-biblioteca-linha ${e.ativo ? '' : 'inativo'}`}>
                  <strong>{nomeCurtoGrid(e)}</strong>
                  <span className="detalhe">
                    {!u ? 'ainda não feito' : (caes ?? []).filter((cao) => !filtro || cao.id === filtro).map((cao, i) => {
                      const n = contagem(e.id, cao.id)
                      return <span key={cao.id}>{i > 0 && ' · '}<b style={{ color: cao.cor_calendario }}>{cao.nome} {n ? `${n}×` : '–'}</b></span>
                    })}
                    {u && ` · último ${u === hoje ? 'hoje' : formatarData(u)}`}
                  </span>
                </Link>
              )
            })}
          </div>
        ))}
      </section>
    </div>
  )
}
