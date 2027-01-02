import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { Perguntar } from '../componentes/Perguntar'
import { useNavegarGuardado, usePorGuardar } from '../lib/saida'
import { dataCurta, hojeISO, somarDias } from '../lib/datas'
import { chegaEm, euros, kgEmbalagens, lerNumero, quilos, soAlgarismos, type CompraBarf } from '../lib/barf'
import { Carregando, Erro, traduzirErro } from '../componentes/Comuns'
import { Voltar } from '../componentes/Voltar'
import { IcLixo } from '../componentes/Icones'

/** Registar (ou corrigir) uma compra: quilos, valor e pronto. */
export default function BarfCompra() {
  const { id } = useParams()
  const nova = !id || id === 'nova'
  const navegar = useNavegarGuardado()
  // O dia em que se abriu a página: passar da meia-noite com ela aberta não apaga o que está escrito
  const [hoje] = useState(hojeISO)
  const [lojas, setLojas] = useState<string[] | null>(null)
  const [loja, setLoja] = useState('')
  const [escrever, setEscrever] = useState(false)
  const [grandes, setGrandes] = useState('')
  const [pequenas, setPequenas] = useState('')
  // Ao corrigir uma compra, ou em lojas com outros tamanhos, escrevem-se logo os quilos
  const [emQuilos, setEmQuilos] = useState(!nova)
  const [kg, setKg] = useState('')
  const [valor, setValor] = useState('')
  const [data, setData] = useState(hoje)
  const [outroDia, setOutroDia] = useState(false)
  const [sabores, setSabores] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [aGuardar, setAGuardar] = useState(false)
  const [semValor, setSemValor] = useState(false)
  const campoValor = useRef<HTMLInputElement>(null)

  useEffect(() => {
    supabase.from('barf_compras').select('*').order('data', { ascending: false }).then(({ data: d, error }) => {
      if (error) setErro(traduzirErro(error))
      const l = (d as CompraBarf[]) ?? []
      const nomes = [...new Set(l.map((c) => c.loja).filter(Boolean))]
      const c = nova ? null : l.find((x) => x.id === id)
      if (!nova && !c && !error) setErro('Esta compra já não existe.')
      setLoja(c ? c.loja : nomes[0] ?? '')
      setEscrever(nomes.length === 0)
      if (c) {
        setKg(String(c.kg).replace('.', ',')); setValor(c.valor === null ? '' : String(c.valor).replace('.', ','))
        setData(c.data); setSabores(c.sabores ?? '')
        setOutroDia(c.data !== hoje && c.data !== somarDias(hoje, -1))
      }
      setLojas(nomes)
    })
  }, [id, nova, hoje])

  usePorGuardar(lojas && [loja, grandes, pequenas, kg, valor, data, sabores])

  if (!lojas) return <div className="pagina estreita"><Carregando /></div>

  const nKg = emQuilos ? lerNumero(kg) : kgEmbalagens(grandes, pequenas)
  const nValor = lerNumero(valor)

  async function guardar(mesmoSemValor = false) {
    setSemValor(false)
    if (nKg === null || nKg <= 0 || nKg >= 1000) return setErro(emQuilos ? 'Escreva os quilos, por exemplo 22,5.' : 'Escreva quantas embalagens encomendou.')
    if (valor.trim() && (nValor === null || nValor < 0)) return setErro('O valor não está certo. Exemplo: 113,81.')
    if (data > hoje) return setErro('A compra tem de ser de hoje ou de antes.')
    if (!valor.trim() && !mesmoSemValor) { setErro(null); return setSemValor(true) }
    setAGuardar(true); setErro(null)
    const linha = { data, loja: loja.trim(), kg: nKg, valor: nValor, sabores: sabores.trim() || null }
    const { error } = nova ? await supabase.from('barf_compras').insert(linha) : await supabase.from('barf_compras').update(linha).eq('id', id!)
    setAGuardar(false)
    if (error) return setErro(traduzirErro(error))
    navegar('/barf', { replace: true })
  }

  async function apagar() {
    if (!window.confirm('Apagar esta compra?')) return
    const { error } = await supabase.from('barf_compras').delete().eq('id', id!)
    if (error) return setErro(traduzirErro(error))
    navegar('/barf', { replace: true })
  }

  const ontem = somarDias(hoje, -1)
  return (
    <div className="pagina estreita">
      <Voltar para="/barf">BARF</Voltar>
      <h1 className="titulo-pagina">{nova ? 'Encomendei BARF' : 'Compra'}</h1>
      <div className="formulario">
        <section className="cartao formulario">
          {!emQuilos && (
            <div className="barf-dois">
              <label>De 2 kg<input type="text" inputMode="numeric" value={grandes} onChange={(e) => setGrandes(soAlgarismos(e.target.value))} placeholder="Quantas" /></label>
              <label>De 500 g<input type="text" inputMode="numeric" value={pequenas} onChange={(e) => setPequenas(soAlgarismos(e.target.value))} placeholder="Quantas" /></label>
            </div>
          )}
          <div className={emQuilos ? 'barf-dois' : ''}>
            {emQuilos && <label>Quilos<input type="text" inputMode="decimal" value={kg} onChange={(e) => setKg(e.target.value)} placeholder="kg" /></label>}
            <label>Valor<input ref={campoValor} type="text" inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="€" /></label>
          </div>
          {nKg !== null && nKg > 0 && <p className="detalhe">{quilos(nKg)}{nValor !== null && nValor > 0 && ` · ${euros(nValor / nKg)} por kg`}</p>}
          {nova && <button type="button" className="link barf-outro" onClick={() => setEmQuilos(!emQuilos)}>{emQuilos ? 'Escrever em embalagens' : 'Outro tamanho? Escrever em quilos'}</button>}
          <fieldset><legend>Onde?</legend>
            <div className="chips">
              {lojas.map((l) => <button key={l} type="button" aria-pressed={!escrever && loja === l} className={`chip ${!escrever && loja === l ? 'ativo' : ''}`} onClick={() => { setEscrever(false); setLoja(l) }}>{l}</button>)}
              <button type="button" aria-pressed={escrever} className={`chip ${escrever ? 'ativo' : ''}`} onClick={() => { setEscrever(true); setLoja('') }}>+ outra</button>
            </div>
            {escrever && <input value={loja} onChange={(e) => setLoja(e.target.value)} placeholder="Nome da loja" aria-label="Nome da loja" />}
          </fieldset>
          <fieldset><legend>Quando encomendou?</legend>
            <div className="chips">
              <button type="button" aria-pressed={!outroDia && data === hoje} className={`chip ${!outroDia && data === hoje ? 'ativo' : ''}`} onClick={() => { setOutroDia(false); setData(hoje) }}>Hoje</button>
              <button type="button" aria-pressed={!outroDia && data === ontem} className={`chip ${!outroDia && data === ontem ? 'ativo' : ''}`} onClick={() => { setOutroDia(false); setData(ontem) }}>Ontem</button>
              <button type="button" aria-pressed={outroDia} className={`chip ${outroDia ? 'ativo' : ''}`} onClick={() => setOutroDia(true)}>Outro dia</button>
            </div>
            {outroDia && <input type="date" value={data} max={hoje} aria-label="Dia" onChange={(e) => e.target.value && setData(e.target.value)} />}
            <p className="detalhe">Chega {dataCurta(chegaEm(data)).toLowerCase()}</p>
          </fieldset>
          <details className="mais-notas" open={!nova && !!sabores ? true : undefined}>
            <summary>Sabores (opcional)</summary>
            <input value={sabores} onChange={(e) => setSabores(e.target.value)} placeholder="Ex.: 4 kg Pollo, 6 kg Pavo" aria-label="Sabores" />
          </details>
        </section>
        <Erro mensagem={erro} />
        <div className="acoes">
          <button type="button" className="botao botao-agility" disabled={aGuardar} onClick={() => guardar()}>Guardar</button>
          {!nova && <button type="button" className="botao botao-perigo" onClick={apagar}><IcLixo tamanho={16} /> Apagar</button>}
        </div>
      </div>
      {semValor && (
        <Perguntar titulo="Falta o valor" texto="Sem ele, esta compra não entra nos gastos." aoFechar={() => setSemValor(false)}>
          <button type="button" className="botao botao-agility confirmar-grande" onClick={() => { setSemValor(false); campoValor.current?.focus() }}>Escrever</button>
          <button type="button" className="botao botao-secundario confirmar-grande" onClick={() => guardar(true)}>Guardar assim</button>
        </Perguntar>
      )}
    </div>
  )
}
