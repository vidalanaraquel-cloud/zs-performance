import { Link } from 'react-router-dom'
import { nomeExercicioCurto, useExercicios, useProgramas } from '../lib/fitness'
import { Carregando, LinkBotao, Vazio } from '../componentes/Comuns'
import { IcDiario, IcVoltar } from '../componentes/Icones'

export default function FitnessPrograma() {
  const { programas, modelos } = useProgramas()
  const codigos = new Map((useExercicios() ?? []).map((e) => [e.id, e.codigo]))
  if (!programas || !modelos) return <div className="pagina"><Carregando /></div>
  return (
    <div className="pagina">
      <Link to="/fitness" className="voltar"><IcVoltar tamanho={18} /> Fitness</Link>
      <h1 className="titulo-pagina cor-texto-fitness">Programa</h1>
      <div className="acoes programa-atalhos">
        <LinkBotao para="/fitness/exercicios" cor="secundario"><IcDiario tamanho={18} /> Fichas dos exercícios</LinkBotao>
        <LinkBotao para="/fitness/plataformas" cor="secundario">Plataformas</LinkBotao>
      </div>
      {programas.length === 0 && <Vazio titulo="Ainda sem programa" />}
      {programas.map((p) => {
        const doPrograma = modelos.filter((m) => m.programa_id === p.id)
        const semanas = [...new Set(doPrograma.map((m) => m.semana))]
        return (
          <section key={p.id} className="secao">
            {semanas.map((n) => (
              <div key={n} className="cartao semana-programa">
                <h3>Nível {n}</h3>
                <div className="grelha-treinos-programa">
                  {doPrograma.filter((m) => m.semana === n).map((m) => (
                    <div key={m.id} className="treino-programa">
                      <strong>Treino {m.semana}.{m.numero}{m.tipo ? ` · ${m.tipo}` : ''}</strong>
                      <ul>
                        {(m.fitness_modelo_linhas ?? []).map((l) => (
                          <li key={l.id} className={l.aquecimento ? 'aquecimento' : ''}>
                            {l.aquecimento && <span className="detalhe">Aquecimento: </span>}
                            {l.exercicio_id ? <Link to={`/fitness/exercicio/${l.exercicio_id}`} className="link">{codigos.get(l.exercicio_id) ? `${codigos.get(l.exercicio_id)} · ` : ''}{nomeExercicioCurto(l)}</Link> : nomeExercicioCurto(l)}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </section>
        )
      })}
    </div>
  )
}
