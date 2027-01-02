import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { calendarioNoDia, ecraAnterior } from '../lib/anterior'
import { supabase } from '../lib/supabase'
import { useNavegarGuardado, usePorGuardar } from '../lib/saida'
import { useAuth } from '../lib/auth'
import { apagarFotoSeLivre, enviarFoto, useFotoUrl } from '../lib/fotos'
import { caesIniciais, EscolherCaes, EscolherUmCao } from '../componentes/FiltroCaes'
import { Voltar } from '../componentes/Voltar'
import { caminho, pontas, useCaes, useCompetencias } from '../lib/dados'
import { formatarData, hojeISO, somarDias } from '../lib/datas'
import { mesmoTreino, mesmaLista } from '../lib/treinosDia'
import { DiasRapidos } from '../componentes/DiasRapidos'
import { gruposAgility } from '../lib/evolucao'
import { juntarAulas, lerAulas, mesmaAula, mesmoTreinador, type LinhaAula } from '../lib/aulas'
import { DIAS_FOCO_TREINADOR } from '../lib/foco'
import { NOMES_CATEGORIA, type Anexo, type CategoriaSessao, type EstadoTreino, type Treino, type TreinoCompetencia } from '../lib/tipos'
import { Carregando, Erro, traduzirErro } from '../componentes/Comuns'
import { IcCamara, IcLixo } from '../componentes/Icones'
import { ResumoRegisto } from '../componentes/ResumoRegisto'
import { agruparGrids, catDoCao, nomeCurtoGrid, useGrids } from '../lib/grids'
import { FichaGrid } from '../componentes/Grids'
import { JaPlaneado, Perguntar, SemExercicios, type PlanosIguais } from '../componentes/Perguntar'
import { AvisoAjustar, ConfirmarCaes, type RespostaCaes } from '../componentes/ConfirmarCaes'
import { AvisoPlanoOutro, AvisoTreinoGuardado } from '../componentes/AvisoPlanoOutro'
import { quemPorDefeito, usePlanoOutros } from '../lib/planoOutros'
import { juntarMudancas, soMudancas, useGemeos } from '../lib/gemeos'
import { descansosJaMarcados, textoJaDescanso } from '../lib/marcarDescanso'
import { EscolherMotivo } from '../componentes/Motivos'
import type { MotivoTipo } from '../lib/motivos'
import { BotaoSugestao, SugestaoAgility } from '../componentes/SugestaoAgility'
import type { SugestaoAgilityEstado } from '../componentes/MontarTreinoAgility'
import { exerciciosDe, LinhaExercicio, nosDe, novoExercicio, type ExercicioTreino } from '../componentes/Exercicios'

type Rascunho = Partial<Treino> & { cao_id: string; data: string; estado: EstadoTreino; categoria: CategoriaSessao }
type FotoNova = { chave: string; ficheiro: File; previa: string }

function Miniatura({ caminho, aoRemover }: { caminho: string; aoRemover: () => void }) {
  const url = useFotoUrl(caminho)
  return (
    <div className="miniatura">
      {url ? <a href={url} target="_blank" rel="noreferrer"><img src={url} alt="Fotografia do treino" /></a> : <span className="carregando"><span /></span>}
      <button type="button" className="remover" aria-label="Remover fotografia" onClick={aoRemover}><IcLixo tamanho={16} /></button>
    </div>
  )
}

// Para saber se dois planos do mesmo dia são iguais
type PlanoAgility = Pick<Treino, 'id' | 'km' | 'treinador'> & { treino_competencias?: { competencia_id: string; nota: string | null }[]; treino_grids?: { exercicio_id: string }[] }
const SELECAO_PLANO = 'id, cao_id, estado, categoria, km, treinador, treino_competencias(competencia_id, nota), treino_grids(exercicio_id)'
const assinaturaPlano = (p: PlanoAgility) => JSON.stringify([
  p.km ?? null, p.treinador ?? null,
  (p.treino_competencias ?? []).map((c) => `${c.competencia_id}:${c.nota ?? ''}`).sort(),
  (p.treino_grids ?? []).map((g) => g.exercicio_id).sort(),
])

// Alterar um treino guardado: o registo completo do outro cão
type TreinoGuardado = Treino & { treino_grids?: { exercicio_id: string }[] }
const SELECAO_GUARDADO = '*, treino_competencias(competencia_id, estrelas, nota), treino_grids(exercicio_id)'

const texto = (v: string | null | undefined) => (v ?? '').trim() || null

