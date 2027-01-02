import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useNavegarGuardado, usePorGuardar } from '../lib/saida'
import { useAuth } from '../lib/auth'
import { apagarFoto, enviarFoto } from '../lib/fotos'
import { useCaes } from '../lib/dados'
import { dataCurta, hojeISO, somarDias } from '../lib/datas'
import { tiposProva, nomeEstadoCompeticao, naoAconteceu, porAcontecer, type Anexo, type Competicao, type EstadoCompeticao, type Manga } from '../lib/tipos'
import { Carregando, Erro, traduzirErro } from '../componentes/Comuns'
import { Voltar, VoltarSemGuardar } from '../componentes/Voltar'
import { CartaoManga, Escolha, ListaJuizes, Miniatura, grauDoCao, limparJuizes, mangaVazia, novaManga, texto, type FotoNova, type MangaRascunho } from '../componentes/Mangas'
import { IcCamara, IcLixo, IcMais } from '../componentes/Icones'
import { AvisoDatas } from '../componentes/AvisoDatas'

type Dia = { chave: string; linha: Partial<Competicao> & { data: string; estado: EstadoCompeticao }; mangas: MangaRascunho[] }

const mangasIniciais = () => [novaManga('agility', 0), novaManga('jumping', 1)]

/** Uma prova (o fim de semana): os dados comuns em cima e, por baixo, cada data com as suas mangas. */
export default function ProvaEvento() {
  const { chave } = useParams()
  const navegar = useNavegarGuardado()
  const { utilizador } = useAuth()
  const caes = useCaes()
  const inputFoto = useRef<HTMLInputElement>(null)
  const hoje = hojeISO()

  const [comum, setComum] = useState<{ cao_id: string; nome: string; organizador: string; local: string; tipo_prova: string | null; juizes: string[]; evento_id: string | null } | null>(null)
  const [dias, setDias] = useState<Dia[]>([])
  const [apagados, setApagados] = useState<string[]>([])
  const [anexos, setAnexos] = useState<Anexo[]>([])
  const [removidos, setRemovidos] = useState<Anexo[]>([])
  const [fotosNovas, setFotosNovas] = useState<FotoNova[]>([])
  const [erro, setErro] = useState<string | null>(null)
  const [aGuardar, setAGuardar] = useState(false)
  const originais = useRef(new Map<string, { data: string; estado: EstadoCompeticao }>())

  useEffect(() => {
    supabase.from('competicoes').select('*, competicao_mangas(*)').or(`evento_id.eq.${chave},id.eq.${chave}`).order('data').then(({ data, error }) => {
      if (error || !data?.length) { setErro(error ? traduzirErro(error) : 'Prova não encontrada.'); return }
      const linhas = data as Competicao[]
      originais.current = new Map(linhas.map((l) => [l.id, { data: l.data, estado: l.estado }]))
      const p = linhas[0]
      setComum({ cao_id: p.cao_id, nome: p.nome ?? '', organizador: p.organizador ?? '', local: p.local ?? '', tipo_prova: p.tipo_prova, juizes: p.juizes ?? [], evento_id: p.evento_id })
      setDias(linhas.map(({ competicao_mangas, ...linha }) => {
        const ms = [...(competicao_mangas ?? [])].sort((a, b) => a.ordem - b.ordem).map((m) => ({ ...m, chave: m.id ?? crypto.randomUUID() }))
        return { chave: linha.id, linha, mangas: ms.length ? ms : mangasIniciais() }
      }))
      supabase.from('anexos').select('*').in('competicao_id', linhas.map((l) => l.id)).order('criado_em').then(({ data: a }) => setAnexos(a ?? []))
    })
  }, [chave])

  usePorGuardar(comum && caes ? [comum, dias, apagados, removidos.length, fotosNovas.length] : null)

  const previas = useRef<string[]>([])
  useEffect(() => () => previas.current.forEach((u) => URL.revokeObjectURL(u)), [])

  if (erro && !comum) return <div className="pagina estreita"><Erro mensagem={erro} /></div>
  if (!comum || !caes) return <div className="pagina"><Carregando /></div>
  const cao = caes.find((c) => c.id === comum.cao_id)
  const voltarPara = `/provas?cao=${comum.cao_id}`

  const mudarDia = (k: string, d: Partial<Dia['linha']>) => setDias(dias.map((x) => (x.chave === k ? { ...x, linha: { ...x.linha, ...d } } : x)))
  const mudarMangas = (k: string, f: (ms: MangaRascunho[]) => MangaRascunho[]) => setDias(dias.map((x) => (x.chave === k ? { ...x, mangas: f(x.mangas) } : x)))
  // A inscrição faz-se pelo visto na lista; aqui só se diz como correu cada data.
  const resultado: EstadoCompeticao[] = ['realizada', 'cancelada', 'nao_foi']
  // Resultados só depois de inscrita e a partir do dia da prova
  const podeResultados = (d: Dia) => d.linha.estado === 'realizada' || (d.linha.estado === 'inscrita' && d.linha.data <= hoje)
  const nomeBotao = (s: EstadoCompeticao, data?: string) => (s === 'realizada' ? 'Resultados' : nomeEstadoCompeticao(s, data))
  /**
   * Ao mudar a data de um dia, o estado fica coerente:
   * data futura → Planeada (a não ser que a Ana já se tivesse inscrito numa data futura);
   * data de hoje ou passada → Inscrita (como numa prova nova). Realizada, Cancelada e Não vou ficam como estão.
   */
  function estadoAoMudarData(d: Dia, nova: string): EstadoCompeticao {
    const s = d.linha.estado
    if (!porAcontecer(s)) return s
    const original = d.linha.id ? originais.current.get(d.linha.id) : undefined
    const inscritaAMao = original?.estado === 'inscrita' && original.data > hoje
    if (nova > hoje) return inscritaAMao ? 'inscrita' : 'planeada'
    return 'inscrita'
  }
  function acrescentarDia() {
    const ultima = dias[dias.length - 1]?.linha.data ?? hoje
    const data = somarDias(ultima, 1)
    setDias([...dias, { chave: crypto.randomUUID(), linha: { data, estado: data > hoje && dias[0]?.linha.estado !== 'inscrita' ? 'planeada' : 'inscrita' }, mangas: mangasIniciais() }])
  }
  function tirarDia(d: Dia) {
    if (dias.length === 1) return
    if (d.linha.id && !window.confirm(`Tirar o dia ${dataCurta(d.linha.data)} desta prova?`)) return
    if (d.linha.id) setApagados([...apagados, d.linha.id])
    setDias(dias.filter((x) => x.chave !== d.chave))
  }
  function juntarFotos(lista: FileList | null) {
    if (!lista) return
    const novas = Array.from(lista).map((f) => ({ chave: crypto.randomUUID(), ficheiro: f, previa: URL.createObjectURL(f) }))
    previas.current.push(...novas.map((f) => f.previa))
    setFotosNovas([...fotosNovas, ...novas])
  }

  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (!utilizador || !comum) return
    // Um dia que já tinha resultados e deixou de ser "Resultados": as mangas dele são apagadas, por isso pergunta primeiro
    const perdem = dias.filter((d) => d.linha.estado !== 'realizada' && d.linha.id && originais.current.get(d.linha.id)?.estado === 'realizada' && d.mangas.some((m) => m.id))
    if (perdem.length && !window.confirm(`Isto apaga os resultados de ${perdem.map((d) => dataCurta(d.linha.data)).join(' e ')}. Continuar?`)) return
    setAGuardar(true); setErro(null)
    try {
      const evento_id = comum.evento_id ?? chave!
      const partilhado = { evento_id, cao_id: comum.cao_id, nome: texto(comum.nome), organizador: texto(comum.organizador), local: texto(comum.local), tipo_prova: comum.tipo_prova, juizes: limparJuizes(comum.juizes) }
      const ids: string[] = []
      for (const d of dias) {
        const realizada = d.linha.estado === 'realizada'
        const dados = { ...partilhado, data: d.linha.data, estado: d.linha.estado, notas: texto(d.linha.notas) }
        let id = d.linha.id
        if (id) {
          // Prova antiga sem grau: fica com o grau do perfil (para os pontos contarem)
          const comGrau = d.linha.grau ? dados : { ...dados, grau: grauDoCao(cao?.grau_competicao) }
          const { error } = await supabase.from('competicoes').update(comGrau).eq('id', id)
          if (error) throw error
        } else {
          const { data, error } = await supabase.from('competicoes').insert({ ...dados, grau: dias[0]?.linha.grau ?? grauDoCao(cao?.grau_competicao), categoria: dias[0]?.linha.categoria ?? cao?.categoria_competicao ?? null }).select('id').single()
          if (error) throw error
          id = data.id as string
        }
        ids.push(id)

        // Mangas: só numa data realizada (as vazias ficam de fora)
        const aGravar = realizada ? d.mangas.filter((m) => !mangaVazia(m)) : []
        const manter = aGravar.filter((m) => m.id).map((m) => m.id!)
        let apagar = supabase.from('competicao_mangas').delete().eq('competicao_id', id)
        if (manter.length) apagar = apagar.not('id', 'in', `(${manter.join(',')})`)
        const { error: e1 } = await apagar
        if (e1) throw e1
        for (const [ordem, m] of aGravar.entries()) {
          const el = m.eliminado
          const linha = {
            competicao_id: id, ordem, tipo: m.tipo, nome: m.tipo === 'outra' ? texto(m.nome) : null, outra_de: m.tipo === 'outra' ? m.outra_de : null, juiz: texto(m.juiz),
            // Eliminado: só ficam as estrelas e a nota
            faltas: el ? null : m.faltas, faltas_obstaculos: el ? [] : m.faltas_obstaculos ?? [], recusas: el ? null : m.recusas, eliminado: el,
            eliminacao_motivos: el ? m.eliminacao_motivos ?? [] : [], eliminacao_onde: el ? m.eliminacao_onde ?? [] : [], eliminacao_outro: el ? texto(m.eliminacao_outro) : null, tempo: el ? null : m.tempo, velocidade: el ? null : m.velocidade, penalizacao_tempo: el ? null : m.penalizacao_tempo,
            lugar: el ? null : m.lugar, participantes: el ? null : m.participantes, qualificacao: el ? null : m.qualificacao, estrelas: m.estrelas, nota: texto(m.nota),
          }
          const { error } = m.id ? await supabase.from('competicao_mangas').update(linha).eq('id', m.id) : await supabase.from('competicao_mangas').insert(linha)
          if (error) throw error
        }
      }
      if (apagados.length) {
        const { error } = await supabase.from('competicoes').delete().in('id', apagados)
        if (error) throw error
      }
      for (const a of removidos) {
        const { error } = await supabase.from('anexos').delete().eq('id', a.id)
        if (error) throw error
        await apagarFoto(a.caminho)
      }
      const novos: { tipo: 'foto'; caminho: string; competicao_id: string }[] = []
      for (const f of fotosNovas) novos.push({ tipo: 'foto', caminho: await enviarFoto(utilizador.id, 'competicoes', f.ficheiro), competicao_id: ids[0] })
      if (novos.length) {
        const { error } = await supabase.from('anexos').insert(novos)
        if (error) throw error
      }
      navegar(voltarPara)
    } catch (err) {
      setErro(traduzirErro(err))
      setAGuardar(false)
    }
  }

  async function apagarProva() {
    if (!window.confirm('Apagar esta prova e todas as suas datas? Esta ação não pode ser desfeita.')) return
    const existentes = dias.map((d) => d.linha.id).filter(Boolean) as string[]
    const { error } = await supabase.from('competicoes').delete().in('id', [...existentes, ...apagados])
    if (error) return setErro(traduzirErro(error))
    // O que se escolheu treinar depois desta prova sai com ela
    await supabase.from('focos_treino').delete().in('prova_chave', [...new Set([comum!.evento_id ?? chave!, ...existentes])])
    // E os vistos do Kit que eram para ela
    await supabase.from('kit_itens').update({ pronto_para: null }).in('pronto_para', [...new Set([comum!.evento_id ?? chave!, ...existentes])])
    for (const a of anexos) await apagarFoto(a.caminho)
    navegar(voltarPara)
  }

  const algumaRealizada = dias.some((d) => d.linha.estado === 'realizada')
  const graus = [dias[0]?.linha.grau ? `Grau ${dias[0].linha.grau}` : null, dias[0]?.linha.categoria].filter(Boolean).join(' · ')

  return (
    <div className="pagina estreita tema-provas">
      <Voltar para={voltarPara}>Competições{cao ? ` de ${cao.nome}` : ''}</Voltar>
      <h1 className="titulo-pagina cor-texto-agility">{comum.nome || 'Prova'}</h1>
      <p className="subtitulo">{[cao?.nome, graus].filter(Boolean).join(' · ')}</p>

      <form className="formulario" onSubmit={guardar}>
        <section className="cartao formulario">
          <label>Nome da prova
            <input value={comum.nome} onChange={(e) => setComum({ ...comum, nome: e.target.value })} />
          </label>
          <label>Clube organizador
            <input value={comum.organizador} onChange={(e) => setComum({ ...comum, organizador: e.target.value })} />
          </label>
          <fieldset>
            <legend>Tipo de prova</legend>
            <Escolha rotulo="Tipo de prova" valor={comum.tipo_prova} aoMudar={(v) => setComum({ ...comum, tipo_prova: v })} opcoes={tiposProva(dias.map((d) => d.linha.data), comum.tipo_prova).map((t) => ({ v: t, n: t }))} />
          </fieldset>
          <ListaJuizes valor={comum.juizes} aoMudar={(v) => setComum({ ...comum, juizes: v })} />
          <details className="mais-detalhes">
            <summary>Mais detalhes (local)</summary>
            <label>Local
              <input value={comum.local} onChange={(e) => setComum({ ...comum, local: e.target.value })} placeholder="Ex.: Leiria" />
            </label>
          </details>
        </section>

        {dias.map((d) => (
          <section key={d.chave} className={`cartao formulario dia-prova-cartao ${d.linha.estado === 'realizada' ? 'borda-realizado' : ''}`}>
            <div className="cabecalho-secao sem-margem">
              <h2>{dataCurta(d.linha.data)}</h2>
              {dias.length > 1 && <button type="button" className="link perigo" onClick={() => tirarDia(d)}>Tirar data</button>}
            </div>
            <label>Data
              <input type="date" value={d.linha.data} onChange={(e) => e.target.value && mudarDia(d.chave, { data: e.target.value, estado: estadoAoMudarData(d, e.target.value) })} />
            </label>
            <div className="segmentos" role="radiogroup" aria-label={`Estado de ${dataCurta(d.linha.data)}`}>
              {resultado.filter((s) => s !== 'realizada' || podeResultados(d)).map((s) => (
                <button type="button" key={s} role="radio" aria-checked={d.linha.estado === s} className={`seg-${s} ${d.linha.estado === s ? 'ativo' : ''}`}
                  onClick={() => mudarDia(d.chave, { estado: d.linha.estado === s ? (d.linha.data > hoje ? 'planeada' : 'inscrita') : s })}>
                  {nomeBotao(s, d.linha.data)}
                </button>
              ))}
            </div>
            {porAcontecer(d.linha.estado) && (d.linha.estado !== 'inscrita'
              ? <p className="detalhe">Ainda não está inscrita. Marque o visto <strong>Inscrever</strong> na lista de competições para poder pôr os resultados.</p>
              : d.linha.data > hoje
                ? <p className="detalhe">Inscrita. Os resultados ficam disponíveis no dia da prova.</p>
                : <p className="detalhe">Para pôr os resultados, toque em <strong>Resultados</strong>.</p>)}
            {naoAconteceu(d.linha.estado) && (
              <label>Motivo
                <input value={d.linha.notas ?? ''} onChange={(e) => mudarDia(d.chave, { notas: e.target.value })} placeholder={d.linha.estado === 'nao_foi' ? 'Ex.: preferi descansar o cão…' : 'Ex.: prova cancelada pela organização…'} />
              </label>
            )}
            {d.linha.estado === 'realizada' && (
              <>
                {d.mangas.map((m, i) => (
                  <CartaoManga key={m.chave} m={m} i={i} juizes={limparJuizes(comum.juizes)} prova={{ grau: d.linha.grau ?? dias[0]?.linha.grau ?? grauDoCao(cao?.grau_competicao), tipo_prova: comum.tipo_prova, categoria: d.linha.categoria ?? dias[0]?.linha.categoria ?? cao?.categoria_competicao ?? null }}
                    mudar={(dados: Partial<Manga>) => mudarMangas(d.chave, (ms) => ms.map((x) => (x.chave === m.chave ? { ...x, ...dados } : x)))}
                    remover={() => mudarMangas(d.chave, (ms) => ms.filter((x) => x.chave !== m.chave))} />
                ))}
                <button type="button" className="botao botao-secundario pequeno alinhar-esquerda" onClick={() => mudarMangas(d.chave, (ms) => [...ms, novaManga('outra', ms.length)])}>
                  <IcMais tamanho={16} /> Acrescentar manga
                </button>
                <label>Notas do dia
                  <input value={d.linha.notas ?? ''} onChange={(e) => mudarDia(d.chave, { notas: e.target.value })} />
                </label>
              </>
            )}
          </section>
        ))}
        <button type="button" className="link alinhar-esquerda" onClick={acrescentarDia}>+ Acrescentar data</button>
        <AvisoDatas datas={dias.filter((d) => porAcontecer(d.linha.estado)).map((d) => d.linha.data)} caes={caes} ignorarEvento={comum.evento_id ?? chave} />

        {algumaRealizada && (
          <section className="cartao formulario">
            <h2>Fotografias</h2>
            <div className="galeria">
              {anexos.map((a) => <Miniatura key={a.id} caminho={a.caminho} aoRemover={() => { setAnexos(anexos.filter((x) => x.id !== a.id)); setRemovidos([...removidos, a]) }} />)}
              {fotosNovas.map((f) => (
                <div key={f.chave} className="miniatura">
                  <img src={f.previa} alt="Fotografia nova" />
                  <button type="button" className="remover" aria-label="Remover fotografia" onClick={() => setFotosNovas(fotosNovas.filter((x) => x.chave !== f.chave))}><IcLixo tamanho={16} /></button>
                </div>
              ))}
              <button type="button" className="miniatura acrescentar-foto" onClick={() => inputFoto.current?.click()}>
                <IcCamara tamanho={26} /><span>Fotografia</span>
              </button>
              <input ref={inputFoto} type="file" accept="image/*" multiple hidden onChange={(e) => { juntarFotos(e.target.files); e.target.value = '' }} />
            </div>
          </section>
        )}

        <Erro mensagem={erro} />
        <div className="acoes barra-acoes">
          <button className="botao botao-agility" disabled={aGuardar}>{aGuardar ? 'A guardar…' : 'Guardar'}</button>
          <VoltarSemGuardar para={voltarPara} />
        </div>
        {/* Fora da barra presa em baixo: ficava encostado ao menu */}
        <div className="acoes acoes-fim">
          <button type="button" className="botao botao-perigo" onClick={apagarProva}>Apagar</button>
        </div>
      </form>
    </div>
  )
}
