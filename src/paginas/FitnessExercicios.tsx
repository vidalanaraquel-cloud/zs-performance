import { Link } from 'react-router-dom'
import { textoNiveis, useExercicios, useNiveisExercicios } from '../lib/fitness'
import { Carregando, LinkBotao, Vazio } from '../componentes/Comuns'
import { IcMais, IcVoltar } from '../componentes/Icones'

export default function FitnessExercicios() {
  const lista = useExercicios()
  const niveis = useNiveisExercicios()
  if (!lista) return <div className="pagina"><Carregando /></div>
  return (
    <div className="pagina estreita">
      <Link to="/fitness/programa" className="voltar"><IcVoltar tamanho={18} /> Programa</Link>
      <div className="cabecalho-pagina">
        <h1 className="titulo-pagina cor-texto-fitness">Fichas dos exercícios</h1>
        <div className="acoes"><LinkBotao para="/fitness/exercicio/nova" cor="fitness"><IcMais tamanho={18} /> Nova ficha</LinkBotao></div>
      </div>
      {lista.length === 0 ? <Vazio titulo="Ainda sem fichas" /> : (
        <ul className="lista-fichas">
          {lista.map((e) => (
            <li key={e.id}>
              <Link to={`/fitness/exercicio/${e.id}`} className={`cartao ficha-resumo ${e.ativo ? '' : 'inativo'}`}>
                <strong>{e.nome}</strong>
                {textoNiveis(niveis?.get(e.id)) && <span className="detalhe">{textoNiveis(niveis?.get(e.id))}</span>}
                {e.o_que_trabalha && <span className="detalhe">Trabalha: {e.o_que_trabalha}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
