import { Link } from 'react-router-dom'
import { gruposDeFichas, textoNiveis, useExercicios, useNiveisExercicios } from '../lib/fitness'
import { Carregando, LinkBotao, Vazio } from '../componentes/Comuns'
import { IcMais, IcVoltar } from '../componentes/Icones'
import { NomeExercicio } from '../componentes/Fitness'

/**
 * Fichas dos exercícios, arrumadas pelo que fica quieto (pedido da Ana, 16/12):
 * F patas da frente quietas · T patas de trás quietas · P 4 patas no sítio · M em movimento.
 * Cada ficha tem o seu código (F1, T2…). Os treinos do programa continuam por nível (1.1 … 7.3).
 */
export default function FitnessExercicios() {
  const lista = useExercicios()
  const niveis = useNiveisExercicios()
  if (!lista) return <div className="pagina"><Carregando /></div>
  const grupos = gruposDeFichas(lista)
  const irPara = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  return (
    <div className="pagina estreita">
      <Link to="/fitness/programa" className="voltar"><IcVoltar tamanho={18} /> Programa</Link>
      <div className="cabecalho-pagina">
        <h1 className="titulo-pagina cor-texto-fitness">Fichas dos exercícios</h1>
        <div className="acoes"><LinkBotao para="/fitness/exercicio/nova" cor="fitness"><IcMais tamanho={18} /> Nova ficha</LinkBotao></div>
      </div>
      {lista.length === 0 ? <Vazio titulo="Ainda sem fichas" /> : (
        <>
          {grupos.length > 1 && (
            <nav className="fichas-fit-niveis" aria-label="Ir para o grupo">
              {grupos.map((g) => (
                <button key={g.letra || 'outros'} type="button" className={g.letra ? '' : 'outros'} onClick={() => irPara(`grupo-${g.letra || 'outros'}`)}>{g.letra || 'Outros'}</button>
              ))}
            </nav>
          )}
          {grupos.map((g) => (
            <section key={g.letra || 'outros'} id={`grupo-${g.letra || 'outros'}`} className="fichas-fit-grupo">
              <h2>{g.letra ? `${g.letra} · ` : ''}{g.titulo}</h2>
              <ul className="lista-fichas">
                {g.fichas.map((e) => {
                  const nivs = textoNiveis(niveis?.get(e.id))
                  return (
                    <li key={e.id}>
                      <Link to={`/fitness/exercicio/${e.id}`} className={`cartao ficha-resumo ${e.ativo ? '' : 'inativo'}`}>
                        <span className="ficha-fit-linha">
                          {e.codigo && <span className="ficha-fit-codigo">{e.codigo}</span>}
                          <span className="ficha-fit-nome">
                            <NomeExercicio nome={e.nome} semAntes={!!g.letra} />
                            {nivs && <span className="detalhe">Programa: {nivs}</span>}
                          </span>
                        </span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </>
      )}
    </div>
  )
}