export default function TreinoForm() {
  const { tid } = useParams()
  const [params] = useSearchParams()
  const navegar = useNavegarGuardado()
  const local = useLocation()
  // Vindo do "Não sei o que fazer": cães e exercícios já escolhidos
  const sugerida = tid ? undefined : (local.state as { sugestao?: SugestaoAgilityEstado } | null)?.sugestao
  const { utilizador } = useAuth()
  const caes = useCaes()
  const competencias = useCompetencias()
  const inputFoto = useRef<HTMLInputElement>(null)

  const [t, setT] = useState<Rascunho | null>(tid ? null : {
    cao_id: params.get('cao') ?? '',
    data: params.get('data') ?? hojeISO(),
    estado: (() => {
      const pedido = (params.get('estado') as EstadoTreino) || 'planeado'
      const data = params.get('data') ?? hojeISO()
      if (data < hojeISO() && pedido === 'planeado') return 'realizado'
      if (data > hojeISO() && pedido === 'realizado') return 'planeado'
      return pedido
    })(),
    categoria: (['descanso', 'trilho'].includes(params.get('categoria') ?? '') ? params.get('categoria') : 'treino') as CategoriaSessao,
  })
  // Estrelas e notas de cada escolha (por id da escolha)
  const [comps, setComps] = useState<TreinoCompetencia[]>([])
  // A lista "Exercício 1, Exercício 2…" (cada um é um caminho na árvore)
  const [exs, setExs] = useState<ExercicioTreino[] | null>(tid ? null : [novoExercicio()])
  const [idsCarregados, setIdsCarregados] = useState<string[] | null>(null)
  // Vindo do A Team: ✓ "foi isto" (feito=1) ou ✗ "treinei outra coisa" (mudou=1)
  const vemFeito = params.has('feito')
  const vemMudou = params.has('mudou')
  const rapido = vemFeito || vemMudou
  const [gridIds, setGridIds] = useState<string[]>([])
  const grids = useGrids()
  const [anexos, setAnexos] = useState<Anexo[]>([])
  const [removidos, setRemovidos] = useState<Anexo[]>([])
  const [fotosNovas, setFotosNovas] = useState<FotoNova[]>([])
  const [erro, setErro] = useState<string | null>(null)
  const [aGuardar, setAGuardar] = useState(false)
  // Registo para vários cães: estrelas de cada cão (por id da escolha)
  const [estrelasCaes, setEstrelasCaes] = useState<Record<string, Record<string, number | null>>>({})
  // Seminário / treino com treinador: um interruptor e o nome (com os nomes já usados como sugestão)
  const [comTreinador, setComTreinador] = useState<boolean | null>(null)
  // Descanso forçado (com motivo) ou planeado
  const [forcado, setForcado] = useState(false)
  const [aulas, setAulas] = useState<LinhaAula[] | null>(null)
  const treinadores = useMemo(() => [...new Set((aulas ?? []).map((x) => x.treinador?.trim()).filter((n): n is string => Boolean(n)))].sort((a, b) => a.localeCompare(b, 'pt')), [aulas])
  // Duração e valor da aula: só o que a Ana escrever agora (sem isso, vale o que se sabe da aula)
  const [aulaEscrita, setAulaEscrita] = useState<{ min?: number | null; valor?: number | null }>({})
  // Simplificações de 18/12: topo numa linha ("✏️ mudar" abre), "Planear isto" guarda logo
  const [editarTopo, setEditarTopo] = useState(false)
  const [guardarJa, setGuardarJa] = useState(false)
  const [verSugestao, setVerSugestao] = useState(false)
  const [estadoAntes, setEstadoAntes] = useState<EstadoTreino | null>(null)
  const formRef = useRef<HTMLFormElement>(null)
  useEffect(() => {
    if (!guardarJa) return
    setGuardarJa(false)
    formRef.current?.requestSubmit()
  }, [guardarJa])
  // Registo guardado tal como estava ao abrir (para saber o que mudou)
  const [guardado, setGuardado] = useState<Treino | null>(null)
  const [gridsCarregados, setGridsCarregados] = useState<string[]>([])
  const [focoCarregado, setFocoCarregado] = useState('[[],""]')
  // Abriu um plano: ao confirmar, para quem se grava (null = a escolha à partida)
  const [eraPlano, setEraPlano] = useState(false)
  const [paraQuem, setParaQuem] = useState<string[] | null>(null)
  // Treino com treinador: "o que preciso de treinar mais" (vai para as sugestões do Agility, como depois da prova)
  const [focoIds, setFocoIds] = useState<string[]>([])
  const [focoNota, setFocoNota] = useState('')
  const [focoExiste, setFocoExiste] = useState(false)
  useEffect(() => {
    lerAulas().then(setAulas, () => {})
  }, [])

  useEffect(() => {
    if (!tid) return
    // Tudo ou nada: se uma parte não chegar, mostra o erro (abrir sem os Grids e guardar apagava-os)
    Promise.all([
      supabase.from('treinos_agility').select('*, treino_competencias(id, competencia_id, estrelas, nota)').eq('id', tid).single(),
      supabase.from('treino_grids').select('exercicio_id, ordem').eq('treino_id', tid).order('ordem'),
      supabase.from('focos_treino').select('competencia_ids, nota').eq('prova_chave', tid).limit(1),
    ]).then(([{ data, error }, rGrids, rFoco]) => {
      const falha = error ?? rGrids.error ?? rFoco.error
      if (falha) { setErro(traduzirErro(falha)); return }
      const { treino_competencias, ...resto } = data as Treino
      const feitoAgora = (vemFeito || vemMudou) && resto.estado === 'planeado' && resto.data <= hojeISO()
      setEraPlano(resto.estado === 'planeado')
      setGuardado(data as Treino)
      setT(feitoAgora ? { ...resto, estado: 'realizado' } : resto)
      setForcado(resto.categoria === 'descanso' && Boolean(resto.motivo_tipo))
      setComps(vemMudou ? [] : treino_competencias ?? [])
      setIdsCarregados(vemMudou ? [] : (treino_competencias ?? []).map((c) => c.competencia_id))
      const lista = (rGrids.data ?? []).map((g) => g.exercicio_id as string)
      setGridIds(lista); setGridsCarregados(lista)
      const f = rFoco.data?.[0] as { competencia_ids: string[]; nota: string | null } | undefined
      if (f) { setFocoExiste(true); setFocoIds(f.competencia_ids); setFocoNota(f.nota ?? ''); setFocoCarregado(JSON.stringify([f.competencia_ids, f.nota ?? ''])) }
    })
    supabase.from('anexos').select('*').eq('treino_agility_id', tid).order('criado_em').then(({ data }) => setAnexos(data ?? []))
  }, [tid, vemFeito, vemMudou])

  // Quando já há escolhas e a árvore, monta a lista de exercícios
  useEffect(() => {
    if (exs || !idsCarregados || (idsCarregados.length && competencias.length === 0)) return
    const lista = exerciciosDe(competencias, idsCarregados)
    setExs(lista.length ? lista : [novoExercicio()])
  }, [exs, idsCarregados, competencias])

  // Registo novo: por defeito para todos os cães ativos (o primeiro é o de onde se veio).
  const [escolhidos, setEscolhidos] = useState<string[] | null>(null)
  const [perguntar, setPerguntar] = useState(false)
  const [semExercicios, setSemExercicios] = useState(false)
  const [perderExercicios, setPerderExercicios] = useState(false)
  const [dobro, setDobro] = useState<{ resposta?: RespostaCaes; iguais: PlanosIguais } | null>(null)
  useEffect(() => {
    if (tid || !caes || escolhidos) return
    const ids = sugerida?.caes.length ? sugerida.caes : caesIniciais(caes, params.get('cao'), params.has('so'))
    setEscolhidos(ids)
    setT((atual) => (atual ? { ...atual, cao_id: ids[0] ?? '' } : atual))
  }, [tid, caes, escolhidos, params, sugerida])
  // Exercícios sugeridos: montados quando a árvore já chegou
  const [sugeridaPosta, setSugeridaPosta] = useState(false)
  useEffect(() => {
    if (!sugerida || sugeridaPosta || competencias.length === 0) return
    setSugeridaPosta(true)
    setExs(sugerida.pontas.map((id) => ({ chave: crypto.randomUUID(), caminho: caminho(competencias, id).map((c) => c.id), aberto: false })))
  }, [sugerida, sugeridaPosta, competencias])
  const mudarEscolhidos = (ids: string[]) => {
    setEscolhidos(ids)
    setT((atual) => (atual ? { ...atual, cao_id: ids[0] ?? '' } : atual))
  }

  // Confirmar (ou cancelar) um plano: grava para os dois ou só para um (pedido da Ana, 25/12)
  const aConfirmar = eraPlano && t?.id && t.estado !== 'planeado' && t.data <= hojeISO() && t.categoria !== 'descanso' ? { id: t.id, cao_id: t.cao_id, data: t.data, categoria: t.categoria } : null
  const planosOutros = usePlanoOutros<PlanoAgility>('treinos_agility', SELECAO_PLANO, aConfirmar, caes, assinaturaPlano)

  // Alterar um treino já guardado: nos dois cães ou só num (pedido da Ana, 26/12)
  const gemeos = useGemeos<TreinoGuardado>('treinos_agility', SELECAO_GUARDADO, aConfirmar ? null : guardado, caes, assinaturaPlano, guardado?.categoria !== 'treino')
  const outros = aConfirmar ? planosOutros : gemeos

  // Registo novo de descanso: quem já tem descanso nesse dia (só conta um; pedido da Ana, 28/12)
  const [jaDescanso, setJaDescanso] = useState<string[]>([])
  const diaDescanso = !tid && t?.categoria === 'descanso' ? t.data : null
  useEffect(() => {
    setJaDescanso([])
    if (!diaDescanso || !caes) return
    let ativo = true
    descansosJaMarcados(caes.map((c) => c.id), [diaDescanso]).then((l) => { if (ativo) setJaDescanso(l.map((d) => d.cao_id)) }, () => {})
    return () => { ativo = false }
  }, [diaDescanso, caes])

  // Liberta as pré-visualizações das fotografias quando se sai da página
  const previas = useRef<string[]>([])
  useEffect(() => () => previas.current.forEach((u) => URL.revokeObjectURL(u)), [])

  usePorGuardar(t && exs && caes ? [t, comps, exs.map((x) => x.caminho), gridIds, focoIds, focoNota, estrelasCaes, escolhidos, paraQuem, comTreinador, aulaEscrita, forcado, fotosNovas.length, removidos.length] : null)

  if (erro && !t) return <div className="pagina estreita"><Erro mensagem={erro} /></div>
  if (!t || !caes || !exs) return <div className="pagina"><Carregando /></div>

  const mudar = <K extends keyof Rascunho>(campo: K, valor: Rascunho[K]) => setT({ ...t, [campo]: valor })
  const cao = caes.find((c) => c.id === t.cao_id)
  // Datas futuras: planeado ou cancelado. Hoje ou antes: realizado ou cancelado
  // (o "planeado" só aparece hoje se o treino ainda estiver por fazer).
  const hoje = hojeISO()
  // Veio de "Planear": é um plano, não um registo (por isso sem Realizado)
  const vemPlanear = !t.id && params.get('estado') === 'planeado'
  function mudarData(data: string) {
    if (!t) return
    let estado = t.estado
    if (data > hoje && estado === 'realizado') estado = 'planeado'
    if (data < hoje && estado === 'planeado') estado = 'realizado'
    setT({ ...t, data, estado })
  }
  const voltarPara = rapido ? '/' : t.cao_id ? `/calendario?d=${t.data}` : '/agility'
  const ids = nosDe(exs)
  const escolhida = (id: string) => ids.includes(id)
  const infoDe = (id: string) => comps.find((c) => c.competencia_id === id)
  // Vários cães no mesmo registo: cada um tem as suas estrelas
  const quem = !outros?.length ? null : paraQuem ?? (aConfirmar && planosOutros ? quemPorDefeito(t.cao_id, planosOutros) : [t.cao_id])
  const soDono = !aConfirmar && quem?.length === 1 && quem[0] === t.cao_id
  const caesPossiveis = quem ? caes.filter((c) => c.id === t.cao_id || outros?.some((o) => o.cao.id === c.id)) : []
  const caesDoRegisto = quem && soDono ? null : quem ? caesPossiveis.filter((c) => quem.includes(c.id)) : !t.id && (escolhidos?.length ?? 0) > 1 ? (escolhidos ?? []).map((id) => caes.find((c) => c.id === id)).filter((c) => c !== undefined) : null
  // Num treino guardado, as estrelas de cada cão partem das que ele já tinha
  const doDono = (caoId: string) => !aConfirmar && Boolean(t.id) && caoId === t.cao_id
  const estrelaDe = (caoId: string, chave: string): number | null => {
    if (doDono(caoId)) return infoDe(chave)?.estrelas ?? null
    const posta = estrelasCaes[caoId]?.[chave]
    if (posta !== undefined) return posta
    const dele = aConfirmar ? null : gemeos?.find((g) => g.cao.id === caoId)?.plano
    return dele?.treino_competencias?.find((c) => c.competencia_id === chave)?.estrelas ?? null
  }
  const mudarEstrelaDe = (caoId: string, chave: string, v: number | null) => doDono(caoId)
    ? mudarComp(chave, { estrelas: v })
    : setEstrelasCaes({ ...estrelasCaes, [caoId]: { ...estrelasCaes[caoId], [chave]: v } })
  const linhasEstrelas = (chave: string) => (caesDoRegisto ?? []).map((c) => ({ cao: c, valor: estrelaDe(c.id, chave), aoMudar: (v: number | null) => mudarEstrelaDe(c.id, chave, v) }))
  const temTreinador = comTreinador ?? Boolean(t.treinador)
  // Aula com treinador: um só valor para os cães todos. Aula já apontada (também pelo outro cão) → o que lá está;
  // registo novo → o mesmo da última aula com este treinador.
  const valoresAula = (linhas: LinhaAula[] | null) => {
    const nome = t.treinador?.trim()
    const antiga = guardado?.estado === 'realizado' && guardado.treinador ? guardado : null
    const sabido = (): { min: number | null; valor: number | null; lembrado?: boolean } => {
      if (!nome) return { min: null, valor: null }
      if (!linhas) return { min: antiga?.aula_min ?? null, valor: antiga?.aula_valor ?? null }
      const [desta] = juntarAulas(linhas.filter((l) => mesmaAula(l, { data: t.data, treinador: nome })))
      if (desta) return desta
      if (antiga) {
        // Mudou o dia ou o nome: o pagamento só vem atrás se não ficar lá o treino de outro cão
        const vao = [antiga.id, ...(gemeos ?? []).filter((g) => quem?.includes(g.cao.id)).map((g) => g.plano?.id)]
        const daAntiga = linhas.filter((l) => l.estado === 'realizado' && mesmaAula(l, antiga))
        return (daAntiga.every((l) => vao.includes(l.id)) ? juntarAulas(daAntiga)[0] : null) ?? { min: null, valor: null }
      }
      const doMesmo = juntarAulas(linhas.filter((l) => mesmoTreinador(l.treinador, nome)))
      return { lembrado: true, min: doMesmo.find((a) => a.min != null)?.min ?? null, valor: doMesmo.find((a) => a.valor != null)?.valor ?? null }
    }
    const s = sabido()
    return { min: aulaEscrita.min !== undefined ? aulaEscrita.min : s.min, valor: aulaEscrita.valor !== undefined ? aulaEscrita.valor : s.valor, lembrado: Boolean(s.lembrado) && aulaEscrita.valor === undefined }
  }
  const aula = valoresAula(aulas)
  // A opção "Grids" (primeiro nível) abre a lista de exercícios de grids
  const compGrids = competencias.find((c) => !c.pai_id && c.nome.trim().toLowerCase() === 'grids')
  const comGrids = Boolean(compGrids && escolhida(compGrids.id))
  const catCao = catDoCao(cao?.categoria_competicao)
  const alternarGrid = (gid: string) => setGridIds(gridIds.includes(gid) ? gridIds.filter((x) => x !== gid) : [...gridIds, gid])

  function mudarComp(id: string, dados: Partial<TreinoCompetencia>) {
    setComps(comps.some((c) => c.competencia_id === id)
      ? comps.map((c) => (c.competencia_id === id ? { ...c, ...dados } : c))
      : [...comps, { competencia_id: id, estrelas: null, nota: null, ...dados }])
  }
  // Apagar o único exercício deixa um vazio aberto, para se poder escolher outro
  const tirarEx = (k: string) => {
    const resto = exs.filter((x) => x.chave !== k)
    setExs(resto.length ? resto : [novoExercicio()])
  }
  // Só um exercício aberto de cada vez: abrir um fecha os outros (e tira os vazios)
  const abrirOuMudar = (k: string, ex: ExercicioTreino) => setExs(exs
    .filter((x) => x.chave === k || x.caminho.length > 0)
    .map((x) => (x.chave === k ? ex : ex.aberto ? { ...x, aberto: false } : x)))
  const juntarEx = () => setExs([...exs.filter((x) => x.caminho.length > 0).map((x) => ({ ...x, aberto: false })), novoExercicio()])

  function juntarFotos(lista: FileList | null) {
    if (!lista) return
    const novas = Array.from(lista).map((f) => ({ chave: crypto.randomUUID(), ficheiro: f, previa: URL.createObjectURL(f) }))
    previas.current.push(...novas.map((f) => f.previa))
    setFotosNovas([...fotosNovas, ...novas])
  }

  const avisoDescanso = textoJaDescanso(caes.filter((c) => (escolhidos ?? []).includes(c.id)), jaDescanso, forcado)

  // Registo novo para vários cães: primeiro pergunta "Igual para os dois?"
  function aoSubmeter(e: FormEvent) {
    e.preventDefault()
    if (!t) return
    if (t.categoria === 'treino' && t.estado !== 'cancelado' && ids.length === 0) return setSemExercicios(true)
    // Um treino com exercícios que passa a descanso ou trilho fica sem eles
    if (t.id && t.categoria !== 'treino' && guardado?.categoria === 'treino' && idsCarregados?.length) return setPerderExercicios(true)
    confirmarEGuardar()
  }
  function confirmarEGuardar() {
    setSemExercicios(false); setPerderExercicios(false)
    if (!t) return
    if (!t.id && (escolhidos?.length ?? 0) > 1 && !avisoDescanso) return setPerguntar(true)
    guardar()
  }

  /** Planos iguais a este (mesmo dia e mesmos exercícios) que estes cães já têm. */
  async function planosIguais(paraCaes: string[]): Promise<PlanosIguais> {
    if (!t) return {}
    const { data, error } = await supabase.from('treinos_agility').select('id, cao_id, treino_competencias(competencia_id), treino_grids(exercicio_id)').in('cao_id', paraCaes).eq('data', t.data)
      .eq('estado', 'planeado').eq('categoria', t.categoria)
    if (error) throw error
    return Object.fromEntries(((data ?? []) as { id: string; cao_id: string; treino_competencias: { competencia_id: string }[] | null; treino_grids: { exercicio_id: string }[] | null }[])
      .filter((p) => t.categoria !== 'treino' || (mesmaLista((p.treino_competencias ?? []).map((c) => c.competencia_id), ids) && mesmaLista((p.treino_grids ?? []).map((g) => g.exercicio_id), comGrids ? gridIds : [])))
      .map((p) => [p.cao_id, p.id]))
  }

  async function guardar(resposta?: RespostaCaes, trocar?: PlanosIguais) {
    setPerguntar(false); setDobro(null)
    if (!utilizador || !t) return
    const paraCaes = quem ?? (t.id ? [t.cao_id] : resposta?.caes ?? escolhidos ?? [])
    if (!paraCaes.length || !paraCaes[0]) return setErro('Escolha o cão.')
    const idsPorCao: Record<string, string> = {}
    setAGuardar(true); setErro(null)
    try {
      const cat = t.categoria
      if (!t.id && !trocar && t.estado === 'planeado' && cat !== 'descanso') {
        const iguais = await planosIguais(paraCaes)
        if (Object.keys(iguais).length) { setDobro({ resposta, iguais }); setAGuardar(false); return }
      }
      // O descanso é sempre um dia "feito": conta no planeamento e nos balanços
      const estado: EstadoTreino = cat === 'descanso' ? 'realizado' : t.estado
      const realizado = estado === 'realizado' && cat === 'treino'
      const escolhas = cat === 'treino' ? ids.map((id) => ({ competencia_id: id, estrelas: infoDe(id)?.estrelas ?? null, nota: infoDe(id)?.nota ?? null })) : []
      const nomeTreinador = realizado && temTreinador ? texto(t.treinador) : null
      const linhasAula = nomeTreinador ? aulas ?? await lerAulas() : []
      const aulaFinal = nomeTreinador ? valoresAula(linhasAula) : { min: null, valor: null }
      const dados = {
        data: t.data,
        estado,
        categoria: cat,
        km: cat === 'trilho' && t.km != null && String(t.km) !== '' ? Number(t.km) : null,
        nadou: cat === 'trilho' ? Boolean(t.nadou) : null,
        treinador: cat === 'treino' && temTreinador ? texto(t.treinador) : null,
        tipo: cat === 'treino' ? competencias.filter((c) => !c.pai_id && escolhas.some((x) => x.competencia_id === c.id)).map((c) => c.nome).join(', ') || null : null,
        objetivo_sessao: texto(t.objetivo_sessao),
        exercicios_realizados: cat === 'treino' ? texto(t.exercicios_realizados) : null,
        duracao_min: cat !== 'descanso' && t.duracao_min ? Math.round(Number(t.duracao_min)) : null,
        aula_min: aulaFinal.min ? Math.round(aulaFinal.min) : null,
        aula_valor: aulaFinal.valor,
        correu_bem: texto(t.correu_bem),
        correu_menos_bem: texto(t.correu_menos_bem),
        dificuldades: texto(t.dificuldades),
        observacoes: texto(t.observacoes),
        // Motivo: do cancelamento, ou do descanso forçado (descanso planeado = sem motivo)
        motivo_tipo: cat === 'descanso' ? (forcado ? t.motivo_tipo ?? 'outro' : null) : estado === 'cancelado' ? t.motivo_tipo ?? null : null,
        proxima_sessao: texto(t.proxima_sessao),
      }
      // Um cão só tem um descanso por dia: quem já o tem fica como está (ou recebe só o motivo)
      const descansos = cat === 'descanso' ? (await descansosJaMarcados(paraCaes, [t.data])).filter((d) => d.id !== t.id) : []
      // Fotografias novas: enviadas uma vez e ligadas a cada cão escolhido
      const caminhosNovos: string[] = []
      for (const f of fotosNovas) caminhosNovos.push(await enviarFoto(utilizador.id, 'treinos', f.ficheiro))

      // Um registo igual para cada cão escolhido (depois cada um pode ser editado à parte)
      const porCao = Boolean(caesDoRegisto)
      for (const caoDoRegisto of paraCaes) {
      // Estrelas: as do cão (registo para vários cães) ou as únicas que há
      const estrelaFinal = (chave: string, unica: number | null | undefined) => (porCao ? estrelaDe(caoDoRegisto, chave) : unica ?? null)
      const dadosCao = { ...dados, cao_id: caoDoRegisto }
      const gemeo = aConfirmar || caoDoRegisto === t.cao_id ? undefined : gemeos?.find((g) => g.cao.id === caoDoRegisto)
      // Trocou o cão deste treino (o outro não o tinha): o treino passa a ser dele
      const passaPara = gemeo && !gemeo.plano && !gemeo.refazer && !paraCaes.includes(t.cao_id) && paraCaes.length === 1
      let id = (caoDoRegisto === t.cao_id || passaPara ? t.id : gemeo?.refazer ?? (quem ? outros?.find((o) => o.cao.id === caoDoRegisto)?.plano?.id : undefined)) ?? trocar?.[caoDoRegisto]
      // Treino guardado, no do outro cão: só as mudanças feitas agora (o que era diferente nele fica como estava)
      const dele = gemeo?.plano && guardado ? gemeo.plano : null
      const idsDele = dele && cat === 'treino'
        ? [...new Set([...juntarMudancas(idsCarregados ?? [], ids, (dele.treino_competencias ?? []).map((c) => c.competencia_id)), ...ids.filter((x) => estrelasCaes[caoDoRegisto]?.[x])].flatMap((x) => caminho(competencias, x).map((c) => c.id)))]
        : null
      const escolhasCao = !dele || !idsDele ? escolhas : idsDele.map((x) => {
        const antes = guardado?.treino_competencias?.find((c) => c.competencia_id === x)?.nota ?? null
        const agora = infoDe(x)?.nota ?? null
        const nota = ids.includes(x) && texto(agora) !== texto(antes) ? agora : dele.treino_competencias?.find((c) => c.competencia_id === x)?.nota ?? null
        return { competencia_id: x, estrelas: null as number | null, nota }
      })
      const gridsCao = dele ? juntarMudancas(gridsCarregados, gridIds, (dele.treino_grids ?? []).map((g) => g.exercicio_id)) : gridIds
      const jaTem = descansos.find((d) => d.cao_id === caoDoRegisto && d.id !== id)
      if (jaTem) {
        if (id) throw new Error(`O ${caes?.find((c) => c.id === caoDoRegisto)?.nome ?? 'cão'} já tem descanso neste dia.`)
        idsPorCao[caoDoRegisto] = jaTem.id
        if (!forcado && jaTem.estado !== 'planeado') continue
        id = jaTem.id
      }
      const linha = dele && guardado ? {
        ...soMudancas(dados, guardado),
        tipo: cat === 'treino' ? competencias.filter((c) => !c.pai_id && escolhasCao.some((x) => x.competencia_id === c.id)).map((c) => c.nome).join(', ') || null : null,
      } : dadosCao
      if (id) {
        const { error } = await supabase.from('treinos_agility').update(linha).eq('id', id)
        if (error) throw error
      } else {
        // Registo feito num dia que já tinha treino planeado para este cão: o planeado passa a feito (não fica em duplicado)
        if (estado === 'realizado' && t.data <= hojeISO()) {
          const { data: planos, error: eP } = await supabase.from('treinos_agility').select('id, treino_competencias(competencia_id)').eq('cao_id', caoDoRegisto).eq('data', t.data)
            .eq('estado', 'planeado').eq('categoria', cat)
          if (eP) throw eP
          // …mas só se for o mesmo treino: um plano com outros exercícios fica por responder (ninguém disse que não aconteceu)
          const feitos = escolhasCao.map((c) => c.competencia_id)
          id = ((planos ?? []) as { id: string; treino_competencias: { competencia_id: string }[] | null }[])
            .find((p) => cat !== 'treino' || mesmoTreino(competencias, (p.treino_competencias ?? []).map((c) => c.competencia_id), feitos))?.id
        }
        if (id) {
          const { error } = await supabase.from('treinos_agility').update(dadosCao).eq('id', id)
          if (error) throw error
        } else {
          const { data, error } = await supabase.from('treinos_agility').insert(dadosCao).select('id').single()
          if (error) throw error
          id = data.id as string
        }
      }
      idsPorCao[caoDoRegisto] = id

      // Competências: apaga as que saíram e grava as escolhidas
      const idsCao = escolhasCao.map((c) => c.competencia_id)
      const avaliar = new Set(pontas(competencias, idsCao))
      let apagar = supabase.from('treino_competencias').delete().eq('treino_id', id)
      if (idsCao.length) apagar = apagar.not('competencia_id', 'in', `(${idsCao.join(',')})`)
      const { error: e1 } = await apagar
      if (e1) throw e1
      if (idsCao.length) {
        const { error: e2 } = await supabase.from('treino_competencias').upsert(
          escolhasCao.map((c) => ({ treino_id: id, competencia_id: c.competencia_id, estrelas: realizado && avaliar.has(c.competencia_id) ? estrelaFinal(c.competencia_id, c.estrelas) : null, nota: texto(c.nota) })),
          { onConflict: 'treino_id,competencia_id' },
        )
        if (e2) throw e2
      }

      // Exercícios de grids (só se "Grids" estiver escolhido)
      const gridsFinal = cat === 'treino' && compGrids && idsCao.includes(compGrids.id) ? gridsCao : []
      let apagarG = supabase.from('treino_grids').delete().eq('treino_id', id)
      if (gridsFinal.length) apagarG = apagarG.not('exercicio_id', 'in', `(${gridsFinal.join(',')})`)
      const { error: e3 } = await apagarG
      if (e3) throw e3
      if (gridsFinal.length) {
        const { error: e4 } = await supabase.from('treino_grids').upsert(
          gridsFinal.map((g, i) => ({ treino_id: id, exercicio_id: g, ordem: i })),
          { onConflict: 'treino_id,exercicio_id' },
        )
        if (e4) throw e4
      }

      if (caminhosNovos.length) {
        const { error } = await supabase.from('anexos').insert(caminhosNovos.map((caminho) => ({ tipo: 'foto' as const, caminho, treino_agility_id: id })))
        if (error) throw error
      }
      }
      // A aula é uma só: o outro cão fica sempre com a mesma duração e o mesmo valor
      if (nomeTreinador) {
        const idsAula = new Set([...Object.values(idsPorCao), ...linhasAula.filter((l) => l.estado === 'realizado' && l.id !== t.id && mesmaAula(l, dados)).map((l) => l.id)])
        const { error } = await supabase.from('treinos_agility').update({ aula_min: dados.aula_min, aula_valor: dados.aula_valor }).in('id', [...idsAula]).eq('data', t.data)
        if (error) throw error
      }
      // Treino com treinador: o que saiu para treinar mais (um por cão, ligado ao treino)
      if (nomeTreinador && (focoExiste || focoIds.length > 0 || focoNota.trim())) {
        for (const caoF of paraCaes) {
          // Sem mudanças aqui, o outro cão fica com o que já tinha
          if (!aConfirmar && t.id && caoF !== t.cao_id && JSON.stringify([focoIds, focoNota]) === focoCarregado) continue
          const treinoId = idsPorCao[caoF]
          const foco = { inicio: t.data, fim: somarDias(t.data, DIAS_FOCO_TREINADOR), competencia_ids: focoIds, nota: focoNota.trim() || null, origem: nomeTreinador }
          const { data: ja } = await supabase.from('focos_treino').select('id').eq('cao_id', caoF).eq('prova_chave', treinoId).limit(1)
          const { error } = ja?.[0]
            ? await supabase.from('focos_treino').update(foco).eq('id', ja[0].id)
            : await supabase.from('focos_treino').insert({ ...foco, cao_id: caoF, prova_chave: treinoId })
          if (error) throw error
        }
      }
      // Deixou de ser uma aula feita (cancelado, ou sem treinador): o que era para treinar mais também sai
      if (!nomeTreinador && guardado?.treinador && !eraPlano) {
        const { error } = await supabase.from('focos_treino').delete().in('prova_chave', Object.values(idsPorCao))
        if (error) throw error
      }
      // Anexos removidos (o ficheiro só sai se mais nenhum treino o usar)
      for (const a of removidos) {
        const { error } = await supabase.from('anexos').delete().eq('id', a.id)
        if (error) throw error
        await apagarFotoSeLivre(a.caminho)
      }
      if (resposta?.ajustar && idsPorCao[resposta.ajustar]) return navegar(`/agility/treino/${idsPorCao[resposta.ajustar]}?ajustar=1`)
      navegar(params.get('de') === 'ateam' || rapido || (t.data === hoje && ecraAnterior()?.caminho === '/') || (paraCaes.length > 1 && t.data === hoje && ecraAnterior()?.caminho !== '/calendario') ? '/' : calendarioNoDia(t.data))
    } catch (err) {
      setErro(traduzirErro(err))
      setAGuardar(false)
    }
  }

  async function apagarTreino() {
    if (!t?.id || !window.confirm(`Apagar ${t.categoria === 'descanso' ? 'o descanso' : t.categoria === 'trilho' ? 'o trilho' : 'o treino de Agility'} do ${cao?.nome ?? 'cão'} de ${formatarData(t.data)}? Esta ação não pode ser desfeita.`)) return
    const fotos = anexos.map((a) => a.caminho)
    const { error } = await supabase.from('treinos_agility').delete().eq('id', t.id)
    if (error) return setErro(traduzirErro(error))
    // O que ficou "para treinar mais" desta aula sai com ela (senão continuava nas sugestões)
    await supabase.from('focos_treino').delete().eq('prova_chave', t.id)
    for (const c of fotos) await apagarFotoSeLivre(c)
    navegar(ecraAnterior()?.url ?? voltarPara)
  }

  const fotos = anexos
  const blocoDescanso = (
              <div className="descanso-tipo">
                <div className="segmentos" role="radiogroup">
                  <button type="button" role="radio" aria-checked={!forcado} className={!forcado ? 'ativo' : ''} onClick={() => { setForcado(false); mudar('motivo_tipo', null) }}>Planeado</button>
                  <button type="button" role="radio" aria-checked={forcado} className={forcado ? 'ativo' : ''} onClick={() => setForcado(true)}>Forçado</button>
                </div>
                {forcado
                  ? <EscolherMotivo pergunta="Porque não treinou?" valor={t.motivo_tipo} aoMudar={(m: MotivoTipo | null) => mudar('motivo_tipo', m)} texto={t.observacoes} aoMudarTexto={(x) => mudar('observacoes', x)} />
                  : !avisoDescanso && <p className="detalhe">Dia de repouso. Conta no planeamento e nos balanços; não há mais nada a preencher.</p>}
                {avisoDescanso && <p className="aviso" role="status">{avisoDescanso}</p>}
              </div>
  )

  const blocoGrids = grids && (
    <div className="grids-treino">
      {grids.length === 0 ? <p className="detalhe">Ainda sem exercícios. <Link to="/agility/grids" className="link">Abrir Grids</Link></p>
        : agruparGrids(grids.filter((g) => g.ativo || gridIds.includes(g.id))).map((c) => (
          <div key={c.curso}>
            <span className="curso-titulo">{c.curso}</span>
            <div className="chips">
              {c.exercicios.map((g) => (
                <button type="button" key={g.id} aria-pressed={gridIds.includes(g.id)} className={`chip chip-sub ${gridIds.includes(g.id) ? 'ativo' : ''}`} onClick={() => alternarGrid(g.id)}>{nomeCurtoGrid(g)}</button>
              ))}
            </div>
          </div>
        ))}
    </div>
  )

  return (
    <div className="pagina estreita">
      <Voltar para={voltarPara}>{rapido ? 'A Team' : cao ? 'Calendário' : 'Agility'}</Voltar>
      <h1 className="titulo-pagina cor-texto-agility">{t.categoria === 'descanso' ? 'Dia de descanso' : t.categoria === 'trilho' ? 'Trilho' : t.id ? (t.estado === 'planeado' ? 'Treino planeado' : t.estado === 'realizado' ? (rapido ? 'Treino feito ✓' : 'Treino realizado') : 'Treino cancelado') : t.estado === 'realizado' ? 'Registar treino' : t.estado === 'cancelado' ? 'Treino cancelado' : 'Planear treino'}</h1>

      {params.has('ajustar') && t.id && <AvisoAjustar nome={cao?.nome} />}
      <form ref={formRef} className="formulario" onSubmit={aoSubmeter}>
        {rapido && t.id && !quem && (
          <p className="rapido-topo">{cao?.nome} · {t.data === hoje ? 'hoje' : t.data}{t.estado !== 'cancelado' && <> · <button type="button" className="link" onClick={() => { setEstadoAntes(t.estado); mudar('estado', 'cancelado') }}>Foi cancelado</button></>}</p>
        )}
        {rapido && quem && outros && (
          <section className="cartao">
            <ResumoRegisto caes={[]} data={t.data} hoje={hoje} escolher={{ todos: caesPossiveis, escolhidos: quem, aoMudar: setParaQuem }} />
            {aConfirmar ? <AvisoPlanoOutro outros={outros} escolhidos={quem} /> : <AvisoTreinoGuardado outros={outros} escolhidos={quem} dono={t.cao_id} />}
          </section>
        )}
        {!(rapido && t.id) && !editarTopo && t.cao_id && (
          <section className="cartao resumo-com-tipo">
            <ResumoRegisto caes={(caesDoRegisto ?? (cao ? [cao] : []))} data={t.data} hoje={hoje} aoMudar={() => setEditarTopo(true)}
              planear={!t.id && t.estado === 'planeado' ? { aoEscolher: mudarData } : undefined}
              escolher={quem ? { todos: caesPossiveis, escolhidos: quem, aoMudar: setParaQuem } : !t.id && caes.filter((c) => c.ativo).length > 1 ? { todos: caes.filter((c) => c.ativo), escolhidos: escolhidos ?? [], aoMudar: mudarEscolhidos } : undefined} />
            {quem && outros && (aConfirmar ? <AvisoPlanoOutro outros={outros} escolhidos={quem} /> : <AvisoTreinoGuardado outros={outros} escolhidos={quem} dono={t.cao_id} />)}
            <div className="chips tipo-sessao" role="radiogroup" aria-label="O que é?">
              {(Object.keys(NOMES_CATEGORIA) as CategoriaSessao[]).map((c) => (
                <button type="button" key={c} role="radio" aria-checked={t.categoria === c} className={`chip cat-${c} ${t.categoria === c ? 'ativo' : ''}`} onClick={() => mudar('categoria', c)}>
                  {NOMES_CATEGORIA[c]}
                </button>
              ))}
            </div>
            {t.categoria === 'descanso' && blocoDescanso}
          </section>
        )}
        <section className="cartao formulario" hidden={(rapido && Boolean(t.id)) || (!(rapido && t.id) && !editarTopo && Boolean(t.cao_id))}>
          <div className="duas-colunas">
            {quem ? !aConfirmar && <EscolherCaes caes={caesPossiveis} escolhidos={quem} aoMudar={(ids) => ids.length && setParaQuem(ids)} /> : t.id ? !aConfirmar && caes.length > 1 ? null : (
              <EscolherUmCao caes={caes.filter((c) => c.ativo || c.id === t.cao_id)} atual={t.cao_id} aoMudar={(id) => mudar('cao_id', id)} />
            ) : <EscolherCaes caes={caes} escolhidos={escolhidos ?? []} aoMudar={mudarEscolhidos} />}
            <div>
              <label>Data *
                <input type="date" required value={t.data} min={t.estado === 'planeado' ? hoje : undefined} max={t.estado === 'realizado' ? hoje : undefined} onChange={(e) => mudarData(e.target.value)} />
              </label>
              {/* Regra da Ana (17/12): Planear = hoje ou dias seguintes; Registar = hoje ou dias anteriores */}
              {!t.id && t.estado === 'planeado' && <DiasRapidos atual={t.data} hoje={hoje} aoEscolher={mudarData} />}
            </div>
          </div>
          <fieldset>
            <legend>O que é?</legend>
            <div className="segmentos" role="radiogroup">
              {(Object.keys(NOMES_CATEGORIA) as CategoriaSessao[]).map((c) => (
                <button type="button" key={c} role="radio" aria-checked={t.categoria === c} className={`cat-${c} ${t.categoria === c ? 'ativo' : ''}`} onClick={() => mudar('categoria', c)}>
                  {NOMES_CATEGORIA[c]}
                </button>
              ))}
            </div>
            {t.categoria === 'descanso' && blocoDescanso}
          </fieldset>
        </section>

        {t.categoria === 'trilho' && t.estado !== 'cancelado' && (
          <section className="cartao formulario">
            <h2>Trilho</h2>
            <div className="duas-colunas">
              <label>Quilómetros
                <input type="number" inputMode="decimal" min={0} max={200} step={0.1} value={t.km ?? ''} onChange={(e) => mudar('km', e.target.value === '' ? null : Number(e.target.value))} placeholder="Ex.: 6,5" />
              </label>
              <label className="caixa nadou">
                <input type="checkbox" checked={Boolean(t.nadou)} onChange={(e) => mudar('nadou', e.target.checked)} /> Nadou
              </label>
            </div>
          </section>
        )}

        {t.categoria === 'treino' && t.estado !== 'cancelado' && <section className="cartao formulario">
          <h2>{t.estado === 'realizado' ? 'Exercícios' : 'Plano da sessão'}</h2>
          {/* Sugestão só quando a Ana pede (21/12: "fica demasiada info no cartão de planear") */}
          {!t.id && (t.estado === 'planeado' || t.data === hoje) && exs.every((x) => x.caminho.length === 0) && (escolhidos?.length ?? 0) > 0 && competencias.length > 0 && (
            verSugestao ? (
              <SugestaoAgility key={t.data + (escolhidos ?? []).join()} caes={(escolhidos ?? []).map((id) => caes.find((c) => c.id === id)).filter((c) => c !== undefined)}
                competencias={competencias} dia={t.data} curto rotuloUsar={t.estado === 'planeado' ? 'Planear isto' : 'Usar isto'}
                aoUsar={(ps) => { setExs(ps.map((id) => ({ chave: crypto.randomUUID(), caminho: caminho(competencias, id).map((c) => c.id), aberto: false }))); if (t.estado === 'planeado') setGuardarJa(true) }} />
            ) : <BotaoSugestao aoTocar={() => setVerSugestao(true)} />
          )}
          <fieldset>
            <div className="lista-exercicios">
              {exs.map((ex, i) => {
                const ponta = ex.caminho[ex.caminho.length - 1]
                return (
                  <LinhaExercicio key={ex.chave} n={i + 1} ex={ex} competencias={competencias}
                    aoMudar={(novo) => abrirOuMudar(ex.chave, novo)} aoTirar={() => tirarEx(ex.chave)}
                    nota={(id) => infoDe(id)?.nota ?? ''} mudarNota={(id, v) => mudarComp(id, { nota: v })}
                    estrelas={t.estado === 'realizado' && ponta && pontas(competencias, ids).includes(ponta)
                      ? { valor: infoDe(ponta)?.estrelas ?? null, aoMudar: (v) => mudarComp(ponta, { estrelas: v }) } : undefined}
                    estrelasCaes={caesDoRegisto && t.estado === 'realizado' && ponta && pontas(competencias, ids).includes(ponta) ? linhasEstrelas(ponta) : undefined}
                    temExtra={(id) => id === compGrids?.id}
                    extra={(id) => id === compGrids?.id && grids ? blocoGrids : null} />
                )
              })}
            </div>
            <button type="button" className="botao botao-secundario juntar-exercicio" onClick={juntarEx} hidden={!exs.some((x) => x.caminho.length > 0)}>
              + Outro exercício
            </button>
                        <div className="com-treinador" hidden={(rapido || t.estado === 'planeado') && !t.treinador}>
            <button type="button" aria-pressed={temTreinador} className={`chip ${temTreinador ? 'ativo' : ''}`}
              onClick={() => setComTreinador(!temTreinador)}>Seminário / com treinador</button>
            {temTreinador && (
              <>
                <input list="lista-treinadores" value={t.treinador ?? ''} onChange={(e) => mudar('treinador', e.target.value)} placeholder="Com quem?" aria-label="Nome do treinador" autoFocus={comTreinador === true} />
                <datalist id="lista-treinadores">{treinadores.map((n) => <option key={n} value={n} />)}</datalist>
                {t.estado === 'realizado' && (
                  <div className="aula-campos">
                    <label>Duração da aula (min)
                      <input type="number" inputMode="numeric" min={1} max={1440} value={aula.min ?? ''} onChange={(e) => setAulaEscrita({ ...aulaEscrita, min: e.target.value ? Number(e.target.value) : null })} />
                    </label>
                    {/* Recolhido e sem mostrar o número: a Ana pode ter alguém ao lado (29/12) */}
                    <details className="mais-notas">
                      <summary>Valor da aula{aula.valor == null ? '' : aula.lembrado ? ' · igual à última' : ' ✓'}</summary>
                      <label>Euros (€)
                        <input type="number" inputMode="decimal" min={0} max={99999} step={0.01} value={aula.valor ?? ''} onChange={(e) => setAulaEscrita({ ...aulaEscrita, valor: e.target.value === '' ? null : Number(e.target.value) })} />
                      </label>
                      {caes.length > 1 && <p className="detalhe">Um só valor, mesmo com {caes.length === 2 ? 'os dois cães' : 'vários cães'}.</p>}
                    </details>
                  </div>
                )}
              </>
            )}
            </div>
            {comGrids && gridIds.length > 0 && grids && !exs.some((x) => x.aberto && x.caminho[x.caminho.length - 1] === compGrids?.id) && (
              <div className="grids-escolhidos">
                {gridIds.map((gid) => grids.find((g) => g.id === gid)).filter((g) => g !== undefined).map((g) => (
                  <details key={g.id}>
                    <summary>Ver esquema · {nomeCurtoGrid(g)}</summary>
                    <FichaGrid e={g} cat={catCao} />
                  </details>
                ))}
              </div>
            )}
          </fieldset>
        </section>}

        {t.categoria === 'treino' && t.estado === 'realizado' && (
          <details className="cartao formulario fotos-opcional" open={Boolean(t.duracao_min || t.exercicios_realizados || t.correu_bem || t.correu_menos_bem || t.dificuldades || t.observacoes)}>
            <summary>Mais notas (opcional)</summary>
            {/* Com treinador pergunta-se a duração da aula, em cima; a de cada cão só aparece se já estava apontada */}
            {(!temTreinador || guardado?.duracao_min) && (
              <label>{temTreinador ? `Duração com ${cao?.nome ?? 'este cão'} (minutos)` : 'Duração (minutos)'}
                <input type="number" inputMode="numeric" min={1} max={600} value={t.duracao_min ?? ''} onChange={(e) => mudar('duracao_min', e.target.value ? Number(e.target.value) : null)} />
              </label>
            )}
            <label>O que correu bem
              <textarea rows={2} value={t.correu_bem ?? ''} onChange={(e) => mudar('correu_bem', e.target.value)} />
            </label>
            <label>O que correu menos bem
              <textarea rows={2} value={t.correu_menos_bem ?? ''} onChange={(e) => mudar('correu_menos_bem', e.target.value)} />
            </label>
            <label>Dificuldades
              <textarea rows={2} value={t.dificuldades ?? ''} onChange={(e) => mudar('dificuldades', e.target.value)} />
            </label>
            <label>Observações
              <textarea rows={2} value={t.observacoes ?? ''} onChange={(e) => mudar('observacoes', e.target.value)} />
            </label>
            {t.exercicios_realizados && (
              <label>Exercícios realizados (nota antiga)
                <textarea rows={2} value={t.exercicios_realizados ?? ''} onChange={(e) => mudar('exercicios_realizados', e.target.value)} />
              </label>
            )}
          </details>
        )}

        {t.categoria === 'treino' && t.estado === 'realizado' && temTreinador && (
          <section className="cartao formulario foco-treinador">
            <h2>📝 O que preciso de treinar mais?</h2>
            <p className="detalhe">Do treino{t.treinador?.trim() ? ` com ${t.treinador.trim()}` : ''}. Aparece nas sugestões do Agility durante {DIAS_FOCO_TREINADOR} dias, como depois de uma prova.</p>
            <div className="chips">
              {gruposAgility(competencias).map((x) => (
                <button key={x.grupo.id} type="button" aria-pressed={focoIds.includes(x.grupo.id)} className={`chip chip-grande ${focoIds.includes(x.grupo.id) ? 'ativo' : ''}`}
                  onClick={() => setFocoIds(focoIds.includes(x.grupo.id) ? focoIds.filter((i) => i !== x.grupo.id) : [...focoIds, x.grupo.id])}>{x.grupo.nome}</button>
              ))}
            </div>
            <input value={focoNota} onChange={(e) => setFocoNota(e.target.value)} placeholder="Ou escreva (opcional): ex. saídas da passarela para a esquerda" aria-label="O que treinar mais (texto)" />
          </section>
        )}

        {t.categoria !== 'descanso' && t.estado === 'cancelado' && (
          <section className="cartao formulario">
            <EscolherMotivo pergunta="Porque foi cancelado?" valor={t.motivo_tipo} aoMudar={(m: MotivoTipo | null) => mudar('motivo_tipo', m)} texto={t.observacoes} aoMudarTexto={(x) => mudar('observacoes', x)} />
          </section>
        )}

        {t.categoria === 'treino' && t.estado !== 'cancelado' && <details className="cartao formulario fotos-opcional" open={fotos.length + fotosNovas.length > 0}>
          <summary>📷 Fotografia</summary>
          <div className="galeria">
            {fotos.map((a) => <Miniatura key={a.id} caminho={a.caminho} aoRemover={() => { setAnexos(anexos.filter((x) => x.id !== a.id)); setRemovidos([...removidos, a]) }} />)}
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
          <p className="detalhe">As fotografias ficam guardadas quando carregar em Guardar.</p>
        </details>}

        <Erro mensagem={erro} />
        <div className="acoes barra-acoes">
          <button className="botao botao-agility" disabled={aGuardar || Boolean(aConfirmar && !outros)}>{aGuardar ? 'A guardar…' : 'Guardar'}</button>
          {/* Igual no Agility, Fitness e Grids (pedido da Ana, 17/12): um plano de hoje regista-se com um toque */}
          {t.id && t.estado === 'planeado' && t.data <= hoje && t.categoria !== 'descanso' && (
            <button type="button" className="botao botao-secundario" onClick={() => mudar('estado', 'realizado')}>✓ Já fiz este treino</button>
          )}
        </div>
        {/* Só o Guardar fica preso em baixo; o resto fica no fim da página (18/12). "Foi cancelado" substitui o antigo "Estado" */}
        <div className="acoes acoes-fim">
          {t.categoria !== 'descanso' && !(vemPlanear && t.estado === 'planeado') && (t.estado === 'cancelado'
            ? <button type="button" className="botao botao-secundario" onClick={() => mudar('estado', estadoAntes ?? (t.data > hoje || vemPlanear ? 'planeado' : 'realizado'))}>{t.data > hoje || estadoAntes === 'planeado' ? 'Afinal vai haver treino' : 'Afinal houve treino'}</button>
            : <button type="button" className="botao botao-secundario" onClick={() => { setEstadoAntes(t.estado); mudar('estado', 'cancelado') }}>{t.estado === 'planeado' ? 'Não vai haver treino' : 'Não houve treino (cancelado)'}</button>)}
          {t.id && <button type="button" className="botao botao-perigo" onClick={apagarTreino}>Apagar</button>}
        </div>
      </form>
      {dobro && caes && <JaPlaneado cor="agility" caes={caes} iguais={dobro.iguais} dia={t.data} aoFechar={() => setDobro(null)}
        aoFicarUm={() => guardar(dobro.resposta, dobro.iguais)} aoGuardarDois={() => guardar(dobro.resposta, {})} />}
      {perderExercicios && (
        <Perguntar titulo={`Passar este treino a ${t.categoria}?`} texto="Os exercícios e as estrelas que lá estão apagam-se." aoFechar={() => setPerderExercicios(false)}>
          <button type="button" className="botao botao-agility confirmar-grande" onClick={() => { setPerderExercicios(false); mudar('categoria', 'treino') }}>Não, deixar o treino</button>
          <button type="button" className="botao botao-secundario confirmar-grande" onClick={confirmarEGuardar}>Sim, apagar</button>
        </Perguntar>
      )}
      {semExercicios && <SemExercicios cor="agility" aoEscolher={() => setSemExercicios(false)} aoGuardar={confirmarEGuardar} />}
      {perguntar && caesDoRegisto && <ConfirmarCaes caes={caesDoRegisto} aoResponder={(r) => guardar(r)} aoFechar={() => setPerguntar(false)} />}
    </div>
  )
}
