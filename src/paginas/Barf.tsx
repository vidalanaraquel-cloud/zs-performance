import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { usePorGuardar } from '../lib/saida'
import { formatarData, hojeISO } from '../lib/datas'
import { CONFIG_VAZIA, chegaEm, congelador, euros, gramasDia, kgEmbalagens, precoMedio, quilos, soAlgarismos, somaCompras, textoEncomendar, type CompraBarf, type ConfigBarf } from '../lib/barf'
import { Carregando, Erro, traduzirErro } from '../componentes/Comuns'
import { ArcaBarf } from '../componentes/ArcaBarf'
import { LinhaAbre } from '../componentes/LinhaAbre'
import { textoDia } from '../componentes/ResumoRegisto'
import { IcMais, IcVoltar } from '../componentes/Icones'

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']

/** BARF: à vista só o congelador; compras, gastos (euros) e quanto comem só ao tocar. */
export default function Barf() {
  const hoje = hojeISO()
  const [config, setConfig] = useState<ConfigBarf | null>(null)
  const [compras, setCompras] = useState<CompraBarf[]>([])
  const [erro, setErro] = useState<string | null>(null)
  const [acertar, setAcertar] = useState(false)
  const [grandes, setGrandes] = useState('')
  const [pequenas, setPequenas] = useState('')
  const [todas, setTodas] = useState(false)
  const [anoVer, setAnoVer] = useState(hoje.slice(0, 4))

  useEffect(() => {
    Promise.all([
      supabase.from('barf_config').select('*').maybeSingle(),
      supabase.from('barf_compras').select('*').order('data', { ascending: false }).order('criado_em', { ascending: false }),
    ]).then(([c, l]) => {
      if (c.error || l.error) return setErro(traduzirErro(c.error ?? l.error))
      setCompras((l.data as CompraBarf[]) ?? [])
      setConfig((c.data as ConfigBarf | null) ?? CONFIG_VAZIA)
    })
  }, [])

  async function gravar(novo: ConfigBarf): Promise<boolean> {
    const { comem, acerto_kg, acerto_data } = novo
    const { error } = await supabase.from('barf_config').upsert({ comem, acerto_kg, acerto_data }, { onConflict: 'dono' })
    if (error) { setErro(traduzirErro(error)); return false }
    setErro(null); setConfig(novo)
    return true
  }

  usePorGuardar(acertar ? [grandes, pequenas] : null)

  if (!config) return <div className="pagina estreita">{erro ? <Erro mensagem={erro} /> : <Carregando />}</div>

  const e = congelador(config, compras, hoje)
  const g = gramasDia(config)
  const preco = precoMedio(compras, hoje)
  const doAno = compras.filter((c) => c.data.slice(0, 4) === anoVer)
  const anos = [...new Set([hoje.slice(0, 4), ...compras.map((c) => c.data.slice(0, 4))])].sort().reverse()
  const ano = somaCompras(doAno)
  const meses = [...new Set(doAno.map((c) => c.data.slice(0, 7)))]
  const custo = (dias: number) => (preco === null ? '–' : euros((g * dias * preco) / 1000))

  async function guardarAcerto() {
    if (!grandes && !pequenas) return setErro('Escreva quantas embalagens há no congelador.')
    if (await gravar({ ...config!, acerto_kg: kgEmbalagens(grandes, pequenas), acerto_data: hoje })) { setAcertar(false); setGrandes(''); setPequenas('') }
  }

  return (
    <div className="pagina estreita">
      <Link to="/" className="voltar"><IcVoltar tamanho={18} /> A Team</Link>
      <h1 className="titulo-pagina">BARF</h1>
      <Erro mensagem={erro} />

      <section className="cartao barf-congelador">
        {e && <div className="barf-topo">
          {/* A arca mostra só o que já lá está; a encomenda a caminho entra quando chega */}
          {g > 0 && <ArcaBarf kg={e.kg} gramas={g} hoje={hoje} />}
          <div className="barf-numeros">
          <span className="detalhe">No congelador</span>
          <strong className="barf-kg">{quilos(e.kg)}</strong>
          {e.aChegar && <p className="detalhe">+ {quilos(e.aChegar.kg)} a chegar {textoDia(e.aChegar.dia, hoje).toLowerCase()}</p>}
          {e.dias !== null && e.ate && <p>{e.dias === 0 ? 'Deve estar a acabar hoje.' : <>Dá para <b>{e.dias} {e.dias === 1 ? 'dia' : 'dias'}</b>, até {textoDia(e.ate, hoje).toLowerCase()}</>}</p>}
          {e.comprarAte && <p className={e.avisar ? 'barf-comprar' : 'detalhe'}>{textoEncomendar(e.comprarAte, hoje)}</p>}
          </div>
        </div>}
        {(acertar || !e) ? (
          <div className="formulario barf-acerto">
            <p><b>Quantas embalagens há hoje no congelador?</b></p>
            <div className="barf-dois">
              <label>De 2 kg<input type="text" inputMode="numeric" value={grandes} placeholder="Quantas" onChange={(x) => setGrandes(soAlgarismos(x.target.value))} /></label>
              <label>De 500 g<input type="text" inputMode="numeric" value={pequenas} placeholder="Quantas" onChange={(x) => setPequenas(soAlgarismos(x.target.value))} /></label>
            </div>
            {(grandes || pequenas) && <p className="detalhe">São {quilos(kgEmbalagens(grandes, pequenas))}</p>}
            {compras.some((c) => chegaEm(c.data) === hoje) && <p className="detalhe">Conte já com a encomenda que chega hoje.</p>}
            <div className="acoes">
              <button type="button" className="botao botao-agility" onClick={guardarAcerto}>Guardar</button>
              {e && <button type="button" className="botao botao-secundario" onClick={() => setAcertar(false)}>Voltar</button>}
            </div>
          </div>
        ) : (
          <div className="acoes barf-botoes">
            <Link to="/barf/compra/nova" className="botao botao-agility"><IcMais tamanho={18} /> Encomendei</Link>
            <button type="button" className="botao botao-secundario" onClick={() => setAcertar(true)}>Acertar</button>
          </div>
        )}
      </section>

      <LinhaAbre titulo="Gastos">
        <h3 className="titulo-bloco">O que comem</h3>
        <ul className="barf-lista">
          <li><span>Por semana</span><b>{custo(7)}</b></li>
          <li><span>Por mês</span><b>{custo(365 / 12)}</b></li>
          <li><span>Por ano</span><b>{custo(365)}</b></li>
        </ul>
        {preco !== null && <p className="detalhe">Média de {euros(preco)} por kg</p>}
        <h3 className="titulo-bloco">O que comprei{anos.length === 1 ? ` em ${anoVer}` : ''}</h3>
        {anos.length > 1 && <div className="chips">{anos.map((a) => <button key={a} type="button" aria-pressed={a === anoVer} className={`chip ${a === anoVer ? 'ativo' : ''}`} onClick={() => setAnoVer(a)}>{a}</button>)}</div>}
        <ul className="barf-lista">
          <li><span>Total · {quilos(ano.kg)}</span><b>{euros(ano.valor)}</b></li>
          {meses.map((m) => {
            const s = somaCompras(doAno.filter((c) => c.data.startsWith(m)))
            return <li key={m}><span>{MESES[Number(m.slice(5)) - 1]} · {quilos(s.kg)}</span><b>{euros(s.valor)}</b></li>
          })}
        </ul>
      </LinhaAbre>

      <LinhaAbre titulo={`Compras: ${compras.length}`}>
        {compras.length === 0 && <p className="detalhe">Ainda sem compras.</p>}
        <ul className="barf-lista">
          {(todas ? compras : compras.slice(0, 5)).map((c) => (
            <li key={c.id}><Link to={`/barf/compra/${c.id}`}>
              <span><b>{formatarData(c.data)}</b>{c.loja && ` · ${c.loja}`}{c.sabores && <small>{c.sabores}</small>}</span>
              <span className="barf-valor"><b>{quilos(Number(c.kg))}</b><small>{c.valor === null ? '' : euros(Number(c.valor))}</small></span>
            </Link></li>
          ))}
        </ul>
        {!todas && compras.length > 5 && <button type="button" className="link" onClick={() => setTodas(true)}>Ver mais</button>}
      </LinhaAbre>

      <LinhaAbre titulo={`Quanto comem: ${g} g por dia`}>
        <QuantoComem key={JSON.stringify(config.comem)} config={config} aoGuardar={(comem) => {
          // Mudar os gramas só conta daqui para a frente: fixa primeiro o que há hoje
          const mudou = JSON.stringify(comem) !== JSON.stringify(config.comem)
          return gravar({ ...config, comem, ...(mudou && e ? { acerto_kg: Math.round(e.kg * 100) / 100, acerto_data: hoje } : {}) })
        }} />
      </LinhaAbre>
    </div>
  )
}

