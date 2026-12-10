import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useCaes } from '../lib/dados'
import { agruparGrids, catDoCao, useGrids, type CatGrid } from '../lib/grids'
import { Carregando, Vazio } from '../componentes/Comuns'
import { FichaGrid } from '../componentes/Grids'
import { IcVoltar } from '../componentes/Icones'
import { EscolhaCategoria } from './GridExercicio'

const CHAVE_CAT = 'zs-grids-cat'

/** Agility › Grids › Fichas: todos os esquemas com as medidas à vista, para usar no treino. */
export default function GridsFichas() {
  const caes = useCaes(true)
  const exercicios = useGrids()
  const guardada = localStorage.getItem(CHAVE_CAT)
  const [cat, setCat] = useState<CatGrid | null | undefined>(guardada === null ? undefined : ((guardada || null) as CatGrid | null))

  // Por defeito, as medidas do primeiro cão com categoria
  useEffect(() => {
    if (cat !== undefined || !caes) return
    setCat(caes.map((c) => catDoCao(c.categoria_competicao)).find(Boolean) ?? null)
  }, [caes, cat])

  function mudarCat(c: CatGrid | null) {
    setCat(c)
    localStorage.setItem(CHAVE_CAT, c ?? '')
  }

  const irPara = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  const ativos = (exercicios ?? []).filter((e) => e.ativo)

  return (
    <div className="pagina estreita tema-grids">
      <Link to="/agility/grids" className="voltar"><IcVoltar tamanho={18} /> Grids</Link>
      <div className="cabecalho-pagina">
        <h1 className="titulo-pagina cor-texto-agility">Fichas dos exercícios</h1>
      </div>

      {!exercicios ? <Carregando /> : ativos.length === 0 ? <Vazio titulo="Ainda sem exercícios de grids" /> : (
        <>
          <div className="fichas-grids-topo">
            <EscolhaCategoria cat={cat ?? null} aoMudar={mudarCat} />
          </div>
          <nav id="fichas-indice" className="fichas-grids-indice" aria-label="Ir para o exercício">
            {ativos.map((e) => (
              <a key={e.id} href={`#ficha-${e.id}`} onClick={(ev) => { ev.preventDefault(); irPara(`ficha-${e.id}`) }}>
                {e.nome.replace(/^Unidade (\d+)/, 'U$1')}
                <span>{(e.passos ?? []).length > 1 ? `${(e.passos ?? []).length} passos` : ''}</span>
              </a>
            ))}
          </nav>

          {agruparGrids(ativos).map((c) => (
            <section key={c.curso} className="secao">
              <h2>{c.curso}</h2>
              {c.exercicios.map((e) => (
                <article key={e.id} id={`ficha-${e.id}`} className="cartao ficha-grids-cartao">
                  <div className="ficha-grids-cabecalho">
                    <h3>{e.nome}</h3>
                    <button type="button" className="link" onClick={() => irPara('fichas-indice')}>↑ Lista</button>
                  </div>
                  <FichaGrid e={e} cat={cat ?? null} />
                </article>
              ))}
            </section>
          ))}
          <Link to="/agility/grid/novo" className="botao botao-secundario">+ Novo exercício</Link>
        </>
      )}
    </div>
  )
}
