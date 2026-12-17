import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CAMPOS_REGRAS, REGRAS_REGULAMENTO, guardarRegras, useRegras, type Regras } from '../lib/regras'
import { Erro, traduzirErro } from '../componentes/Comuns'
import { IcVoltar } from '../componentes/Icones'
import { FIM_JOKER } from '../lib/tipos'
import { hojeISO } from '../lib/datas'

/** Os números das regras do campeonato: mudam-se aqui quando o regulamento muda (sem mexer no programa). */
export default function RegrasCampeonato() {
  const atuais = useRegras()
  const navegar = useNavigate()
  const [f, setF] = useState<Regras>(atuais)
  const [erro, setErro] = useState<string | null>(null)
  const [aGuardar, setAGuardar] = useState(false)
  useEffect(() => setF(atuais), [atuais])

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setAGuardar(true); setErro(null)
    try { await guardarRegras(f); navegar('/evolucao') } catch (err) { setErro(traduzirErro(err)); setAGuardar(false) }
  }

  return (
    <div className="pagina estreita">
      <Link to="/evolucao" className="voltar"><IcVoltar tamanho={18} /> Evolução</Link>
      <h1 className="titulo-pagina cor-texto-evolucao">Regras do campeonato</h1>
      <p className="subtitulo">Números do regulamento (Normas de Agility 2024). Se mudarem, mude-os aqui.</p>
      <form className="formulario" onSubmit={guardar}>
        {CAMPOS_REGRAS.map((g) => (
          <section key={g.titulo} className="cartao formulario">
            <h2>{g.titulo}</h2>
            <div className="grelha-regras">
              {g.campos.filter(([k]) => k !== 'g1Joker' || hojeISO() < FIM_JOKER).map(([k, t]) => (
                <label key={k}>{t}
                  <input type="number" inputMode="decimal" step="any" min={0} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value === '' ? 0 : Number(e.target.value) })} />
                  {f[k] !== REGRAS_REGULAMENTO[k] && <span className="detalhe">Regulamento: {String(REGRAS_REGULAMENTO[k]).replace('.', ',')}</span>}
                </label>
              ))}
            </div>
          </section>
        ))}
        <Erro mensagem={erro} />
        <div className="acoes barra-acoes">
          <button className="botao botao-agility" disabled={aGuardar}>{aGuardar ? 'A guardar…' : 'Guardar'}</button>
          <button type="button" className="botao botao-secundario" onClick={() => setF(REGRAS_REGULAMENTO)}>Voltar ao regulamento</button>
        </div>
      </form>
    </div>
  )
}