function QuantoComem({ config, aoGuardar }: { config: ConfigBarf; aoGuardar: (comem: ConfigBarf['comem']) => Promise<boolean> }) {
  const [linhas, setLinhas] = useState(config.comem.map((c) => ({ ...c, texto: String(c.gramas) })))
  const [guardado, setGuardado] = useState(false)
  const mudar = (i: number, x: Partial<(typeof linhas)[number]>) => { setGuardado(false); setLinhas(linhas.map((l, n) => (n === i ? { ...l, ...x } : l))) }
  const original = JSON.stringify(config.comem.map((c) => [c.nome, String(c.gramas)]))
  const mudou = JSON.stringify(linhas.map((l) => [l.nome, l.texto])) !== original
  usePorGuardar(linhas, mudou)
  return (
    <div className="formulario">
      {linhas.map((l, i) => (
        <div key={i} className="barf-come">
          {i < config.comem.length ? <strong style={{ color: l.cor }}>{l.nome}</strong> : <input value={l.nome} placeholder="Nome" aria-label="Nome" onChange={(e) => mudar(i, { nome: e.target.value })} />}
          <input type="text" inputMode="numeric" value={l.texto} aria-label={`Gramas por dia de ${l.nome || 'novo'}`} onChange={(e) => mudar(i, { texto: e.target.value.replace(/\D/g, '') })} />
          <span className="detalhe">g por dia</span>
        </div>
      ))}
      <button type="button" className="link barf-outro" onClick={() => setLinhas([...linhas, { nome: '', gramas: 0, texto: '' }])}>+ Outro cão</button>
      {mudou && <button type="button" className="botao botao-agility" onClick={async () => {
        const comem = linhas.filter((l) => l.nome.trim() && Number(l.texto) > 0).map(({ nome, texto, cor }) => ({ nome: nome.trim(), gramas: Number(texto), ...(cor ? { cor } : {}) }))
        setGuardado(await aoGuardar(comem))
      }}>Guardar</button>}
      {guardado && !mudou && <span className="guardado">Guardado ✓</span>}
    </div>
  )
}
