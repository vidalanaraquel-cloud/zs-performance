import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useCaes } from '../lib/dados'
import { proximoModelo, SELECAO_FITNESS, tituloModelo, treinosFeitos, useProgramas } from '../lib/fitness'
import { hojeISO } from '../lib/datas'
import type { SessaoFitness } from '../lib/tipos'
import { Carregando, FotoCao, LinkBotao, Vazio } from '../componentes/Comuns'
import { ResumoFitness } from '../componentes/Fitness'
import { IcCalendario, IcDiario, IcMais } from '../componentes/Icones'
import { FiltroCaes, useFiltroCao } from '../componentes/FiltroCaes'

export default function Fitness() {
  const caes = useCaes(true)
  const { modelos } = useProgramas()
  const [feitas, setFeitas] = useState<Pick<SessaoFitness, 'cao_id' | 'modelo_id' | 'estado'>[] | null>(null)
  const [recentes, setRecentes] = useState<SessaoFitness[] | null>(null)
  const hoje = hojeISO()
  const [filtro, setFiltro] = useFiltroCao()

  useEffect(() => {
    supabase.from('sessoes_fitness').select('cao_id, modelo_id, estado').eq('estado', 'realizado').eq('categoria', 'treino').then(({ data }) => setFeitas(data ?? []))
    supabase.from('sessoes_fitness').select(SELECAO_FITNESS).neq('categoria', 'descanso').lte('data', hoje).order('data', { ascending: false }).order('criado_em', { ascending: false }).limit(30)
      .then(({ data }) => setRecentes((data as SessaoFitness[]) ?? []))
  }, [hoje])

  if (!caes || !modelos || !feitas) return <div className="pagina"><Carregando /></div>

  return (
    <div className="pagina">
      <div className="cabecalho-pagina">
        <h1 className="titulo-pagina cor-texto-fitness">Fitness</h1>
        <div className="acoes">
          <LinkBotao para="/fitness/programa" cor="secundario"><IcCalendario tamanho={18} /> Programa</LinkBotao>
          <LinkBotao para="/fitness/exercicios" cor="secundario"><IcDiario tamanho={18} /> Fichas dos exercícios</LinkBotao>
          <LinkBotao para="/fitness/plataformas" cor="secundario">Plataformas</LinkBotao>
        </div>
      </div>
      <p className="subtitulo">A preparação física de cada cão. Cada um segue o programa ao seu ritmo.</p>

      {caes.length === 0 ? (
        <Vazio titulo="Ainda não tem cães registados" acao={<LinkBotao para="/agility/novo"><IcMais tamanho={18} /> Criar o primeiro cão</LinkBotao>} />
      ) : (
        <>
        <FiltroCaes caes={caes} atual={filtro} aoMudar={setFiltro} cor="fitness" />
        <div className="grelha-caes">
          {caes.filter((c) => !filtro || c.id === filtro).map((c) => {
            const prox = proximoModelo(modelos, feitas, c.id)
            const n = treinosFeitos(modelos, feitas, c.id)
            return (
              <section key={c.id} className="cartao cartao-cao cartao-fitness">
                <FotoCao caminho={c.foto_caminho} nome={c.nome} tamanho={72} />
                <div>
                  <h2 style={{ color: c.cor_calendario }}>{c.nome}</h2>
                  {modelos.length === 0 ? <p className="detalhe">Ainda sem programa</p> : prox ? (
                    <>
                      <p><span className="detalhe">Próximo treino:</span><br /><strong>{tituloModelo(prox)}</strong></p>
                      <p className="detalhe">{n} de {modelos.length} treinos feitos</p>
                    </>
                  ) : <p><strong>Programa completo! 🎉</strong></p>}
                  <div className="acoes">
                    <Link to={`/fitness/sessao/nova?cao=${c.id}&data=${hoje}&estado=realizado`} className="botao botao-fitness pequeno">Registar hoje</Link>
                    <Link to={`/agility/${c.id}/semana`} className="botao botao-secundario pequeno">Semana</Link>
                  </div>
                </div>
              </section>
            )
          })}
        </div>
        </>
      )}

      <section className="secao">
        <h2>Últimas sessões</h2>
        {recentes === null ? <Carregando /> : recentes.filter((s) => !filtro || s.cao_id === filtro).length === 0 ? (
          <Vazio titulo="Ainda sem sessões de fitness" texto="Registe a primeira em Registar hoje, ou planeie na semana de cada cão." />
        ) : (
          <div className="lista-treinos">{recentes.filter((s) => !filtro || s.cao_id === filtro).slice(0, 10).map((s) => <ResumoFitness key={s.id} s={s} cao={caes.find((c) => c.id === s.cao_id)} mostrarCao={!filtro} />)}</div>
        )}
      </section>
    </div>
  )
}
