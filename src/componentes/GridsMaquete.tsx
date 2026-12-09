// MAQUETE (só para ver como fica): Grids como treino à parte, dentro do Agility. Dados de exemplo.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Estrelas } from './Treinos'
import { SeparadoresAgility } from './SeparadoresAgility'
import { IcMais, IcVoltar } from './Icones'
import { LinkBotao } from './Comuns'

const ZYBU = { nome: 'Zybú', cor: '#16a34a' }
const OTTO = { nome: "Z'Otto", cor: '#ea580c' }

const FEITOS = [
  { dia: 'Hoje, 09/12', cao: ZYBU, ex: 'U3 · Serpentina', passo: 'Passo 2', est: 4, nota: 'Já não toca na 3.ª barra' },
  { dia: 'Seg, 07/12', cao: OTTO, ex: 'U1 · Começar', passo: 'Passo 3', est: 3, nota: 'Ainda desce cedo' },
  { dia: 'Seg, 07/12', cao: ZYBU, ex: 'IN / Threadle', passo: 'Passo 1', est: 5, nota: '' },
  { dia: 'Sex, 04/12', cao: ZYBU, ex: 'U3 · Serpentina', passo: 'Passo 1', est: 3, nota: '' },
]

const EXERCICIOS = [
  { curso: 'Jump for Joy', itens: [
    { nome: 'U1 · Começar', z: '3×', o: '5×', ultimo: '07/12' },
    { nome: 'U2 · Ritmo', z: '2×', o: '–', ultimo: '20/11' },
    { nome: 'U3 · Serpentina', z: '6×', o: '1×', ultimo: 'hoje' },
    { nome: 'U4', z: '–', o: '–', ultimo: null },
    { nome: 'IN / Threadle', z: '1×', o: '–', ultimo: '07/12' },
  ] },
]

/** Separador Grids do Agility: registar, últimos treinos de Grids e exercícios. */
export function GridsPaginaMaquete() {
  return (
    <div className="pagina estreita">
      <div className="cabecalho-pagina">
        <h1 className="titulo-pagina cor-texto-agility">Agility</h1>
      </div>
      <SeparadoresAgility atual="grids" />

      <div className="grids-registar">
        <LinkBotao para="/agility/grids/novo"><IcMais tamanho={18} /> Grids hoje</LinkBotao>
        <Link to="/agility/grids/novo" className="botao botao-secundario">Planear</Link>
      </div>

      <section className="secao">
        <div className="cabecalho-secao">
          <h2>Últimos treinos de Grids</h2>
          <span className="link">Ver todos</span>
        </div>
        <div className="lista-treinos">
          {FEITOS.map((f, i) => (
            <div key={i} className="cartao grid-feito" style={{ borderLeftColor: f.cao.cor }}>
              <div className="grid-feito-topo">
                <span className="grid-letra">G</span>
                <strong>{f.dia}</strong>
                <span style={{ color: f.cao.cor, fontWeight: 700 }}>{f.cao.nome}</span>
              </div>
              <div className="grid-feito-ex"><b>{f.ex}</b> · {f.passo} <Estrelas valor={f.est} tamanho={16} /></div>
              {f.nota && <p className="detalhe">{f.nota}</p>}
            </div>
          ))}
        </div>
      </section>

      <section className="secao">
        <div className="cabecalho-secao">
          <h2>Exercícios</h2>
          <span className="link">+ Exercício</span>
        </div>
        {EXERCICIOS.map((c) => (
          <div key={c.curso} className="cartao grids-biblioteca">
            <h3>{c.curso}</h3>
            {c.itens.map((e) => (
              <div key={e.nome} className="grids-biblioteca-linha">
                <strong>{e.nome}</strong>
                <span className="detalhe">
                  <b style={{ color: ZYBU.cor }}>Zybú {e.z}</b> · <b style={{ color: OTTO.cor }}>Otto {e.o}</b>
                  {e.ultimo ? ` · último ${e.ultimo}` : ' · nunca feito'}
                </span>
              </div>
            ))}
          </div>
        ))}
      </section>
    </div>
  )
}

const PASSOS: Record<string, string[]> = {
  'U1 · Começar': ['Passo 1', 'Passo 2', 'Passo 3'],
  'U3 · Serpentina': ['Passo 1', 'Passo 2', 'Passo 3', 'Passo 4'],
  'IN / Threadle': ['Passo 1', 'Passo 2'],
}

/** Registar treino de Grids (maquete). */
export function GridsFormMaquete() {
  const [cao, setCao] = useState('Zybú')
  const [dia, setDia] = useState('Hoje')
  const [ex, setEx] = useState('U3 · Serpentina')
  const [passo, setPasso] = useState('Passo 2')
  const [est, setEst] = useState<number | null>(4)
  return (
    <div className="pagina estreita">
      <Link to="/agility/grids" className="voltar"><IcVoltar tamanho={18} /> Grids</Link>
      <h1 className="titulo-pagina cor-texto-agility">Treino de Grids</h1>
      <div className="formulario">
        <section className="cartao formulario">
          <fieldset><legend>Cão</legend>
            <div className="chips">{['Zybú', "Z'Otto"].map((c) => <button key={c} type="button" className={`chip chip-grande ${cao === c ? 'ativo' : ''}`} onClick={() => setCao(c)}>{c}</button>)}</div>
          </fieldset>
          <fieldset><legend>Quando?</legend>
            <div className="chips">{['Hoje', 'Ontem', 'Outro dia'].map((d) => <button key={d} type="button" className={`chip ${dia === d ? 'ativo' : ''}`} onClick={() => setDia(d)}>{d}</button>)}</div>
          </fieldset>
          <fieldset><legend>Exercício</legend>
            <div className="chips">{EXERCICIOS[0].itens.map((e) => <button key={e.nome} type="button" className={`chip ${ex === e.nome ? 'ativo' : ''}`} onClick={() => { setEx(e.nome); setPasso('Passo 1') }}>{e.nome}</button>)}</div>
          </fieldset>
          {PASSOS[ex] && (
            <fieldset><legend>Passo</legend>
              <div className="chips">{PASSOS[ex].map((p) => <button key={p} type="button" className={`chip chip-sub ${passo === p ? 'ativo' : ''}`} onClick={() => setPasso(p)}>{p}</button>)}</div>
              <details className="grids-esquema"><summary>Ver esquema · distâncias e alturas (L)</summary></details>
            </fieldset>
          )}
          <fieldset><legend>Como correu?</legend>
            <Estrelas valor={est} aoMudar={setEst} tamanho={34} />
          </fieldset>
          <label>Nota (opcional)
            <input placeholder="Ex.: já não toca na 3.ª barra" />
          </label>
        </section>
        <div className="acoes"><button type="button" className="botao botao-agility"><IcMais tamanho={18} /> Guardar</button></div>
      </div>
    </div>
  )
}
