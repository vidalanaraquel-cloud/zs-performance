import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useLocation, useParams, useSearchParams } from 'react-router-dom'
import { calendarioNoDia, ecraAnterior } from '../lib/anterior'
import { supabase } from '../lib/supabase'
import { useNavegarGuardado, usePorGuardar, useVoltarFecha } from '../lib/saida'
import { useCaes } from '../lib/dados'
import { caesIniciais, EscolherCaes, EscolherUmCao } from '../componentes/FiltroCaes'
import { Voltar } from '../componentes/Voltar'
import { mesmaLista } from '../lib/treinosDia'
import { JaPlaneado, SemExercicios, type PlanosIguais } from '../componentes/Perguntar'
import { AvisoAjustar, ConfirmarCaes, type RespostaCaes } from '../componentes/ConfirmarCaes'
import { SELECAO_FITNESS, PREFIXO_REPS, chaveReps, escolhasFixas, limparEscolhas, opcoesComReps, opcoesVisiveis, grupoDe, gruposDeFichas, temaGrupo, partesNome, tituloModelo, useExercicios, useProgramas } from '../lib/fitness'
import { formatarData, hojeISO } from '../lib/datas'
import { DiasRapidos } from '../componentes/DiasRapidos'
import { alturaSaltoJovem } from '../lib/agilityAtraso'
import { CATEGORIAS_FITNESS, NOMES_CATEGORIA_FITNESS, type CategoriaFitness, type ExercicioFitness, type EstadoTreino, type LinhaSessao, type Superficies, type ModeloFitness, type SessaoFitness } from '../lib/tipos'
import { Carregando, Erro, traduzirErro } from '../componentes/Comuns'
import { Estrelas, EstrelasPorCao } from '../componentes/Treinos'
import { AvisoPlanoOutro, AvisoTreinoGuardado } from '../componentes/AvisoPlanoOutro'
import { quemPorDefeito, usePlanoOutros } from '../lib/planoOutros'
import { soMudancas, useGemeos } from '../lib/gemeos'
import { EscolherMotivo } from '../componentes/Motivos'
import type { MotivoTipo } from '../lib/motivos'
import { DetalhesFicha, NomeExercicio } from '../componentes/Fitness'
import { IcLixo } from '../componentes/Icones'
import { Dica } from '../componentes/Dica'
import { ResumoRegisto } from '../componentes/ResumoRegisto'
import { BotaoSugestao } from '../componentes/SugestaoAgility'
import { CaixaTreinoSugerido, ParaPreparar, type SugestaoTreino } from '../componentes/MontarTreino'
import { ESCOLHA_ALTURA, exerciciosEmAtrasoDoModelo, juntarAtrasos, paraPreparar, zonasBloqueadas, sugerirExercicios, sugerirModelos, textoDias, useAtrasoFitness, zonasAPuxar } from '../lib/fitnessAtraso'

type Rascunho = Partial<SessaoFitness> & { cao_id: string; data: string; estado: EstadoTreino; categoria: CategoriaFitness }
type Linha = LinhaSessao & { chave: string }

const texto = (v: string | null | undefined) => (v ?? '').trim() || null

/** Altura da vara de um cão quando o registo é para os dois (Jump Box): guardada à parte como "vara@id". */
const chaveAlturaCao = (caoId: string) => `${ESCOLHA_ALTURA}@${caoId}`
/** O que fica gravado no registo de cada cão: as escolhas comuns + a altura da vara desse cão. */
function superficiesDoCao(sup: Superficies | null | undefined, caoId: string): Superficies | null {
  const r: Superficies = {}
  for (const [k, v] of Object.entries(sup ?? {})) if (!k.includes('@') && v) r[k] = v
  const propria = sup?.[chaveAlturaCao(caoId)]
  if (propria) r[ESCOLHA_ALTURA] = propria
  return Object.keys(r).length ? r : null
}
/** Sem as repetições por opção (um treino planeado ainda não tem repetições). */
const semReps = (sup: Superficies | null | undefined): Superficies | null =>
  sup ? Object.fromEntries(Object.entries(sup).filter(([k]) => !k.startsWith(PREFIXO_REPS))) : null
// Para saber se dois planos do mesmo dia são iguais (a altura da vara é de cada cão, por isso não conta)
const assinaturaPlano = (p: SessaoFitness) => JSON.stringify([
  p.modelo_id ?? null, p.nota ?? null,
  [...(p.sessao_fitness_linhas ?? [])].sort((a, b) => a.ordem - b.ordem).map((l) => [
    l.exercicio_id ?? l.nome, [...(l.plataforma_ids ?? [])].sort(),
    Object.entries(semReps(l.superficies) ?? {}).filter(([k, v]) => k !== ESCOLHA_ALTURA && v).sort(([a], [b]) => a.localeCompare(b)),
  ]),
])
const chave = () => crypto.randomUUID()

/** As linhas do treino do outro cão com as mudanças feitas neste (o que era diferente nele fica como estava). */
function linhasComMudancas(antes: LinhaSessao[], agora: Linha[], dele: LinhaSessao[], caoId: string): Omit<LinhaSessao, 'id'>[] {
  const nome = (l: LinhaSessao) => `${l.aquecimento}|${l.exercicio_id ?? l.nome}`
  const de = <L extends LinhaSessao>(lista: L[], l: LinhaSessao) => lista.find((x) => nome(x) === nome(l))
  const comuns = (sup: Superficies | null | undefined) => Object.fromEntries(Object.entries(sup ?? {}).filter(([k, v]) => k !== ESCOLHA_ALTURA && !k.includes('@') && v))
  const ficam = dele.flatMap((d) => {
    const a = de(antes, d), n = de(agora, d)
    if (a && !n) return []
    if (!n) return [d]
    const sup = { ...(d.superficies ?? {}) }
    const velhas = comuns(a?.superficies), novas = comuns(n.superficies)
    for (const k of new Set([...Object.keys(velhas), ...Object.keys(novas)])) {
      if (velhas[k] === novas[k]) continue
      if (novas[k]) sup[k] = novas[k]; else delete sup[k]
    }
    // A altura da vara é de cada cão
    const altura = n.superficies?.[chaveAlturaCao(caoId)]
    if (altura) sup[ESCOLHA_ALTURA] = altura; else delete sup[ESCOLHA_ALTURA]
    const mudouReps = !a || String(a.repeticoes ?? '') !== String(n.repeticoes ?? '')
    return [{ ...d, superficies: Object.keys(sup).length ? sup : null, repeticoes: mudouReps ? n.repeticoes : d.repeticoes }]
  })
  const novas = agora.filter((n) => !de(antes, n) && !de(dele, n)).map((n) => ({ ...n, superficies: superficiesDoCao(n.superficies, caoId) }))
  return [...ficam, ...novas]
}

function linhasDoModelo(m: ModeloFitness | undefined): Linha[] {
  return (m?.fitness_modelo_linhas ?? []).map((l) => ({ chave: chave(), exercicio_id: l.exercicio_id, nome: l.nome, aquecimento: l.aquecimento, ordem: l.ordem, repeticoes: null, plataforma_ids: [], superficies: l.superficies ?? null }))
}

