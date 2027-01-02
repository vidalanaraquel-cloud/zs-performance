import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useCaes } from '../lib/dados'
import { hojeISO } from '../lib/datas'
import { MINUTOS_AQUECER, contarKit, guardarTempos, lerTempos, provaDoKit, provaPerto, relogio, type DiaProva as Dia, type ItemKit, type Passo, type Tempos } from '../lib/kit'
import { Carregando, Erro, Vazio, traduzirErro } from '../componentes/Comuns'
import { EscolherUmCao } from '../componentes/FiltroCaes'
import { Voltar } from '../componentes/Voltar'

/** Dia de prova: aquecer e arrefecer cada cão, o kit e os resultados, tudo à mão (2/1/2027). */
export default function DiaProva() {
  const hoje = hojeISO()
  const caes = useCaes()
  const [dias, setDias] = useState<Dia[] | null>(null)
  const [kit, setKit] = useState<{ prontos: number; total: number } | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [escolhido, setEscolhido] = useState('')
  const [tempos, setTempos] = useState<Record<string, Tempos>>(() => lerTempos(hoje))

  useEffect(() => {
    Promise.all([
      supabase.from('competicoes').select('id, cao_id, data, estado, evento_id, nome, local, tipo_prova').gte('data', hoje).order('data'),
      supabase.from('kit_itens').select('pronto_para'),
    ]).then(([p, m]) => {
      if (p.error) { setErro(traduzirErro(p.error)); return }
      const provas = (p.data as Dia[]) ?? []
      const perto = provaPerto(provas, hoje)
      setDias(perto?.faltam === 0 ? perto.dias : [])
      if (m.data) setKit(contarKit(m.data as Pick<ItemKit, 'pronto_para'>[], provaDoKit(provas, hoje)?.chave ?? ''))
    })
  }, [hoje])

  const comProva = (caes ?? []).filter((c) => dias?.some((d) => d.cao_id === c.id))
  // Abre no cão que está a aquecer ou a arrefecer, se houver
  const cao = comProva.find((c) => c.id === escolhido) ?? comProva.find((c) => tempos[c.id]?.aContar) ?? comProva[0]
  const prova = dias?.find((d) => d.cao_id === cao?.id)
  const t: Tempos = (cao && tempos[cao.id]) || {}

  function mudar(novo: Tempos) {
    if (!cao) return
    const todos = { ...lerTempos(hoje), [cao.id]: novo }
    guardarTempos(hoje, todos)
    setTempos(todos)
  }
  const comecar = (passo: Passo) => mudar({ ...t, aContar: { passo, inicio: Date.now() } })
  function parar() {
    if (!t.aContar) return
    const { passo, inicio } = t.aContar
    const min = Math.floor((Date.now() - inicio) / 60000)
    // Menos de um minuto foi engano: não fica apontado
    mudar({ ...t, aContar: undefined, ...(min >= 1 ? { [passo]: min } : {}) })
  }

  return (
    <div className="pagina estreita tema-provas">
      <Voltar para="/">A Team</Voltar>
      <h1 className="titulo-pagina cor-texto-provas">Dia de prova</h1>
      <Erro mensagem={erro} />
      {!dias || !caes ? (erro ? null : <Carregando />) : !cao || !prova ? <Vazio titulo="Hoje não há prova" /> : (
        <>
          <p className="subtitulo">{cao.nome} · {prova.nome || prova.local || prova.tipo_prova || 'Prova'}</p>
          {comProva.length > 1 && <EscolherUmCao caes={comProva} atual={cao.id} aoMudar={setEscolhido} titulo="Cão" />}
          {t.aContar ? <AContar key={`${cao.id}${t.aContar.inicio}`} passo={t.aContar.passo} inicio={t.aContar.inicio} aoParar={parar} /> : (
            <section className="cartao dia-prova-passos">
              <div className="cabecalho-secao sem-margem"><h2>Antes da manga</h2>{t.aquecer ? <span className="guardado">✓ Aqueceu {t.aquecer} min</span> : null}</div>
              <button type="button" className="botao botao-agility confirmar-grande" onClick={() => comecar('aquecer')}>Começar a aquecer</button>
              <div className="cabecalho-secao sem-margem"><h2>Depois da manga</h2>{t.arrefecer ? <span className="guardado">✓ Arrefeceu {t.arrefecer} min</span> : null}</div>
              <button type="button" className="botao botao-secundario confirmar-grande" onClick={() => comecar('arrefecer')}>Começar a arrefecer</button>
            </section>
          )}
          <Link to="/provas/kit" className="cartao dia-prova-kit">
            <h2>Kit de prova</h2>
            {kit && kit.total > 0 && (kit.prontos === kit.total ? <span className="guardado">✓ Tudo</span> : <span className="detalhe">{kit.prontos} de {kit.total}</span>)}
          </Link>
          <Link to={`/provas/prova/${prova.evento_id ?? prova.id}`} className="botao botao-secundario confirmar-grande">Pôr resultados</Link>
        </>
      )}
    </div>
  )
}

/** Conta a partir da hora a que começou: continua certo com o telemóvel bloqueado ou noutro ecrã. */
function AContar({ passo, inicio, aoParar }: { passo: Passo; inicio: number; aoParar: () => void }) {
  const [agora, setAgora] = useState(() => Date.now())
  useEffect(() => {
    const acertar = () => setAgora(Date.now())
    const i = window.setInterval(acertar, 500)
    document.addEventListener('visibilitychange', acertar)
    return () => { window.clearInterval(i); document.removeEventListener('visibilitychange', acertar) }
  }, [])
  const seg = Math.max(0, (agora - inicio) / 1000)
  const chega = seg >= MINUTOS_AQUECER * 60
  return (
    <section className="cartao dia-prova-passos a-contar">
      <h2>{passo === 'aquecer' ? 'A aquecer' : 'A arrefecer'}</h2>
      <div className="dia-prova-tempo" role="timer">{relogio(seg)}</div>
      <div className="dia-prova-barra" aria-hidden="true"><span style={{ width: `${Math.min(100, (seg / (MINUTOS_AQUECER * 60)) * 100)}%` }} /></div>
      {chega ? <span className="guardado">✓ Já fez {MINUTOS_AQUECER} minutos</span> : <p className="detalhe">10 a 15 minutos</p>}
      <button type="button" className="botao botao-agility confirmar-grande" onClick={aoParar}>Parar</button>
    </section>
  )
}
