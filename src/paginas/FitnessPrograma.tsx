import { Link } from 'react-router-dom'
import { useProgramas } from '../lib/fitness'
import { Carregando, Vazio } from '../componentes/Comuns'
import { IcVoltar } from '../componentes/Icones'

export default function FitnessPrograma() {
  const { programas, modelos } = useProgramas()
  if (!programas || !modelos) return <div className="pagina"><Carregando /></div>
  return (
    <div className="pagina">
      <Link to="/fitness" className="voltar"><IcVoltar tamanho={18} /> Fitness</Link>
      <h1 className="titulo-pagina cor-texto-fitness">Programa</h1>
      {programas.length === 0 && <Vazio titulo="Ainda sem programa" />}
      {programas.map((p) => {
        const doPrograma = modelos.filter((m) => m.programa_id === p.id)
        const semanas = [...new Set(doPrograma.map((m) => m.semana))]
        return (
          <section key={p.id} className="secao">
            <h2>{p.nome}</h2>
            <p className="detalhe">Cada semana: 3 treinos, 2 dias de técnica (5 min) e 2 dias de descanso.</p>
            {semanas.map((n) => (
              <div key={n} className="cartao semana-programa">
                <h3>Semana {n}</h3>
                <div className="grelha-treinos-programa">
                  {doPrograma.filter((m) => m.semana === n).map((m) => (
                    <div key={m.id} className="treino-programa">
                      <strong>Treino {m.semana}.{m.numero}{m.tipo ? ` · ${m.tipo}` : ''}</strong>
                      <ul>
                        {(m.fitness_modelo_linhas ?? []).map((l) => (
                          <li key={l.id} className={l.aquecimento ? 'aquecimento' : ''}>
                            {l.aquecimento && <span className="detalhe">Aquecimento: </span>}
                            {l.exercicio_id ? <Link to={`/fitness/exercicio/${l.exercicio_id}`} className="link">{l.nome}</Link> : l.nome}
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
