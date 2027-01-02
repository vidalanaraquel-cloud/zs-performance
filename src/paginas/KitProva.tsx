import { useEffect, useRef, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { esquecerPacote } from '../lib/pacote'
import { usePorGuardar } from '../lib/saida'
import { hojeISO } from '../lib/datas'
import { SEM_PROVA, TIPOS_KIT, contarKit, estaPronto, provaDoKit, type DiaProva, type ItemKit, type TipoKit } from '../lib/kit'
import { diaCurto } from '../componentes/Competicoes'
import { Carregando, Erro, traduzirErro } from '../componentes/Comuns'
import { Voltar } from '../componentes/Voltar'
import { IcLixo } from '../componentes/Icones'

/** Kit de prova (Ana, 2/1/2027): sempre aberto nas Provas, por tipo, com vistos no que já está pronto. */
export default function KitProva() {
  const hoje = hojeISO()
  const [itens, setItens] = useState<ItemKit[] | null>(null)
  const [prova, setProva] = useState<ReturnType<typeof provaDoKit>>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [aTirar, setATirar] = useState(false)

  useEffect(() => {
    Promise.all([
      supabase.from('kit_itens').select('*').order('ordem').order('criado_em'),
      supabase.from('competicoes').select('id, cao_id, data, estado, evento_id, nome, local, tipo_prova').gte('data', hoje).order('data'),
    ]).then(([m, p]) => {
      const e = m.error ?? p.error
      if (e) { setErro(traduzirErro(e)); return }
      setProva(provaDoKit((p.data as DiaProva[]) ?? [], hoje))
      setItens(m.data as ItemKit[])
    })
  }, [hoje])

  const chave = prova?.chave ?? SEM_PROVA
  const { prontos, total } = contarKit(itens ?? [], chave)

  async function alternar(i: ItemKit) {
    const novo = estaPronto(i, chave) ? null : chave
    const por = (v: string | null) => setItens((l) => (l ?? []).map((x) => (x.id === i.id ? { ...x, pronto_para: v } : x)))
    setErro(null)
    por(novo)
    esquecerPacote()
    const { error } = await supabase.from('kit_itens').update({ pronto_para: novo }).eq('id', i.id)
    if (error) { por(i.pronto_para); setErro(traduzirErro(error)) }
  }
  async function tirar(i: ItemKit) {
    if (!window.confirm(`Tirar "${i.nome}" do kit?`)) return
    const { error } = await supabase.from('kit_itens').delete().eq('id', i.id)
    if (error) return setErro(traduzirErro(error))
    esquecerPacote()
    setItens((l) => (l ?? []).filter((x) => x.id !== i.id))
  }
  async function juntar(tipo: TipoKit, nome: string): Promise<boolean> {
    const ordem = Math.max(0, ...(itens ?? []).filter((i) => i.tipo === tipo).map((i) => i.ordem)) + 1
    const { data, error } = await supabase.from('kit_itens').insert({ tipo, nome, ordem }).select('*').single()
    if (error) { setErro(traduzirErro(error)); return false }
    setErro(null)
    esquecerPacote()
    setItens((l) => [...(l ?? []), data as ItemKit])
    return true
  }

  return (
    <div className="pagina estreita tema-provas">
      <Voltar para="/provas">Provas</Voltar>
      <h1 className="titulo-pagina cor-texto-provas">Kit de prova</h1>
      <Erro mensagem={erro} />
      {!itens ? (erro ? null : <Carregando />) : (
        <>
          <p className="subtitulo">
            {prova && <>{prova.dia.nome || prova.dia.local || prova.dia.tipo_prova || 'Prova'} · {diaCurto(prova.dia.data)} · </>}
            <strong>{prontos} de {total} {prontos === 1 ? 'pronto' : 'prontos'}</strong>
          </p>
          {TIPOS_KIT.map(({ tipo, nome }) => {
            const l = itens.filter((i) => i.tipo === tipo)
            return (
              <section key={tipo} className="cartao kit-tipo">
                <div className="cabecalho-secao sem-margem">
                  <h2>{nome}</h2>
                  {l.length > 0 && l.every((i) => estaPronto(i, chave)) && <span className="guardado">✓ Tudo</span>}
                </div>
                {l.map((i) => (
                  <div key={i.id} className="kit-linha">
                    <label className={estaPronto(i, chave) ? 'pronto' : ''}>
                      <input type="checkbox" checked={estaPronto(i, chave)} onChange={() => alternar(i)} />
                      <span>{i.nome}</span>
                    </label>
                    {aTirar && <button type="button" className="botao-icone" aria-label={`Tirar ${i.nome}`} onClick={() => tirar(i)}><IcLixo tamanho={20} /></button>}
                  </div>
                ))}
                <Acrescentar onde={nome} aoJuntar={(n) => juntar(tipo, n)} />
              </section>
            )
          })}
          {total > 0 && <button type="button" className="link kit-toque" onClick={() => setATirar(!aTirar)}>{aTirar ? 'Já está' : 'Tirar coisas da lista'}</button>}
        </>
      )}
    </div>
  )
}

/** Fica aberto depois de juntar, para se escreverem várias coisas seguidas. */
function Acrescentar({ onde, aoJuntar }: { onde: string; aoJuntar: (nome: string) => Promise<boolean> }) {
  const [aberto, setAberto] = useState(false)
  const [nome, setNome] = useState('')
  const [aGuardar, setAGuardar] = useState(false)
  const caixa = useRef<HTMLInputElement>(null)
  usePorGuardar(aberto ? nome.trim() : null, aberto && nome.trim() !== '')
  async function juntar(e: FormEvent) {
    e.preventDefault()
    if (aGuardar) return
    if (!nome.trim()) { setAberto(false); return }
    setAGuardar(true)
    if (await aoJuntar(nome.trim())) setNome('')
    setAGuardar(false)
    caixa.current?.focus()
  }
  if (!aberto) return <button type="button" className="link kit-toque" onClick={() => setAberto(true)}>+ Acrescentar</button>
  return (
    <form className="acrescentar kit-juntar" onSubmit={juntar}>
      <input ref={caixa} autoFocus value={nome} maxLength={60} onChange={(e) => setNome(e.target.value)} aria-label={`Acrescentar a ${onde}`} />
      <button className="botao botao-agility" disabled={aGuardar}>{nome.trim() ? 'Juntar' : 'Fechar'}</button>
    </form>
  )
}
