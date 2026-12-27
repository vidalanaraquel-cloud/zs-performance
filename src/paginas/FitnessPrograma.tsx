import { Link } from 'react-router-dom'
import { nomeExercicioCurto, useExercicios, useProgramas } from '../lib/fitness'
import { LIMITE_ZONA } from '../lib/fitnessAtraso'
import { Carregando, Vazio } from '../componentes/Comuns'
import { IcVoltar } from '../componentes/Icones'

export default function FitnessPrograma() {
  const { programas, modelos } = useProgramas()
  const codigos = new Map((useExercicios() ?? []).map((e) => [e.id, e.codigo]))
  if (!programas || !modelos) return <div className="pagina"><Carregando /></div>
  return (
    <div className="pagina">
      <Link to="/fitness/exercicios" className="voltar"><IcVoltar tamanho={18} /> Fichas dos exercícios</Link>
      <h1 className="titulo-pagina cor-texto-fitness">Programa</h1>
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
      <section className="cartao info-limites" aria-label="Informação">
        <h3>ℹ️ Informação: quanto tempo sem treinar cada parte</h3>
        <p className="detalhe">Quando um cão passa estes dias sem trabalhar uma parte do corpo, aparece o aviso "Precisa de treinar" na página Fitness.</p>
        <ul>
          {LIMITES_INFO.map(([zona, porque]) => (
            <li key={zona}><strong>{zona}: máx. {LIMITE_ZONA[zona]} dias.</strong> {porque}</li>
          ))}
        </ul>
        <p className="detalhe">Baseado no curso Dogs4Motion e nas recomendações de condicionamento para cães de desporto (AKC, Fenzi Dog Sports Academy).</p>
        <p className="detalhe"><strong>Treinos sugeridos:</strong> 1 exercício de trás, 1 da frente, 1 de core e 1 de flexibilidade, sempre com coordenação. No dia a seguir a força, o treino é leve. Enquanto o cão cresce (até aos 12 meses nos pequenos, 14 nos outros), só 1 exercício de força e sem Jump Box.</p>
      </section>
    </div>
  )
}

/** O porquê de cada limite (pedido da Ana: "informação" no fim do Programa). */
const LIMITES_INFO: [string, string][] = [
  ['Core', 'O ideal é 2 a 3 vezes por semana: segura o corpo em todos os movimentos.'],
  ['Parte traseira', 'O ideal é 2 a 3 vezes por semana: é o "motor" dos saltos, arranques e viragens.'],
  ['Parte da frente e ombros', 'Cerca de 2 vezes por semana: aterragens e travagens.'],
  ['Coordenação', 'Cerca de 2 vezes por semana: equilíbrio e consciência das patas.'],
  ['Flexibilidade', 'Pelo menos 1 vez por semana.'],
]
