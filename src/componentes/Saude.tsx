import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useVoltarFecha } from '../lib/saida'
import type { Cao } from '../lib/tipos'
import { formatarData, hojeISO } from '../lib/datas'
import { FichaFisio, IconeFisio, MarcarFisio } from './FichaFisio'
import { FISIO, contarFisio, diaSemana, iconeSaude, itensSaude, nomeRepetir, textoPrazo, tituloSaude, type ItemSaude, type RegistoSaude } from '../lib/saude'

/**
 * "✓ Feito hoje": se havia uma vez marcada, passa a feita (hoje); senão grava mais uma vez a mesma coisa,
 * com a data de hoje. A próxima data ("repetir a cada") é calculada sozinha.
 */
export async function feitoHoje(r: RegistoSaude, marcado: RegistoSaude | null = null): Promise<boolean> {
  const { error } = marcado
    ? await supabase.from('saude_registos').update({ planeado: false, data: hojeISO() }).eq('id', marcado.id)
    : await supabase.from('saude_registos').insert({ cao_id: r.cao_id, tipo: r.tipo, nome: r.nome, repetir: r.repetir, data: hojeISO() })
  if (error) { window.alert('Não foi possível guardar. Tente outra vez.'); return false }
  return true
}

/**
 * Marca a próxima vez (data escolhida; null = nenhuma). Só existe uma vez marcada de cada coisa, por isso sai a que lá estava.
 * `feitoEm` (quando se está a registar uma vez feita nesse dia): uma marcação entre esse dia e hoje ainda não aconteceu
 * nem aparece na janela, por isso fica como está (registar a sessão de ontem não apaga a de hoje).
 * Primeiro marca a nova e só depois tira a antiga: se a rede falhar a meio, não se perde a marcação.
 */
export async function marcarProxima(r: Pick<RegistoSaude, 'cao_id' | 'tipo' | 'nome'>, data: string | null, feitoEm?: string): Promise<boolean> {
  const hoje = hojeISO()
  const { data: marcadas, error } = await supabase.from('saude_registos').select('id, data').eq('cao_id', r.cao_id).eq('tipo', r.tipo).eq('nome', r.nome).eq('planeado', true)
  if (error) return false
  const mexer = ((marcadas as { id: string; data: string }[]) ?? []).filter((m) => !feitoEm || m.data <= feitoEm || m.data > hoje)
  const fica = mexer.find((m) => m.data === data)
  if (data && !fica) {
    const { error: e1 } = await supabase.from('saude_registos').insert({ cao_id: r.cao_id, tipo: r.tipo, nome: r.nome, repetir: '', data, planeado: true })
    if (e1) return false
  }
  const tirar = mexer.filter((m) => m !== fica).map((m) => m.id)
  if (!tirar.length) return true
  const { error: e2 } = await supabase.from('saude_registos').delete().in('id', tirar)
  return !e2
}

/** O que abre ao tocar: a vez MARCADA, se houver (é a que se vê); senão a última feita. Assim "Apagar" apaga o que está à vista. */
const aAbrir = (i: ItemSaude) => i.marcado ?? i.ultimo

const ETIQUETA = { emdia: 'Em dia', sem: 'Não repete' }

