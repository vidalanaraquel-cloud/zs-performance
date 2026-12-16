import { Link } from 'react-router-dom'
import { compararPorCodigo, useExercicios, useNiveisExercicios } from '../lib/fitness'
import type { ExercicioFitness } from '../lib/tipos'
import { Carregando, LinkBotao, Vazio } from '../componentes/Comuns'
import { IcMais, IcVoltar } from '../componentes/Icones'
import { NomeExercicio } from '../componentes/Fitness'

/**
 * Fichas dos exercícios, arrumadas por nível: cada ficha tem à frente o seu código
 * (1.1, 1.2 … 7.x = nível onde aparece pela primeira vez) e, se voltar noutros níveis, "também 3 · 5".
 * Atalhos no topo para saltar para cada nível (feito para o telemóvel).
 */
export default function FitnessExercicios() {
  const lista = useExercicios()
  const niveis = useNiveisExercicios()
  if (!lista) return <div className="pagina"><Carregando /></div>

  const grupos = new Map<number, ExercicioFitness[]>()
  for (const e of [...lista].sort(compararPorCodigo(niveis))) {
    const n = niveis?.get(e.id)?.niveis[0] ?? 0
    grupos.set(n, [...(grupos.get(n) ?? []), e])
  }
  // Níveis que só repetem exercícios anteriores também aparecem (ex.: Nível 6), com os códigos que repetem
  const repetidos = new Map<number, string[]>()
  // Exercícios que voltam num nível com outra plataforma (ex.: os vídeos do Nível 7): aparecem como fichas nesse nível
  const variantesNivel = new Map<number, ExercicioFitness[]>()
  for (const e of [...lista].sort(compararPorCodigo(niveis))) {
    const info = niveis?.get(e.id)
    for (const n of info?.niveis.slice(1) ?? []) {
      if (info?.variantes?.get(n)?.length) variantesNivel.set(n, [...(variantesNivel.get(n) ?? []), e])
      else repetidos.set(n, [...(repetidos.get(n) ?? []), info!.codigo])
    }
  }
  for (const n of [...repetidos.keys(), ...variantesNivel.keys()]) if (!grupos.has(n)) grupos.set(n, [])
  const ordem = [...grupos.keys()].sort((a, b) => (a || 99) - (b || 99))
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
          {ordem.length > 1 && (
            <nav className="fichas-fit-niveis" aria-label="Ir para o nível">
              {ordem.map((n) => (
                <button key={n} type="button" className={n ? '' : 'outros'} onClick={() => irPara(`nivel-${n}`)}>{n ? n : 'Outros'}</button>
              ))}
            </nav>
          )}
          {ordem.map((n) => (
            <section key={n} id={`nivel-${n}`} className="fichas-fit-grupo">
              <h2>{n ? `Nível ${n}` : 'Outros exercícios'}</h2>
              {repetidos.get(n) && <p className="detalhe fichas-fit-repete">{grupos.get(n)!.length ? 'Também neste nível' : 'Sem exercícios novos. Repete'}: {repetidos.get(n)!.join(' · ')}</p>}
              <ul className="lista-fichas">
                {grupos.get(n)!.map((e) => {
                  const info = niveis?.get(e.id)
                  const outros = info?.niveis.slice(1) ?? []
                  return (
                    <li key={e.id}>
                      <Link to={`/fitness/exercicio/${e.id}`} className={`cartao ficha-resumo ${e.ativo ? '' : 'inativo'}`}>
                        <span className="ficha-fit-linha">
                          {info && <span className="ficha-fit-codigo">{info.codigo}</span>}
                          <span className="ficha-fit-nome">
                            <NomeExercicio nome={e.nome} />
                            {(e.escolhas ?? []).map((x) => <span key={x.chave} className="ficha-fit-escolha">{x.rotulo}: {x.opcoes.join(' · ')}</span>)}
                          </span>
                        </span>
                        {outros.length > 0 && <span className="detalhe">Também nos níveis {outros.join(' · ')}</span>}
                      </Link>
                    </li>
                  )
                })}
              </ul>
              {variantesNivel.get(n) && (
                <>
                  <p className="detalhe fichas-fit-repete">Também no Nível {n}, com outra plataforma:</p>
                  <ul className="lista-fichas">
                    {variantesNivel.get(n)!.map((e) => {
                      const info = niveis?.get(e.id)
                      return (
                        <li key={e.id}>
                          <Link to={`/fitness/exercicio/${e.id}`} className="cartao ficha-resumo ficha-variante">
                            <span className="ficha-fit-linha">
                              {info && <span className="ficha-fit-codigo">{info.codigo}</span>}
                              <span className="ficha-fit-nome">
                                <NomeExercicio nome={e.nome} />
                                <span className="ficha-fit-variante">No Nível {n}: {info?.variantes?.get(n)?.join(' ou ')}</span>
                              </span>
                            </span>
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                </>
              )}
            </section>
          ))}
        </>
      )}
    </div>
  )
}