export default function FitnessForm() {
  const { sid } = useParams()
  const [params] = useSearchParams()
  const navegar = useNavegarGuardado()
  // Treino montado em "Não sei o que fazer": cães e exercícios já escolhidos
  const local = useLocation()
  const sugestao = sid ? undefined : (local.state as { sugestao?: SugestaoTreino } | null)?.sugestao
  const caes = useCaes()
  const { programas, modelos } = useProgramas()
  const exercicios = useExercicios()
  // O dia em que se abriu a página: passar da meia-noite com ela aberta não apaga o que está escrito nem muda Planear para Registar
  const [hoje] = useState(hojeISO)

  const [s, setS] = useState<Rascunho | null>(sid ? null : {
    cao_id: params.get('cao') ?? '',
    data: params.get('data') ?? hoje,
    estado: (() => {
      const pedido = (params.get('estado') as EstadoTreino) || 'planeado'
      const data = params.get('data') ?? hoje
      if (data < hoje && pedido === 'planeado') return 'realizado'
      if (data > hoje && pedido === 'realizado') return 'planeado'
      return pedido
    })(),
    categoria: 'treino',
    modelo_id: null,
  })
  const [linhas, setLinhas] = useState<Linha[]>(() => (sugestao?.linhas ?? []).map((l, i) => ({ chave: chave(), exercicio_id: l.exercicio_id, nome: '', aquecimento: false, ordem: i + 1, repeticoes: null, plataforma_ids: [], superficies: l.superficies })))
  const [fichaAberta, setFichaAberta] = useState<string | null>(null)
  const [listaAberta, setListaAberta] = useState(false)
  // Registo novo abre em Treino livre (é o que a Ana usa quase sempre; 18/12)
  const [modo, setModo] = useState<'programa' | 'livre'>('livre')
  const [verSugestao, setVerSugestao] = useState(false)
  // Simplificações de 18/12: topo numa linha ("✏️ mudar" abre) e "✓ Foi isto" curto (só repetições e estrelas)
  const [editarTopo, setEditarTopo] = useState(false)
  const [curto, setCurto] = useState(() => params.has('feito'))
  const [guardarJa, setGuardarJa] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)
  // "Do último treino": exercícios da última sessão feita do cão (no topo da lista para acrescentar)
  const [ultimos, setUltimos] = useState<string[]>([])
  const [erro, setErro] = useState<string | null>(null)
  const [aGuardar, setAGuardar] = useState(false)
  // Registo novo: por defeito para todos os cães ativos (o primeiro é o de onde se veio).
  const [escolhidos, setEscolhidos] = useState<string[] | null>(null)
  const [perguntar, setPerguntar] = useState(false)
  const [semExercicios, setSemExercicios] = useState(false)
  const [dobro, setDobro] = useState<{ resposta?: RespostaCaes; iguais: PlanosIguais } | null>(null)
  // Vários cães no mesmo registo: estrelas de cada cão
  const [estrelasCaes, setEstrelasCaes] = useState<Record<string, number | null>>({})
  // Sugestões "para não treinar sempre o mesmo": registo novo (cães escolhidos) ou o cão do registo aberto
  // Confirmar (ou cancelar) um plano: grava para os dois ou só para um (pedido da Ana, 25/12)
  const [eraPlano, setEraPlano] = useState(false)
  const [paraQuem, setParaQuem] = useState<string[] | null>(null)
  const aConfirmar = eraPlano && s?.id && s.categoria !== 'descanso' && s.data <= hoje && (s.estado !== 'planeado' || s.data < hoje)
    ? { id: s.id, cao_id: s.cao_id, data: s.data, categoria: s.categoria } : null
  const planosOutros = usePlanoOutros<SessaoFitness>('sessoes_fitness', SELECAO_FITNESS, aConfirmar, caes, assinaturaPlano)
  // Alterar um treino já guardado: nos dois cães ou só num (pedido da Ana, 26/12)
  const [guardado, setGuardado] = useState<SessaoFitness | null>(null)
  const gemeos = useGemeos<SessaoFitness>('sessoes_fitness', SELECAO_FITNESS, aConfirmar ? null : guardado, caes, assinaturaPlano, true)
  const outros = aConfirmar ? planosOutros : gemeos
  const quem = !outros?.length || !s ? null : paraQuem ?? (aConfirmar ? quemPorDefeito(aConfirmar.cao_id, outros) : [s.cao_id])
  // Jump Box: cada cão fica com a altura da vara do seu próprio plano ("vara@id"), nunca com a do outro
  const alturasPostas = useRef(false)
  useEffect(() => {
    if (alturasPostas.current || !outros?.length || !s) return
    alturasPostas.current = true
    setLinhas((atual) => atual.map((l) => {
      const { [ESCOLHA_ALTURA]: minha, ...sup } = l.superficies ?? {}
      if (minha) sup[chaveAlturaCao(s.cao_id)] = minha
      for (const o of outros) {
        const dele = o.plano?.sessao_fitness_linhas?.find((x) => x.exercicio_id && x.exercicio_id === l.exercicio_id)?.superficies?.[ESCOLHA_ALTURA]
        if (dele) sup[chaveAlturaCao(o.cao.id)] = dele
      }
      return { ...l, superficies: sup }
    }))
  }, [outros, s])
  const caesSugestao = quem ?? (sid ? (s?.cao_id ? [s.cao_id] : []) : (escolhidos ?? []))
  const atrasos = useAtrasoFitness(caesSugestao, exercicios, s?.data)

  useEffect(() => {
    if (!sid) return
    supabase.from('sessoes_fitness').select(SELECAO_FITNESS).eq('id', sid).single().then(({ data, error }) => {
      if (error) { setErro(traduzirErro(error)); return }
      const { sessao_fitness_linhas, ...resto } = data as SessaoFitness
      // "Registar hoje" de um treino planeado para hoje (?feito=1): passa a feito
      // "Treinei outra coisa" (?mudou=1): passa a feito, mas abre sem o que estava planeado (igual ao Agility)
      const mudou = params.has('mudou') && resto.estado === 'planeado' && resto.data <= hoje
      if (mudou) { setS({ ...resto, estado: 'realizado', modelo_id: null }); setEraPlano(true); setGuardado(data as SessaoFitness); return }
      setS(params.has('feito') && resto.estado === 'planeado' && resto.data <= hoje ? { ...resto, estado: 'realizado' } : resto)
      setEraPlano(resto.estado === 'planeado')
      setGuardado(data as SessaoFitness)
      setModo(resto.modelo_id ? 'programa' : 'livre')
      setLinhas([...(sessao_fitness_linhas ?? [])].sort((a, b) => a.ordem - b.ordem).map((l) => ({ ...l, plataforma_ids: l.plataforma_ids ?? [], chave: chave() })))
    })
  }, [sid, params, hoje])

  const caoUltimos = caesSugestao[0]
  useEffect(() => {
    if (!caoUltimos) return
    supabase.from('sessoes_fitness').select('data, sessao_fitness_linhas(exercicio_id, ordem)').eq('cao_id', caoUltimos).eq('estado', 'realizado').eq('categoria', 'treino')
      .order('data', { ascending: false }).limit(1).then(({ data }) => {
        const l = ((data?.[0] as { sessao_fitness_linhas?: { exercicio_id: string | null; ordem: number }[] } | undefined)?.sessao_fitness_linhas ?? [])
        setUltimos([...l].sort((a, b) => a.ordem - b.ordem).map((x) => x.exercicio_id).filter((x): x is string => Boolean(x)))
      })
  }, [caoUltimos])

  // "Planear isto": os exercícios sugeridos já estão no registo, agora guarda
  useEffect(() => {
    if (!guardarJa) return
    setGuardarJa(false)
    formRef.current?.requestSubmit()
  }, [guardarJa])

  // Linhas vindas da sugestão: o nome vem da ficha quando as fichas chegam
  useEffect(() => {
    if (!exercicios || !linhas.some((l) => !l.nome)) return
    setLinhas((atual) => atual.map((l) => (l.nome ? l : { ...l, nome: exercicios.find((e) => e.id === l.exercicio_id)?.nome ?? '' })))
  }, [exercicios, linhas])

  useEffect(() => {
    if (sid || !caes || escolhidos) return
    const ids = sugestao?.caes.length ? sugestao.caes : caesIniciais(caes, params.get('cao'), params.has('so'))
    setEscolhidos(ids)
    setS((atual) => (atual ? { ...atual, cao_id: ids[0] ?? '' } : atual))
  }, [sid, caes, escolhidos, params, sugestao])
  const mudarEscolhidos = (ids: string[]) => {
    setEscolhidos(ids)
    setS((atual) => (atual ? { ...atual, cao_id: ids[0] ?? '' } : atual))
  }

  usePorGuardar(s && caes && exercicios ? [s, linhas.map((l) => [l.exercicio_id, l.superficies, l.repeticoes]), escolhidos, paraQuem, estrelasCaes] : null)

  if (erro && !s) return <div className="pagina estreita"><Erro mensagem={erro} /></div>
  if (!s || !caes || !modelos || !programas || !exercicios) return <div className="pagina"><Carregando /></div>

  const mudar = <K extends keyof Rascunho>(campo: K, valor: Rascunho[K]) => setS({ ...s, [campo]: valor })
  const cao = caes.find((c) => c.id === s.cao_id)
  // Sem escolher estado: data futura = planeado; antes de hoje = feito. Hoje pode ser os dois (regra da Ana, 17/12):
  // "Planear" hoje fica planeado (treino à noite); "Registar hoje" fica feito. "Não fiz" marca como cancelado.
  const estadoAuto: EstadoTreino = s.data > hoje ? 'planeado' : s.data < hoje ? 'realizado' : s.estado === 'planeado' ? 'planeado' : 'realizado'
  const estadoEfetivo: EstadoTreino = s.estado === 'cancelado' ? 'cancelado' : estadoAuto
  const mudarData = (data: string) => setS({ ...s, data })
  function escolherModo(m: 'programa' | 'livre') {
    if (!s || m === modo) return
    if (linhas.length > 0 && !window.confirm('Mudar aqui tira os exercícios que já escolheu. Continuar?')) return
    setModo(m)
    setS({ ...s, modelo_id: null })
    setLinhas([])
    setFichaAberta(null)
  }
  function escolherModelo(id: string) {
    if (!s) return
    setS({ ...s, modelo_id: id || null })
    setLinhas(linhasDoModelo(modelos?.find((m) => m.id === id)))
    setFichaAberta(null)
  }
  function acrescentarExercicio(id: string) {
    const e = exercicios?.find((x) => x.id === id)
    if (!e) return
    // Fica na lista aberta (sem voltar ao topo); o escolhido fica com ✓ (tocar outra vez tira)
    if (linhas.some((l) => l.exercicio_id === id && !l.aquecimento)) {
      setLinhas((atual) => atual.filter((l) => !(l.exercicio_id === id && !l.aquecimento)))
      return
    }
    setLinhas((atual) => [...atual, { chave: chave(), exercicio_id: e.id, nome: e.nome, aquecimento: false, ordem: atual.length + 1, repeticoes: null, plataforma_ids: [], superficies: escolhasFixas(e) }])
  }
  const mudarLinha = (k: string, dados: Partial<Linha>) => setLinhas(linhas.map((l) => (l.chave === k ? { ...l, ...dados } : l)))

  const voltarPara = s.cao_id ? `/calendario?d=${s.data}` : '/fitness'
  const realizado = estadoEfetivo === 'realizado'
  const cancelado = estadoEfetivo === 'cancelado'
  const modelo = modelos.find((m) => m.id === s.modelo_id)
  // "✓ Foi isto" curto: o plano fica só para ler; faltam as repetições e as estrelas
  const modoCurto = curto && realizado && Boolean(s.id) && s.categoria === 'treino' && linhas.length > 0
  const caesPossiveis = quem ? caes.filter((c) => c.id === s.cao_id || outros?.some((o) => o.cao.id === c.id)) : []
  const soDono = !aConfirmar && quem?.length === 1 && quem[0] === s.cao_id
  const caesDoRegisto = quem && soDono ? null : quem ? caesPossiveis.filter((c) => quem.includes(c.id)) : !s.id && (escolhidos?.length ?? 0) > 1 ? (escolhidos ?? []).map((id) => caes.find((c) => c.id === id)).filter((c) => c !== undefined) : null
  // Jump Box: até que altura pode saltar o cão jovem neste dia (ex.: "Z'Otto: até 15 cm")
  const caesNoRegisto = caesDoRegisto ?? caes.filter((c) => c.id === s.cao_id)
  // Estrelas de cada cão: num treino guardado, partem das que cada um já tinha
  const estrelaDe = (id: string) => estrelasCaes[id] !== undefined ? estrelasCaes[id]
    : aConfirmar || !gemeos ? null : id === s.cao_id ? s.estrelas ?? null : gemeos.find((g) => g.cao.id === id)?.plano?.estrelas ?? null
  const mudarEstrelaDe = (id: string, v: number | null) => !aConfirmar && s.id && id === s.cao_id ? mudar('estrelas', v) : setEstrelasCaes({ ...estrelasCaes, [id]: v })
  const alturasJovens = caesNoRegisto.flatMap((c) => { const a = alturaSaltoJovem(c.data_nascimento, s.data); return a ? [`${c.nome}: até ${a} cm`] : [] })

  // Registo novo para vários cães: primeiro pergunta "Igual para os dois?"
  function aoSubmeter(e: FormEvent) {
    e.preventDefault()
    if (!s) return
    if (s.categoria === 'treino' && estadoEfetivo !== 'cancelado' && linhas.length === 0) return setSemExercicios(true)
    confirmarEGuardar()
  }
  function confirmarEGuardar() {
    setSemExercicios(false)
    if (!s) return
    if (!s.id && (escolhidos?.length ?? 0) > 1) return setPerguntar(true)
    guardar()
  }

  /** Exercícios: substitui os antigos pelos novos. Grava primeiro e só depois tira os antigos: se a rede falhar a meio, nada se perde. */
  async function gravarLinhas(sessaoId: string, novas: Omit<LinhaSessao, 'id'>[], feito: boolean) {
    const { data: antigas, error: e1 } = await supabase.from('sessao_fitness_linhas').select('id').eq('sessao_id', sessaoId)
    if (e1) throw e1
    const { error: e2 } = !novas.length ? { error: null } : await supabase.from('sessao_fitness_linhas').insert(novas.map((l, i) => ({
      sessao_id: sessaoId, exercicio_id: l.exercicio_id, nome: l.nome, aquecimento: l.aquecimento, ordem: i + 1,
      plataforma_ids: l.plataforma_ids, superficies: feito ? l.superficies : semReps(l.superficies),
      repeticoes: feito && l.repeticoes != null && String(l.repeticoes) !== '' ? Math.round(Number(l.repeticoes)) : null,
    })))
    if (e2) throw e2
    if (!antigas?.length) return
    const { error: e3 } = await supabase.from('sessao_fitness_linhas').delete().in('id', antigas.map((l) => l.id as string))
    if (e3) throw e3
  }

  /** Planos iguais a este (mesmo dia e mesmos exercícios) que estes cães já têm. */
  async function planosIguais(paraCaes: string[]): Promise<PlanosIguais> {
    if (!s) return {}
    const { data, error } = await supabase.from('sessoes_fitness').select('id, cao_id, sessao_fitness_linhas(exercicio_id, nome)').in('cao_id', paraCaes).eq('data', s.data)
      .eq('estado', 'planeado').eq('categoria', s.categoria)
    if (error) throw error
    const nomes = (l: { exercicio_id: string | null; nome: string }[] | null) => (l ?? []).map((x) => x.exercicio_id ?? x.nome)
    return Object.fromEntries(((data ?? []) as { id: string; cao_id: string; sessao_fitness_linhas: { exercicio_id: string | null; nome: string }[] | null }[])
      .filter((p) => mesmaLista(nomes(p.sessao_fitness_linhas), nomes(linhas))).map((p) => [p.cao_id, p.id]))
  }

  async function guardar(resposta?: RespostaCaes, trocar?: PlanosIguais) {
    setPerguntar(false); setDobro(null)
    if (!s) return
    const paraCaes = quem ?? (s.id ? [s.cao_id] : resposta?.caes ?? escolhidos ?? [])
    if (!paraCaes.length || !paraCaes[0]) return setErro('Escolha o cão.')
    const idsPorCao: Record<string, string> = {}
    setAGuardar(true); setErro(null)
    try {
      const cat = s.categoria
      const estado: EstadoTreino = cat === 'descanso' ? 'realizado' : estadoEfetivo
      const feito = estado === 'realizado'
      const ehTreino = cat === 'treino'
      if (!s.id && !trocar && estado === 'planeado') {
        const iguais = await planosIguais(paraCaes)
        if (Object.keys(iguais).length) { setDobro({ resposta, iguais }); setAGuardar(false); return }
      }
      const dados = {
        data: s.data,
        estado,
        categoria: cat,
        modelo_id: ehTreino ? s.modelo_id ?? null : null,
        titulo: ehTreino ? (modelo ? tituloModelo(modelo) : 'Treino livre') : null,
        material: s.material ?? null,
        series: ehTreino && feito ? s.series ?? null : null,
        estrelas: null as number | null,
        como_correu: cat !== 'descanso' && feito ? texto(s.como_correu) : null,
        nota: cat === 'tecnica' && estado !== 'cancelado' ? texto(s.nota) : null,
        motivo: estado === 'cancelado' ? texto(s.motivo) : null,
        motivo_tipo: estado === 'cancelado' ? s.motivo_tipo ?? null : null,
      }
      // Um registo igual para cada cão escolhido (depois cada um pode ser editado à parte)
      for (const caoDoRegisto of paraCaes) {
      const estrelas = cat !== 'descanso' && feito ? (caesDoRegisto ? estrelaDe(caoDoRegisto) : s.estrelas ?? null) : null
      const dadosCao = { ...dados, cao_id: caoDoRegisto, estrelas }
      const gemeo = aConfirmar || caoDoRegisto === s.cao_id ? undefined : gemeos?.find((g) => g.cao.id === caoDoRegisto)
      // Treino guardado, no do outro cão: só as mudanças feitas agora (e as estrelas dele)
      if (gemeo?.plano && guardado) {
        const { titulo, ...mudancas } = soMudancas(dados, { ...guardado, estrelas: null })
        const { error } = await supabase.from('sessoes_fitness').update({ ...mudancas, ...('modelo_id' in mudancas ? { titulo } : {}), estrelas }).eq('id', gemeo.plano.id)
        if (error) throw error
        const dele = [...(gemeo.plano.sessao_fitness_linhas ?? [])].sort((a, b) => a.ordem - b.ordem)
        await gravarLinhas(gemeo.plano.id, ehTreino ? linhasComMudancas(guardado.sessao_fitness_linhas ?? [], linhas, dele, caoDoRegisto) : [], feito)
        idsPorCao[caoDoRegisto] = gemeo.plano.id
        continue
      }
      // Trocou o cão deste treino (o outro não o tinha): o treino passa a ser dele
      const passaPara = gemeo && !gemeo.refazer && !paraCaes.includes(s.cao_id) && paraCaes.length === 1
      let id = (caoDoRegisto === s.cao_id || passaPara ? s.id : gemeo?.refazer ?? (quem ? outros?.find((o) => o.cao.id === caoDoRegisto)?.plano?.id : undefined)) ?? trocar?.[caoDoRegisto]
      if (id) {
        const { error } = await supabase.from('sessoes_fitness').update(dadosCao).eq('id', id)
        if (error) throw error
      } else {
        // Registo feito num dia que já tinha Fitness planeado para este cão: o planeado passa a feito (não fica em duplicado)
        if (feito && s.data <= hoje) {
          const { data: planos, error: eP } = await supabase.from('sessoes_fitness').select('id, sessao_fitness_linhas(exercicio_id, nome)').eq('cao_id', caoDoRegisto).eq('data', s.data)
            .eq('estado', 'planeado').eq('categoria', cat)
          if (eP) throw eP
          // …mas só se for o mesmo treino (algum exercício em comum, ou plano sem exercícios); senão o plano fica por responder
          const feitos = linhas.map((l) => l.exercicio_id ?? l.nome)
          id = ((planos ?? []) as { id: string; sessao_fitness_linhas: { exercicio_id: string | null; nome: string }[] | null }[])
            .find((p) => !ehTreino || !p.sessao_fitness_linhas?.length || p.sessao_fitness_linhas.some((l) => feitos.includes(l.exercicio_id ?? l.nome)))?.id
        }
        if (id) {
          const { error } = await supabase.from('sessoes_fitness').update(dadosCao).eq('id', id)
          if (error) throw error
        } else {
          const { data, error } = await supabase.from('sessoes_fitness').insert(dadosCao).select('id').single()
          if (error) throw error
          id = data.id as string
        }
      }
      idsPorCao[caoDoRegisto] = id
      await gravarLinhas(id, ehTreino ? linhas.map((l) => ({ ...l, superficies: superficiesDoCao(l.superficies, caoDoRegisto) })) : [], feito)
      }
      if (resposta?.ajustar && idsPorCao[resposta.ajustar]) return navegar(`/fitness/sessao/${idsPorCao[resposta.ajustar]}?ajustar=1`)
      navegar(params.get('de') === 'ateam' || (s.data === hoje && ecraAnterior()?.caminho === '/') ? '/' : paraCaes.length > 1 && s.data === hoje && ecraAnterior()?.caminho !== '/calendario' ? '/' : calendarioNoDia(s.data))
    } catch (err) {
      setErro(traduzirErro(err))
      setAGuardar(false)
    }
  }

  async function apagar() {
    if (!s?.id || !window.confirm(`Apagar o Fitness do ${cao?.nome ?? 'cão'} de ${formatarData(s.data)}? Esta ação não pode ser desfeita.`)) return
    const { error } = await supabase.from('sessoes_fitness').delete().eq('id', s.id)
    if (error) return setErro(traduzirErro(error))
    navegar(ecraAnterior()?.url ?? voltarPara)
  }

  const titulo = s.categoria === 'descanso' ? 'Fitness: descanso' : s.categoria === 'tecnica' ? 'Fitness: técnica (5 min)'
    : cancelado ? 'Fitness não feito' : realizado ? (s.id ? 'Fitness feito' : 'Registar fitness') : 'Planear fitness'


  const blocoLinhas = (aquecimento: boolean) => {
    const lista = linhas.filter((l) => l.aquecimento === aquecimento)
    if (lista.length === 0) return null
    return (
      <div className="linhas-fitness">
        <span className="sub-titulo">{aquecimento ? 'Aquecimento' : 'Exercícios'}</span>
        {lista.map((l) => {
          const ficha = exercicios.find((x) => x.id === l.exercicio_id)
          // Várias opções escolhidas (ex.: Jump Box Recorte + Out em extensão): repetições de cada uma, o total soma-se
          const porOpcao = realizado ? opcoesComReps(ficha, l.superficies) : null
          const mudarRepsOpcao = (o: string, v: string) => {
            const nova = { ...(l.superficies ?? {}) }
            const k = chaveReps(porOpcao!.chave, o)
            if (v === '') delete nova[k]; else nova[k] = String(Math.max(0, Math.round(Number(v))))
            const valores = porOpcao!.opcoes.map((x) => nova[chaveReps(porOpcao!.chave, x)]).filter(Boolean).map(Number)
            mudarLinha(l.chave, { superficies: nova, repeticoes: valores.length ? valores.reduce((a, b) => a + b, 0) : null })
          }
          // Trocar a prancha pode tirar opções (ex.: na Ponte não há Senta): as repetições por opção voltam a somar-se
          const aoTrocar = (nova: Superficies): Partial<Linha> => {
            const { superficies, mudou } = limparEscolhas(ficha, nova)
            if (!mudou || !opcoesComReps(ficha, l.superficies)) return { superficies }
            const r = opcoesComReps(ficha, superficies)
            const valores = (r?.opcoes ?? []).map((o) => superficies[chaveReps(r!.chave, o)]).filter(Boolean).map(Number)
            return { superficies, repeticoes: valores.length ? valores.reduce((a, b) => a + b, 0) : null }
          }
          return (
            <div key={l.chave} className={`linha-fitness ${temaGrupo(grupoDe(ficha?.codigo))}`}>
              <div className="linha-fitness-topo">
                {ficha ? (
                  <button type="button" className="nome-exercicio" aria-expanded={fichaAberta === l.chave} onClick={() => setFichaAberta(fichaAberta === l.chave ? null : l.chave)}>
                    {ficha.codigo && <span className="ficha-fit-codigo">{ficha.codigo}</span>}<NomeExercicio nome={l.nome} /> <span className="ver-ficha">{fichaAberta === l.chave ? 'fechar ficha' : 'ver ficha'}</span>
                  </button>
                ) : <NomeExercicio nome={l.nome} />}
                {realizado && (porOpcao
                  ? <span className="repeticoes repeticoes-total">Total*: <strong>{l.repeticoes ?? '–'}</strong></span>
                  : <label className="repeticoes">Repetições*
                    <input type="number" inputMode="numeric" min={0} max={999} value={l.repeticoes ?? ''} onChange={(e) => mudarLinha(l.chave, { repeticoes: e.target.value === '' ? null : Number(e.target.value) })} aria-label={`Repetições de ${l.nome}`} />
                  </label>
                )}
                {!modoCurto && <button type="button" className="botao-icone" aria-label={`Tirar ${l.nome}`} onClick={() => setLinhas(linhas.filter((x) => x.chave !== l.chave))}><IcLixo tamanho={16} /></button>}
              </div>
              {modoCurto && (() => {
                // Só para ler: o que estava escolhido no plano (ex.: "30 cm · Recorte + Out em extensão")
                const ditas = (ficha?.escolhas ?? []).map((x) => {
                  if (x.chave !== ESCOLHA_ALTURA || !quem) return l.superficies?.[x.chave]
                  // Alturas de cada cão: "Zybú 40 cm · Z'Otto 20 cm" (uma só se for para um cão)
                  return (caesDoRegisto ?? []).filter((c) => l.superficies?.[chaveAlturaCao(c.id)])
                    .map((c) => `${quem.length > 1 ? `${c.nome} ` : ''}${l.superficies?.[chaveAlturaCao(c.id)]}`).join(' · ')
                }).filter(Boolean)
                return ditas.length > 0 ? <p className="linha-plano">{ditas.join(' · ')}</p> : null
              })()}
              {modoCurto && porOpcao && (
                <div className="reps-por-opcao">
                  {porOpcao.opcoes.map((o) => (
                    <label key={o} className="repeticoes">{o}
                      <input type="number" inputMode="numeric" min={0} max={999} value={l.superficies?.[chaveReps(porOpcao.chave, o)] ?? ''} onChange={(e) => mudarRepsOpcao(o, e.target.value)} aria-label={`Repetições de ${o}`} />
                    </label>
                  ))}
                </div>
              )}
              {!modoCurto && (ficha?.escolhas ?? []).map((x) => {
                // Botões de uma escolha; "chaveSup" é onde fica guardada (a altura da vara de cada cão: "vara@id")
                const botoes = (chaveSup: string, cor?: string) => opcoesVisiveis(x, l.superficies).map((o) => {
                  const atuais = (l.superficies?.[chaveSup] ?? '').split(' + ').filter(Boolean)
                  const ativa = atuais.includes(o)
                  return (
                    <button type="button" key={o} aria-pressed={ativa} className={`chip chip-superficie ${ativa ? 'ativo' : ''}`}
                      style={cor ? (ativa ? { background: cor, borderColor: cor, color: '#fff' } : { borderColor: cor, color: cor }) : undefined}
                      onClick={() => {
                        const nova = { ...(l.superficies ?? {}) }
                        // Várias: junta/tira da lista (pela ordem das opções); uma só: troca
                        const lista = x.multipla ? x.opcoes.filter((y) => (y === o ? !ativa : atuais.includes(y))) : ativa ? [] : [o]
                        if (lista.length) nova[chaveSup] = lista.join(' + '); else delete nova[chaveSup]
                        // Repetições por opção: só ficam as das opções escolhidas, e só se forem 2 ou mais
                        const daQueFica = x.multipla && lista.length === 1 ? nova[chaveReps(chaveSup, lista[0])] : undefined
                        for (const k of Object.keys(nova)) {
                          if (!k.startsWith(`${PREFIXO_REPS}${chaveSup}:`)) continue
                          if (lista.length < 2 || !lista.includes(k.slice(`${PREFIXO_REPS}${chaveSup}:`.length))) delete nova[k]
                        }
                        const somar = lista.length >= 2 && x.multipla
                        const valores = somar ? lista.map((y) => nova[chaveReps(chaveSup, y)]).filter(Boolean).map(Number) : []
                        mudarLinha(l.chave, somar ? { superficies: nova, repeticoes: valores.length ? valores.reduce((a, b) => a + b, 0) : null } : daQueFica ? { superficies: nova, repeticoes: Number(daQueFica) } : aoTrocar(nova))
                      }}>{o}</button>
                  )
                })
                // Jump Box para os dois cães: uma só linha de alturas, cada cão na sua cor (pedido da Ana, 17/12).
                // Um toque num botão vazio dá-o ao cão que ainda não tem altura; mais toques: outro cão → os dois → nenhum.
                if (x.chave === ESCOLHA_ALTURA && caesDoRegisto && caesDoRegisto.length > 1) {
                  const osCaes = caes.filter((c) => caesDoRegisto.some((y) => y.id === c.id))
                  const de = (o: string) => osCaes.filter((c) => l.superficies?.[chaveAlturaCao(c.id)] === o)
                  const tocar = (o: string) => {
                    const agora = de(o).map((c) => c.id)
                    const ciclo = [...osCaes.map((c) => [c.id]), osCaes.map((c) => c.id), []]
                    const i = ciclo.findIndex((g) => g.length === agora.length && g.every((id) => agora.includes(id)))
                    // Botão vazio: vai para o cão que ainda não tem altura (assim 1 toque em cada altura chega)
                    const semAltura = osCaes.find((c) => !l.superficies?.[chaveAlturaCao(c.id)])
                    const seguinte = agora.length === 0 ? [(semAltura ?? osCaes[0]).id] : ciclo[(i + 1) % ciclo.length]
                    const nova = { ...(l.superficies ?? {}) }
                    for (const c of osCaes) {
                      const k = chaveAlturaCao(c.id)
                      if (seguinte.includes(c.id)) nova[k] = o
                      else if (nova[k] === o) delete nova[k]
                    }
                    mudarLinha(l.chave, { superficies: nova })
                  }
                  const dicas = osCaes.flatMap((c) => { const m = alturaSaltoJovem(c.data_nascimento, s.data); return m ? [<span key={c.id} style={{ color: c.cor_calendario }}>{c.nome}: até {m} cm</span>] : [] })
                  return (
                    <div key={x.chave} className="escolha-superficie">
                      <span className="escolha-rotulo">{x.rotulo}</span>
                      <div className="chips" role="group" aria-label={`${x.rotulo} (${partesNome(l.nome).acao})`}>
                        {x.opcoes.map((o) => {
                          const cores = de(o).map((c) => c.cor_calendario)
                          const fundo = cores.length === 0 ? undefined : cores.length === 1 ? cores[0] : `linear-gradient(90deg, ${cores.map((c, i) => `${c} ${(i * 100) / cores.length}% ${((i + 1) * 100) / cores.length}%`).join(', ')})`
                          return (
                            <button type="button" key={o} aria-pressed={cores.length > 0} aria-label={`${o}${cores.length ? `: ${de(o).map((c) => c.nome).join(' e ')}` : ''}`}
                              className={`chip chip-superficie ${cores.length ? 'ativo' : ''}`} style={fundo ? { background: fundo, borderColor: 'transparent', color: '#fff' } : undefined}
                              onClick={() => tocar(o)}>{o}</button>
                          )
                        })}
                      </div>
                      <small className="dica-altura">
                        Toca: {osCaes.map((c) => <span key={c.id}><b style={{ color: c.cor_calendario }}>{c.nome}</b> → </span>)}os dois
                        {dicas.length > 0 && <> · {dicas}</>}
                      </small>
                    </div>
                  )
                }
                return (
                  <div key={x.chave} className="escolha-superficie">
                    <span className="escolha-rotulo">{x.rotulo}{x.multipla ? <small> (podes escolher vários)</small> : null}</span>
                    <div className="chips" role="group" aria-label={`${x.rotulo} (${partesNome(l.nome).acao})`}>{botoes(x.chave === ESCOLHA_ALTURA && quem ? chaveAlturaCao(quem[0]) : x.chave)}</div>
                    {porOpcao?.chave === x.chave && (
                      <div className="reps-por-opcao">
                        {porOpcao.opcoes.map((o) => (
                          <label key={o} className="repeticoes">{o}
                            <input type="number" inputMode="numeric" min={0} max={999} value={l.superficies?.[chaveReps(x.chave, o)] ?? ''} onChange={(e) => mudarRepsOpcao(o, e.target.value)} aria-label={`Repetições de ${o}`} />
                          </label>
                        ))}
                      </div>
                    )}
                    {x.chave === ESCOLHA_ALTURA && alturasJovens.length > 0 && <small className="dica-altura">{alturasJovens.join(' · ')}</small>}
                  </div>
                )
              })}
              {ficha && fichaAberta === l.chave && <DetalhesFicha e={ficha} />}
            </div>
          )
        })}
      </div>
    )
  }

  /** Lembrete discreto quando algum cão do registo não pode treinar uma parte do corpo nesse dia. */
  function avisoNaoTreinar() {
    if (!s) return null
    const linhasAviso = caesSugestao.map((id) => caes?.find((c) => c.id === id)).filter((c) => c !== undefined)
      .map((c) => ({ c, z: zonasBloqueadas(c, s.data) })).filter((x) => x.z.length)
    if (!linhasAviso.length) return null
    return <p className="aviso-nao-treinar">{linhasAviso.map((x) => `🚫 ${x.c.nome}: sem ${x.z.join(', ')}`).join(' · ')}</p>
  }

  /** Ao planear um dia futuro (registo novo, ainda vazio): o treino sugerido para esse dia. */
  function planearSugerido() {
    if (s?.id || !atrasos || !s || linhas.length > 0 || s.modelo_id) return null
    const planear = estadoEfetivo === 'planeado'
    const atraso = juntarAtrasos(caesSugestao.map((id) => atrasos.get(id)).filter((a) => a !== undefined))
    if (!atraso) return null
    // "Planear isto" põe os exercícios no plano e guarda logo (antes eram dois botões: "Usar" e "Guardar")
    return <CaixaTreinoSugerido key={s.data + caesSugestao.join()} rotulo={planear ? 'Planear isto' : 'Usar isto'} atraso={atraso} exercicios={exercicios ?? []} dia={s.data} aoUsar={(ls) => {
      setModo('livre')
      setLinhas(ls.map((l, i) => ({ chave: chave(), exercicio_id: l.exercicio_id, nome: exercicios?.find((e) => e.id === l.exercicio_id)?.nome ?? '', aquecimento: false, ordem: i + 1, repeticoes: null, plataforma_ids: [], superficies: l.superficies })))
      if (planear) setGuardarJa(true)
    }} />
  }

  /** Sugestão só quando a Ana pede (21/12): um botão "💡 Sugestão para este dia"; funciona em Treino livre e Do programa. */
  function blocoSugestao() {
    if (!s || s.id || sugestao || modoCurto || linhas.length > 0 || s.modelo_id) return null
    if (estadoEfetivo !== 'planeado' && s.data !== hoje) return null
    if (!verSugestao) return <BotaoSugestao fitness aoTocar={() => setVerSugestao(true)} />
    return (modo === 'programa' ? sugestoes() : planearSugerido()) ?? <p className="detalhe">Sem sugestões: está tudo em dia.</p>
  }

  /** Caixa "Para não treinar sempre o mesmo": partes do corpo em atraso e exercícios/treinos sugeridos. */
  function sugestoes() {
    if (!atrasos || !s) return null
    const atraso = juntarAtrasos(caesSugestao.map((id) => atrasos.get(id)).filter((a) => a !== undefined))
    if (!atraso || !atraso.temFitness) return null
    const puxar = zonasAPuxar(atraso)
    if (puxar.length === 0) return null
    const nomesCaes = caesSugestao.map((id) => caes?.find((c) => c.id === id)?.nome).filter(Boolean).join(' e ')
    const texto = puxar.map((z) => `${z.nome} (${textoDias(z.dias)})`).join(' e ')
    const exs = modo === 'livre' ? sugerirExercicios(atraso, exercicios ?? [], linhas.map((l) => l.exercicio_id ?? ''), hoje) : []
    const mods = modo === 'programa' ? sugerirModelos(atraso, modelos ?? [], exercicios ?? [], hoje) : []
    return (
      <div className="sugestoes-fitness">
        <p>💡 <strong>{nomesCaes ? `${nomesCaes}: ` : ''}</strong>há mais tempo sem {texto}.</p>
        {modo === 'livre' && exs.length > 0 && (
          <>
            <span className="quadro-atraso-titulo">Sugeridos (toque para acrescentar)</span>
            <div className="chips">
              {exs.map(({ e, zona, dias }) => (
                <button type="button" key={e.id} className="chip" onClick={() => acrescentarExercicio(e.id)}>
                  {partesNome(e.nome).acao}<small>{zona} · {dias === null ? 'nunca feito' : `feito ${textoDias(dias)}`}</small>
                </button>
              ))}
            </div>
          </>
        )}
        {modo === 'programa' && mods.length > 0 && (
          <>
            <span className="quadro-atraso-titulo">Treinos sugeridos (toque para escolher)</span>
            <div className="chips">
              {mods.map((m) => (
                <button type="button" key={m.id} className="chip" disabled={s.modelo_id === m.id} onClick={() => escolherModelo(m.id)}>
                  {tituloModelo(m)}<small>Tem: {exerciciosEmAtrasoDoModelo(atraso, m, exercicios ?? []).join(' · ')}</small>
                  <small>{atraso.ultimoModelo.has(m.id) ? `feito ${textoDias(Math.round((Date.parse(hoje) - Date.parse(atraso.ultimoModelo.get(m.id)!)) / 86400000))}` : 'nunca feito'}</small>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    )
  }

  return (
    <div className="pagina estreita">
      <Voltar para={voltarPara}>{cao ? 'Calendário' : 'Fitness'}</Voltar>
      <h1 className="titulo-pagina cor-texto-fitness">{titulo}</h1>

      {params.has('ajustar') && s.id && <AvisoAjustar nome={cao?.nome} />}
      <form ref={formRef} className="formulario" onSubmit={aoSubmeter}>
        {!editarTopo && s.cao_id && s.categoria === 'treino' && (
          <section className="cartao">
            <ResumoRegisto caes={caesNoRegisto} data={s.data} hoje={hoje} extra={modoCurto ? (modelo ? tituloModelo(modelo) : 'Treino livre') : null}
              aoMudar={modoCurto ? undefined : () => setEditarTopo(true)}
              planear={!s.id && estadoEfetivo === 'planeado' ? { aoEscolher: mudarData, fitness: true } : undefined}
              escolher={quem ? { todos: caesPossiveis, escolhidos: quem, aoMudar: setParaQuem } : !s.id && caes.filter((c) => c.ativo).length > 1 ? { todos: caes.filter((c) => c.ativo), escolhidos: escolhidos ?? [], aoMudar: mudarEscolhidos } : undefined} />
            {quem && outros && (aConfirmar ? <AvisoPlanoOutro outros={outros} escolhidos={quem} /> : <AvisoTreinoGuardado outros={outros} escolhidos={quem} dono={s.cao_id} />)}
          </section>
        )}
        <section className="cartao formulario" hidden={!editarTopo && Boolean(s.cao_id) && s.categoria === 'treino'}>
          <div className="duas-colunas">
            {quem ? !aConfirmar && <EscolherCaes caes={caesPossiveis} escolhidos={quem} aoMudar={(ids) => ids.length && setParaQuem(ids)} cor="fitness" /> : s.id ? !aConfirmar && caes.length > 1 ? null : (
              <EscolherUmCao caes={caes.filter((c) => c.ativo || c.id === s.cao_id)} atual={s.cao_id} aoMudar={(id) => mudar('cao_id', id)} cor="fitness" />
            ) : <EscolherCaes caes={caes} escolhidos={escolhidos ?? []} aoMudar={mudarEscolhidos} cor="fitness" />}
            <div>
              <label>Data *
                <input type="date" required value={s.data} min={estadoEfetivo === 'planeado' ? hoje : undefined} max={estadoEfetivo === 'realizado' ? hoje : undefined} onChange={(e) => mudarData(e.target.value)} />
              </label>
              {/* Regra da Ana (17/12): Planear = hoje ou dias seguintes; Registar = hoje ou dias anteriores */}
              {!s.id && estadoEfetivo === 'planeado' && <DiasRapidos atual={s.data} hoje={hoje} aoEscolher={mudarData} fitness />}
            </div>
          </div>
          {s.categoria !== 'treino' && (
          <fieldset>
            <legend>O que é?</legend>
            <div className="segmentos" role="radiogroup">
              {[...CATEGORIAS_FITNESS, s.categoria].map((c) => (
                <button type="button" key={c} role="radio" aria-checked={s.categoria === c} className={`catf-${c} ${s.categoria === c ? 'ativo' : ''}`} onClick={() => mudar('categoria', c)}>
                  {NOMES_CATEGORIA_FITNESS[c]}
                </button>
              ))}
            </div>
            {s.categoria === 'descanso' && <p className="detalhe">Dia de descanso do fitness. Conta nos balanços; não há mais nada a preencher.</p>}
          </fieldset>
          )}
        </section>

        {s.categoria === 'treino' && !cancelado && (
          <section className={`cartao formulario ${realizado ? 'borda-realizado' : ''}`}>
            {modoCurto && <p className="sub-titulo">O que estava planeado: falta só quantas vezes</p>}
            {blocoSugestao()}
            <div className="segmentos" role="radiogroup" aria-label="Tipo de treino" hidden={modoCurto}>
              {(['programa', 'livre'] as const).map((m) => (
                <button type="button" key={m} role="radio" aria-checked={modo === m} className={`catf-treino ${modo === m ? 'ativo' : ''}`} onClick={() => escolherModo(m)}>
                  {m === 'programa' ? 'Do programa' : 'Treino livre'}
                </button>
              ))}
            </div>
            {avisoNaoTreinar()}
            {modo === 'programa' && !modoCurto && (
              <label>Qual treino?
                <select value={s.modelo_id ?? ''} onChange={(e) => escolherModelo(e.target.value)}>
                  <option value="" disabled>Escolher…</option>
                  {[...new Set(modelos.map((m) => m.semana))].map((n) => (
                    <optgroup key={n} label={`Nível ${n}`}>
                      {modelos.filter((m) => m.semana === n).map((m) => <option key={m.id} value={m.id}>{tituloModelo(m)}</option>)}
                    </optgroup>
                  ))}
                </select>
              </label>
            )}
                        {blocoLinhas(true)}
            {blocoLinhas(false)}
            {!realizado && <ParaPreparar itens={paraPreparar(linhas.map((l) => ({ e: exercicios.find((x) => x.id === l.exercicio_id), superficies: l.superficies })))} />}
            {modoCurto && <button type="button" className="link mudar-plano" onClick={() => setCurto(false)}>✏️ Acrescentar ou mudar exercícios</button>}
            {modo === 'livre' && !modoCurto && exercicios.length > 0 && (
              <button type="button" className="botao botao-secundario acrescentar-exercicio" onClick={() => setListaAberta(true)}>+ Acrescentar exercício</button>
            )}
            {realizado && (
              <>
                <fieldset>
                  <legend>Séries feitas</legend>
                  <div className="segmentos" role="radiogroup">
                    {[1, 2, 3].map((n) => (
                      <button type="button" key={n} role="radio" aria-checked={s.series === n} className={s.series === n ? 'ativo' : ''} onClick={() => mudar('series', s.series === n ? null : n)}>{n}</button>
                    ))}
                  </div>
                </fieldset>
              </>
            )}
          </section>
        )}

        {s.categoria === 'tecnica' && !cancelado && (
          <section className="cartao formulario">
            <label>O que treinou?
              <input value={s.nota ?? ''} onChange={(e) => mudar('nota', e.target.value)} placeholder="Ex.: Cookie Shifts no Stand" />
            </label>
          </section>
        )}

        {s.categoria !== 'descanso' && realizado && (
          <section className="cartao formulario borda-realizado">
            <div className="campo">
              <span>Avaliação{caesDoRegisto ? ' de cada cão' : ''}</span>
              {caesDoRegisto ? <EstrelasPorCao rotulo="Avaliação" linhas={caesDoRegisto.map((c) => ({ cao: c, valor: estrelaDe(c.id), aoMudar: (v) => mudarEstrelaDe(c.id, v) }))} />
                : <Estrelas valor={s.estrelas ?? null} aoMudar={(v) => mudar('estrelas', v)} rotulo="Avaliação" />}
            </div>
            <label>Como correu
              <textarea rows={2} value={s.como_correu ?? ''} onChange={(e) => mudar('como_correu', e.target.value)} />
            </label>
            {s.categoria === 'treino' && linhas.length > 0 && <p className="nota-reps">Repetições: total dos dois lados <Dica rotulo="Repetições">Considera-se que os exercícios são sempre feitos em equilíbrio, com o mesmo n.º de repetições para cada lado. Por isso, regista-se o n.º total de repetições.</Dica></p>}
          </section>
        )}

        {s.categoria !== 'descanso' && cancelado && (
          <section className="cartao formulario">
            <EscolherMotivo pergunta="Porque não fez?" valor={s.motivo_tipo} aoMudar={(m: MotivoTipo | null) => mudar('motivo_tipo', m)} texto={s.motivo} aoMudarTexto={(x) => mudar('motivo', x)} />
          </section>
        )}

        <Erro mensagem={erro} />
        <div className="acoes barra-acoes">
          <button className="botao botao-fitness" disabled={aGuardar || Boolean(aConfirmar && !outros)}>{aGuardar ? 'A guardar…' : 'Guardar'}</button>
          {s.id && s.categoria !== 'descanso' && estadoEfetivo === 'planeado' && s.data === hoje && (
            <button type="button" className="botao botao-secundario" onClick={() => mudar('estado', 'realizado')}>✓ Já fiz este treino</button>
          )}
        </div>
        {/* Só o Guardar fica preso em baixo; o resto fica no fim da página (18/12) */}
        <div className="acoes acoes-fim">
          {s.id && s.categoria !== 'descanso' && (cancelado
            ? <button type="button" className="botao botao-secundario" onClick={() => mudar('estado', estadoAuto)}>Afinal fiz este treino</button>
            : <button type="button" className="botao botao-secundario" onClick={() => mudar('estado', 'cancelado')}>Não fiz este treino</button>)}
          {s.id && <button type="button" className="botao botao-perigo" onClick={apagar}>Apagar</button>}
        </div>
      </form>
      {listaAberta && (
        <EscolherExercicios
          grupos={gruposDeFichas(exercicios.filter((x) => x.ativo || linhas.some((l) => l.exercicio_id === x.id)))}
          ultimos={ultimos.map((id) => exercicios.find((x) => x.id === id)).filter((x): x is ExercicioFitness => Boolean(x?.ativo))}
          escolhidosIds={linhas.filter((l) => !l.aquecimento).map((l) => l.exercicio_id ?? '')}
          nomeCao={caes.find((c) => c.id === caoUltimos)?.nome ?? null}
          aoEscolher={acrescentarExercicio}
          aoFechar={() => setListaAberta(false)}
        />
      )}
      {dobro && caes && <JaPlaneado cor="fitness" caes={caes} iguais={dobro.iguais} dia={s.data} aoFechar={() => setDobro(null)}
        aoFicarUm={() => guardar(dobro.resposta, dobro.iguais)} aoGuardarDois={() => guardar(dobro.resposta, {})} />}
      {semExercicios && <SemExercicios cor="fitness" aoEscolher={() => { setSemExercicios(false); if (modo === 'livre') setListaAberta(true) }} aoGuardar={confirmarEGuardar} />}
      {perguntar && caesDoRegisto && <ConfirmarCaes caes={caesDoRegisto} cor="fitness" aoResponder={(r) => guardar(r)} aoFechar={() => setPerguntar(false)} />}
    </div>
  )
}

/**
 * Lista dos exercícios para acrescentar (por cima do ecrã, feita para o telemóvel).
 * 18/12: "Procurar" no topo, "Do último treino" primeiro, e o escolhido fica com ✓ na lista
 * (tocar outra vez tira). A lista fica onde estava (não volta ao topo). "Feito" fecha.
 */
function EscolherExercicios({ grupos, ultimos, escolhidosIds, nomeCao, aoEscolher, aoFechar }: {
  grupos: { letra: string; titulo: string; fichas: ExercicioFitness[] }[]
  ultimos: ExercicioFitness[]
  escolhidosIds: string[]
  nomeCao: string | null
  aoEscolher: (id: string) => void
  aoFechar: () => void
}) {
  const [busca, setBusca] = useState('')
  useVoltarFecha(aoFechar)
  const normal = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const termo = normal(busca.trim())
  const serve = (x: ExercicioFitness) => !termo || normal(`${x.codigo ?? ''} ${x.nome}`).includes(termo)
  const item = (x: ExercicioFitness, semAntes: boolean) => {
    const ja = escolhidosIds.includes(x.id)
    return (
      <button type="button" key={x.id} aria-pressed={ja} className={`folha-item ${ja ? 'escolhido' : ''}`} onClick={() => aoEscolher(x.id)}>
        {x.codigo && <span className="ficha-fit-codigo">{x.codigo}</span>}
        <NomeExercicio nome={x.nome} semAntes={semAntes} />
        {ja && <span className="folha-visto" aria-hidden>✓</span>}
      </button>
    )
  }
  const filtrados = grupos.map((g) => ({ ...g, fichas: g.fichas.filter(serve) })).filter((g) => g.fichas.length)
  const doUltimo = termo ? [] : ultimos
  const n = escolhidosIds.length
  return (
    <div className="folha-fundo" onClick={aoFechar}>
      <div className="folha" role="dialog" aria-label="Acrescentar exercício" onClick={(e) => e.stopPropagation()}>
        <div className="folha-topo">
          <strong>Acrescentar exercício</strong>
          <button type="button" className="botao botao-fitness" onClick={aoFechar}>Feito{n ? ` (${n})` : ''}</button>
        </div>
        <div className="folha-procurar">
          <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="🔎 Procurar (ex.: cubo, pivô, vénia)" aria-label="Procurar exercício" />
        </div>
        <div className="folha-lista">
          {doUltimo.length > 0 && (
            <section className="tema-ultimo">
              <h3>⭐ Do último treino{nomeCao ? ` do ${nomeCao}` : ''}</h3>
              {doUltimo.map((x) => item(x, false))}
            </section>
          )}
          {filtrados.length === 0 && <p className="detalhe">Nenhum exercício com "{busca}".</p>}
          {filtrados.map((g) => (
            <section key={g.titulo} className={temaGrupo(g.letra)}>
              <h3>{g.titulo}</h3>
              {g.fichas.map((x) => item(x, !!g.letra))}
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}