/** Secção "Saúde" na página de cada cão: a última vez de cada coisa, a próxima e o estado. */
export function SecaoSaude({ cao, aoMudar }: { cao: Cao; aoMudar?: () => void }) {
  const hoje = hojeISO()
  const [registos, setRegistos] = useState<RegistoSaude[] | null>(null)
  const [versao, setVersao] = useState(0)
  useEffect(() => {
    supabase.from('saude_registos').select('*').eq('cao_id', cao.id).order('data', { ascending: false })
      .then(({ data }) => setRegistos((data as RegistoSaude[]) ?? []))
  }, [cao.id, versao])

  // As sessões de fisio sem data marcada ficam só no quadro "Fisio" (contagem + um toque)
  const todos = registos ? itensSaude(registos, hoje).filter((i) => !(i.ultimo.tipo === 'fisioterapia' && i.estado === 'sem')) : []
  // Sessão de fisio marcada e ainda longe: aparece só no quadro Fisio (não se repete na lista)
  const fisioMarcada = todos.find((i) => i.ultimo.tipo === 'fisioterapia' && i.marcado && i.estado === 'emdia')
  const itens = todos.filter((i) => i !== fisioMarcada)
  // O que está "Em dia" fica num só cartão, uma linha por coisa; só o que pede atenção tem cartão próprio
  const emDia = itens.filter((i) => i.estado === 'emdia')
  const outros = itens.filter((i) => i.estado !== 'emdia')
  return (
    <section className="secao">
      <div className="cabecalho-secao">
        <h2>🩺 Saúde</h2>
        <Link to={`/agility/${cao.id}/saude/novo`} className="link">+ Registar</Link>
      </div>
      {registos && itens.length === 0 && (
        <Link to={`/agility/${cao.id}/saude/novo`} className="cartao vazio-saude">
          Ainda sem vacinas, desparasitações ou exames. <b>Registar a primeira</b>
        </Link>
      )}
      {registos && <QuadroFisio cao={cao} registos={registos} marcada={fisioMarcada} aoMudar={() => { setVersao((v) => v + 1); aoMudar?.() }} />}
      <div className="saude-lista">
        {outros.map((i) => <LinhaSaude key={i.ultimo.id} item={i} aoFazer={() => setVersao((v) => v + 1)} />)}
        {emDia.length > 0 && (
          <div className="cartao saude-emdia-lista">
            <div className="saude-emdia-titulo">✓ Em dia</div>
            {emDia.map((i) => (
              <Link key={i.ultimo.id} to={`/agility/${i.ultimo.cao_id}/saude/${aAbrir(i).id}`} className="saude-emdia-linha">
                <span aria-hidden>{iconeSaude(i.ultimo.tipo)}</span>
                <span className="saude-emdia-nome">{tituloSaude(i.ultimo)}</span>
                {i.proxima && <span className="detalhe">{formatarData(i.proxima)}</span>}
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

function LinhaSaude({ item, aoFazer }: { item: ItemSaude; aoFazer: () => void }) {
  const r = item.ultimo
  const [aGuardar, setAGuardar] = useState(false)
  return (
    <div className={`cartao saude-item saude-${item.estado}`}>
      <Link to={`/agility/${r.cao_id}/saude/${aAbrir(item).id}`} className="saude-toque">
        <span className="saude-icone" aria-hidden>{iconeSaude(r.tipo)}</span>
        <span className="saude-texto">
          <strong>{tituloSaude(r)}</strong>
          {item.vezes > 0 && <span>Última {formatarData(r.data).slice(0, 5)}{r.repetir && !item.marcado ? ` · ${nomeRepetir(r.repetir)}` : ''}</span>}
          {item.proxima && <span className={item.estado === 'atraso' ? 'saude-vermelho' : ''}>{item.estado === 'emdia' ? <>{item.marcado ? '📅 Marcada' : 'Próxima'} <b>{diaSemana(item.proxima)} {formatarData(item.proxima)}</b></> : textoPrazo(item)}</span>}
          {r.nota && !item.marcado && <span>{r.nota}</span>}
        </span>
      </Link>
      {(item.estado === 'atraso' || item.estado === 'breve') && !(item.marcado && (item.dias ?? 0) > 0)
        ? <button type="button" className="botao botao-agility saude-feito" disabled={aGuardar} onClick={async () => { setAGuardar(true); if (await feitoHoje(r, item.marcado)) aoFazer(); setAGuardar(false) }}>✓ Feito hoje</button>
        : <span className={`etiqueta saude-etiqueta ${item.estado === 'sem' ? 'cinza' : ''}`}>{item.marcado ? 'Marcada' : ETIQUETA[item.estado as 'emdia' | 'sem']}</span>}
    </div>
  )
}

/**
 * Quadro "Fisio": tocar em Clínica / Laser / Massagem abre uma janela para escolher o dia, os minutos
 * e as zonas (no desenho do cão). Cada botão mostra quantas vezes foi este mês e este ano.
 */
function QuadroFisio({ cao, registos, marcada, aoMudar }: { cao: Cao; registos: RegistoSaude[]; marcada?: ItemSaude; aoMudar: () => void }) {
  const hoje = hojeISO()
  const contas = contarFisio(registos, hoje)
  const [aberto, setAberto] = useState<string | null>(null)
  const [feito, setFeito] = useState<{ id: string; nome: string; texto: string; antes: RegistoSaude[] } | null>(null)
  const ano = hoje.slice(0, 4)

  const [marcar, setMarcar] = useState(false)
  const [lista, setLista] = useState(false)

  async function guardar(nome: string, v: { data: string; nota: string | null; peso: number | null; seguro: boolean; proxima: string | null }) {
    const f = FISIO.find((x) => x.nome === nome)!
    // A sessão que estava marcada para este dia (ou antes) passa a feita; senão grava uma nova
    const marcada = registos.find((r) => r.planeado && r.tipo === 'fisioterapia' && r.nome === nome && r.data <= v.data)
    // Como estavam as marcações, para o "Desfazer" deixar tudo como antes
    const antes = registos.filter((r) => r.planeado && r.tipo === 'fisioterapia' && r.nome === nome)
    const linha = { cao_id: cao.id, tipo: 'fisioterapia', nome, repetir: '', data: v.data, nota: v.nota, peso: v.peso, seguro: v.seguro, planeado: false }
    const { data, error } = marcada
      ? await supabase.from('saude_registos').update(linha).eq('id', marcada.id).select('id').single()
      : await supabase.from('saude_registos').insert(linha).select('id').single()
    if (error) return window.alert('Não foi possível guardar. Tente outra vez.')
    if (!(await marcarProxima({ cao_id: cao.id, tipo: 'fisioterapia', nome }, v.proxima, v.data))) window.alert('A próxima sessão não ficou marcada. Tente outra vez.')
    setAberto(null)
    setFeito({
      id: (data as { id: string }).id, nome, antes,
      texto: `${f.curto}${v.data === hoje ? ' hoje' : ` a ${formatarData(v.data).slice(0, 5)}`}${v.nota ? ` · ${v.nota}` : ''}${v.peso ? ` · ${String(v.peso).replace('.', ',')} kg` : ''}${v.proxima ? `. Próxima: ${diaSemana(v.proxima)} ${formatarData(v.proxima).slice(0, 5)}` : ''}`,
    })
    aoMudar()
  }
  async function guardarMarcada(nome: string, data: string) {
    if (!(await marcarProxima({ cao_id: cao.id, tipo: 'fisioterapia', nome }, data))) return window.alert('Não foi possível guardar. Tente outra vez.')
    setMarcar(false)
    aoMudar()
  }
  async function desfazer() {
    if (!feito) return
    // Tira a sessão (e a próxima, se foi marcada agora) e volta a pôr as marcações que havia
    const { data: marcadas, error: e1 } = await supabase.from('saude_registos').select('id').eq('cao_id', cao.id).eq('tipo', 'fisioterapia').eq('nome', feito.nome).eq('planeado', true)
    const { error: e2 } = e1 ? { error: e1 } : feito.antes.length ? await supabase.from('saude_registos').upsert(feito.antes) : { error: null }
    const ficam = feito.antes.map((r) => r.id)
    const tirar = [feito.id, ...((marcadas as { id: string }[] | null) ?? []).map((m) => m.id)].filter((id) => !ficam.includes(id))
    const { error: e3 } = e2 || !tirar.length ? { error: e2 } : await supabase.from('saude_registos').delete().in('id', tirar)
    if (e3) window.alert('Não foi possível desfazer. Tente outra vez.')
    else setFeito(null)
    aoMudar()
  }
  const ultimas = (FISIO.map((f) => contas[f.nome].ultimo).filter(Boolean) as RegistoSaude[]).sort((a, b) => b.data.localeCompare(a.data))

  return (
    <div className="cartao fisio-quadro">
      <div className="fisio-cabecalho">
        <strong>🩺 Fisio</strong>
        <span>Toque para registar</span>
      </div>
      <div className="fisio-botoes">
        {FISIO.map((f) => {
          const c = contas[f.nome]
          return (
            <button key={f.nome} type="button" className={`fisio-botao ${f.nome === 'Laser em casa' ? 'fisio-laser' : ''}`} onClick={() => { setFeito(null); setAberto(f.nome) }}>
              <span className="fisio-icone"><IconeFisio nome={f.nome} /></span>
              <span className="fisio-nome">{f.curto}</span>
              <span className="fisio-conta"><b>{c.mes}</b> este mês</span>
              <span className="fisio-conta">{c.ano} em {ano}</span>
            </button>
          )
        })}
      </div>
      {feito
        ? <p className="fisio-feito">✓ Registado: {feito.texto}. <button type="button" className="link" onClick={desfazer}>Desfazer</button></p>
        : ultimas.length > 0 && <p className="fisio-rodape">Última: {formatarData(ultimas[0].data).slice(0, 5)} · {FISIO.find((f) => f.nome === ultimas[0].nome)?.curto ?? ultimas[0].nome}{ultimas[0].nota ? ` · ${ultimas[0].nota}` : ''} · <button type="button" className="link" onClick={() => setLista(true)}>Ver todas</button></p>}
      {!feito && (marcada?.proxima
        ? <p className="fisio-marcar"><Link to={`/agility/${cao.id}/saude/${aAbrir(marcada).id}`} className="link">📅 {tituloSaude(marcada.ultimo).replace('Fisio · ', '')} marcada <b>{diaSemana(marcada.proxima)} {formatarData(marcada.proxima)}</b></Link></p>
        : <p className="fisio-marcar"><button type="button" className="link" onClick={() => setMarcar(true)}>📅 Marcar sessão</button></p>)}
      {lista && <ListaFisio cao={cao} registos={registos} aoFechar={() => setLista(false)} />}
      {marcar && <MarcarFisio nomeCao={cao.nome} aoGuardar={guardarMarcada} aoFechar={() => setMarcar(false)} />}
      {aberto && <FichaFisio nome={aberto} nomeCao={cao.nome} anterior={contas[aberto]?.ultimo ?? null} marcada={registos.find((r) => r.planeado && r.tipo === 'fisioterapia' && r.nome === aberto && r.data > hoje)?.data ?? null} aoGuardar={(v) => guardar(aberto, v)} aoFechar={() => setAberto(null)} />}
    </div>
  )
}

/**
 * "Ver todas": todas as sessões de fisio já feitas (Clínica, Laser, Massagem), da mais recente para a mais antiga.
 * Tocar numa abre-a para ver ou corrigir (o que fez, zonas, minutos, peso) ou apagar.
 */
function ListaFisio({ cao, registos, aoFechar }: { cao: Cao; registos: RegistoSaude[]; aoFechar: () => void }) {
  const [filtro, setFiltro] = useState<string | null>(null)
  useVoltarFecha(aoFechar)
  const feitas = registos
    .filter((r) => r.tipo === 'fisioterapia' && !r.planeado && (!filtro || r.nome === filtro))
    .sort((a, b) => b.data.localeCompare(a.data) || b.criado_em.localeCompare(a.criado_em))
  return (
    <div className="confirmar-fundo" onClick={aoFechar}>
      <div className="confirmar-caixa ficha-fisio" role="dialog" aria-modal="true" aria-labelledby="lista-fisio-titulo" onClick={(e) => e.stopPropagation()}>
        <h2 id="lista-fisio-titulo">🩺 Sessões de fisio · {cao.nome}</h2>
        <div className="chips">
          <button type="button" aria-pressed={!filtro} className={`chip ${!filtro ? 'ativo' : ''}`} onClick={() => setFiltro(null)}>Todas</button>
          {FISIO.map((f) => (
            <button key={f.nome} type="button" aria-pressed={filtro === f.nome} className={`chip ${filtro === f.nome ? 'ativo' : ''}`} onClick={() => setFiltro(f.nome)}>{f.curto}</button>
          ))}
        </div>
        {feitas.length === 0 ? <p className="detalhe">Ainda sem sessões.</p> : (
          <ul className="lista-fisio">
            {feitas.map((r) => {
              const f = FISIO.find((x) => x.nome === r.nome)
              return (
                <li key={r.id}>
                  <Link to={`/agility/${cao.id}/saude/${r.id}`}>
                    <span className="lista-fisio-topo"><b>{formatarData(r.data).slice(0, 5)}</b> · {f?.curto ?? r.nome}{r.peso != null ? ` · ⚖️ ${String(r.peso).replace('.', ',')} kg` : ''}</span>
                    {r.nota && <span className="detalhe">{r.nota}</span>}
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
        <p className="detalhe">Toque numa sessão para ver ou corrigir.</p>
        <button type="button" className="botao botao-secundario confirmar-grande" onClick={aoFechar}>Fechar</button>
      </div>
    </div>
  )
}
