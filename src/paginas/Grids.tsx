import { Link } from 'react-router-dom'
import { agruparGrids, useGrids } from '../lib/grids'
import { Carregando, LinkBotao, Vazio } from '../componentes/Comuns'
import { IcMais } from '../componentes/Icones'
import { SeparadoresAgility } from '../componentes/SeparadoresAgility'

/** Biblioteca de exercícios de Grids, por curso e unidade. */
export default function Grids() {
  const lista = useGrids()
  if (!lista) return <div className="pagina"><Carregando /></div>
  const cursos = agruparGrids(lista)
  return (
    <div className="pagina estreita">
      <div className="cabecalho-pagina">
        <h1 className="titulo-pagina cor-texto-agility">Agility</h1>
        <div className="acoes"><LinkBotao para="/agility/grid/novo"><IcMais tamanho={18} /> Exercício</LinkBotao></div>
      </div>
      <SeparadoresAgility atual="grids" />
      {cursos.length === 0 ? <Vazio titulo="Ainda sem exercícios de grids" /> : cursos.map((c) => (
        <section key={c.curso} className="secao">
          <h2>{c.curso}</h2>
          <div className="chips">
            {c.exercicios.map((e) => (
              <Link key={e.id} to={`/agility/grid/${e.id}`} className={`chip ${e.ativo ? '' : 'inativo'}`}>{e.nome}</Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
