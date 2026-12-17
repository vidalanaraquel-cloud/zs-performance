import { useState } from 'react'
import { Link } from 'react-router-dom'
import { gruposDeFichas, temaGrupo, textoNiveis, useExercicios, useNiveisExercicios } from '../lib/fitness'
import { Carregando, LinkBotao, Vazio } from '../componentes/Comuns'
import { IcCalendario, IcMais, IcVoltar } from '../componentes/Icones'
import { NomeExercicio } from '../componentes/Fitness'

/**
 * Fichas dos exercícios, arrumadas pelo que fica quieto (pedido da Ana, 16/12):
 * F patas da frente fixas · T patas de trás fixas · P posições · M em movimento.
 * Cada ficha tem o seu código (F1, T2…). Os treinos do programa continuam por nível (1.1 … 7.3).
 */
export default function FitnessExercicios() {
  const lista = useExercicios()
  const niveis = useNiveisExercicios()
  // Filtro por nível do programa (pedido da Ana): só as fichas que aparecem nesse nível
  const [nivel, setNivel] = useState<number | null>(null)
  if (!lista) return <div className="pagina"><Carregando /></div>
  const todosNiveis = [...new Set([...(niveis?.values() ?? [])].flatMap((i) => i.niveis))].sort((a, b) => a - b)
  const grupos = gruposDeFichas(nivel == null ? lista : lista.filter((e) => niveis?.get(e.id)?.niveis.includes(nivel)))
  const irPara = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  return (
    <div className="pagina estreita">
      <Link to="/fitness" className="voltar"><IcVoltar tamanho={18} /> Fitness</Link>
      <div className="cabecalho-pagina">
        <h1 className="titulo-pagina cor-texto-fitness">Fichas dos exercícios</h1>
        <div className="acoes"><LinkBotao para="/fitness/exercicio/nova" cor="fitness"><IcMais tamanho={18} /> Nova ficha</LinkBotao></div>
      </div>
      <div className="acoes programa-atalhos">
        <LinkBotao para="/fitness/programa" cor="secundario"><IcCalendario tamanho={18} /> Programa</LinkBotao>
        <LinkBotao para="/fitness/plataformas" cor="secundario">Plataformas</LinkBotao>
      </div>
      {lista.length === 0 ? <Vazio titulo="Ainda sem fichas" /> : (
        <>
          {grupos.length > 1 && (
            <nav className="fichas-fit-niveis" aria-label="Ir para o grupo">
              {grupos.map((g) => (
                <button key={g.letra || 'outros'} type="button" className={`grupo-atalho ${temaGrupo(g.letra)}`} onClick={() => irPara(`grupo-${g.letra || 'outros'}`)}>{g.curto}</button>
              ))}
            </nav>
          )}
          {todosNiveis.length > 0 && (
            <div className="filtro-nivel" role="group" aria-label="Filtrar por nível do programa">
              <span>Nível</span>
              <button type="button" aria-pressed={nivel == null} className={nivel == null ? 'ativo' : ''} onClick={() => setNivel(null)}>Todos</button>
              {todosNiveis.map((n) => (
                <button type="button" key={n} aria-pressed={nivel === n} className={nivel === n ? 'ativo' : ''} onClick={() => setNivel(nivel === n ? null : n)}>{n}</button>
              ))}
            </div>
          )}
          {grupos.map((g) => (
            <section key={g.letra || 'outros'} id={`grupo-${g.letra || 'outros'}`} className={`fichas-fit-grupo ${temaGrupo(g.letra)}`}>
              <h2>{g.titulo}</h2>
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
