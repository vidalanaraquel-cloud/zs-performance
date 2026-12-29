import { hojeISO } from './datas'
export type Cao = {
  id: string
  dono: string
  nome: string
  foto_caminho: string | null
  raca: string | null
  data_nascimento: string | null
  grau_competicao: string | null
  categoria_competicao: string | null
  altura_cm: number | null
  cor_calendario: string
  notas: string | null
  ativo: boolean
  criado_em: string
  /** X no aviso "sem Fitness" da A Team: data do último Fitness (ou 'nunca') quando a Ana o fechou. */
  aviso_fitness_visto?: string | null
  /** "Não treinar" (indicação do veterinário): partes do corpo a evitar no Fitness, até esta data (inclusive). */
  restricao_zonas?: string[] | null
  restricao_ate?: string | null
  restricao_motivo?: string | null
}

export type Competencia = {
  id: string
  nome: string
  ordem: number
  ativa: boolean
  pai_id: string | null
  com_texto: boolean
}

export type Area = 'agility' | 'fitness' | 'global'
export type EstadoObjetivo = 'ativo' | 'concluido' | 'abandonado'

export type Objetivo = {
  id: string
  area: Area
  cao_id: string | null
  titulo: string
  descricao: string | null
  data_alvo: string | null
  estado: EstadoObjetivo
  criado_em: string
}

export const NOMES_AREA: Record<Area, string> = { agility: 'Agility', fitness: 'Fitness', global: 'Global' }
export const NOMES_ESTADO: Record<EstadoObjetivo, string> = { ativo: 'Ativo', concluido: 'Concluído', abandonado: 'Abandonado' }

export type EstadoTreino = 'planeado' | 'realizado' | 'cancelado'
export const NOMES_ESTADO_TREINO: Record<EstadoTreino, string> = { planeado: 'Planeado', realizado: 'Realizado', cancelado: 'Cancelado' }

export type TreinoCompetencia = {
  id?: string
  competencia_id: string
  estrelas: number | null
  nota: string | null
}

export type CategoriaSessao = 'treino' | 'descanso' | 'trilho'
export const NOMES_CATEGORIA: Record<CategoriaSessao, string> = { treino: 'Treino', descanso: 'Descanso', trilho: 'Trilho' }

export type Treino = {
  id: string
  cao_id: string
  data: string
  estado: EstadoTreino
  categoria: CategoriaSessao
  km: number | null
  treinador: string | null
  nadou: boolean | null
  tipo: string | null
  objetivo_sessao: string | null
  exercicios_planeados: string | null
  exercicios_realizados: string | null
  duracao_min: number | null
  /** Aula com treinador: minutos e euros da aula toda (iguais nos registos dos dois cães; contam uma vez). */
  aula_min: number | null
  aula_valor: number | null
  estrelas: number | null
  correu_bem: string | null
  correu_menos_bem: string | null
  dificuldades: string | null
  observacoes: string | null
  proxima_sessao: string | null
  /** Motivo de um toque: do cancelamento, ou (num descanso) descanso forçado. */
  motivo_tipo?: string | null
  criado_em: string
  treino_competencias?: TreinoCompetencia[]
}

export type Anexo = {
  id: string
  tipo: 'foto'
  caminho: string
  legenda: string | null
  treino_agility_id: string | null
  competicao_id?: string | null
}

export type SemanaAgility = {
  id: string
  cao_id: string
  semana_inicio: string
  objetivos: string | null
  notas: string | null
}


// ===================== COMPETIÇÕES (etapa 3) =====================
export type EstadoCompeticao = 'planeada' | 'inscrita' | 'realizada' | 'cancelada' | 'nao_foi'
export const NOMES_ESTADO_COMPETICAO: Record<EstadoCompeticao, string> = { planeada: 'Planeada', inscrita: 'Inscrita ✓', realizada: 'Realizada', cancelada: 'Cancelada', nao_foi: 'Não fui' }
/** Estados de uma prova que não aconteceu (pede só o motivo). */
/** Provas ainda por acontecer (planeada ou já inscrita). */
export const porAcontecer = (e: EstadoCompeticao) => e === 'planeada' || e === 'inscrita'
/** Nome do estado para mostrar: "Não fui" só depois do dia da prova; antes disso é "Não vou". */
export function nomeEstadoCompeticao(estado: EstadoCompeticao, data?: string | null): string {
  if (estado === 'nao_foi' && data && data > hojeISO()) return 'Não vou'
  return NOMES_ESTADO_COMPETICAO[estado]
}
export const naoAconteceu = (e: EstadoCompeticao) => e === 'cancelada' || e === 'nao_foi'

export const TIPOS_PROVA = ['Campeonato Nacional', 'Seletiva', 'Joker', 'Open', 'Espanha', 'Outra']
/**
 * CPC (aviso de dezembro de 2026): a partir da época 2027/28 deixa de haver provas Joker.
 * As Seletivas passam a contar para JAO, SAO, EO e AWC: 6 por ano, em 3 jornadas duplas
 * (2 provas no mesmo fim de semana) entre 1 de abril e 20 de maio, com pelo menos 2 semanas entre jornadas.
 */
export const FIM_JOKER = '2027-06-11'
export const SELETIVAS_PARA = 'JAO, SAO, EO e AWC'
/** Tipos de prova para escolher: sem Joker a partir da época 2027/28 (as Joker antigas ficam como estão). */
export function tiposProva(datas: (string | null | undefined)[], atual?: string | null): string[] {
  const semJoker = datas.some((d) => !!d && d >= FIM_JOKER)
  return TIPOS_PROVA.filter((t) => t !== 'Joker' || !semJoker || atual === 'Joker')
}
export const GRAUS = ['1', '2', '3']
/** Obstáculos onde pode haver falta (para a análise: o que dá faltas em prova). */
export const OBSTACULOS_FALTA = ['Vara', 'Muro', 'Comprimento', 'Pneu', 'Passarela', 'Balancé', 'Paliçada', 'Duplo']
export const CATEGORIAS = ['XS', 'S', 'M', 'I', 'L']
/** Porquê da eliminação (um toque, pode ser mais de um). "Correção" = eliminação de propósito para corrigir algo. */
export const MOTIVOS_ELIMINACAO = ['Discriminação', 'Condução', 'Correção']
/** O que houve dentro de cada motivo (guardado em eliminacao_onde como "Condução › Layering"). */
export const DETALHE_ELIMINACAO: Record<string, string[]> = {
  'Condução': ['Layering', 'Má opção de linha', 'Outro'],
  'Correção': ['Paliçada', 'Balancé', 'Passarela', 'Slalom', 'Varas', 'Outro'],
}

export type TipoManga = 'agility' | 'jumping' | 'outra'
export const NOMES_TIPO_MANGA: Record<TipoManga, string> = { agility: 'Agility', jumping: 'Jumping', outra: 'Outra' }

export type Qualificacao = 'excelente_zerado' | 'excelente' | 'muito_bom' | 'bom' | 'nao_classificado'
export const NOMES_QUALIFICACAO: Record<Qualificacao, string> = { excelente_zerado: 'Excelente Zerado', excelente: 'Excelente', muito_bom: 'Muito Bom', bom: 'Bom', nao_classificado: 'Não classificado' }

export type Manga = {
  id?: string
  ordem: number
  tipo: TipoManga
  nome: string | null
  outra_de: 'agility' | 'jumping' | null
  juiz: string | null
  faltas: number | null
  faltas_obstaculos: string[]
  recusas: number | null
  eliminado: boolean
  /** Porquê da eliminação (MOTIVOS_ELIMINACAO). */
  eliminacao_motivos?: string[]
  /** Detalhe de cada motivo: "Condução › Layering", "Correção › Balancé". */
  eliminacao_onde?: string[]
  /** "O que foi?" (Discriminação ou Outro). */
  eliminacao_outro?: string | null
  tempo: number | null
  tsp: number | null
  /** Velocidade a que o cão fez o percurso (m/s). */
  velocidade: number | null
  /** Penalização por excesso de tempo, escrita à mão (vazia se não houve). */
  penalizacao_tempo: number | null
  lugar: number | null
  participantes: number | null
  qualificacao: Qualificacao | null
  estrelas: number | null
  nota: string | null
}

export type Competicao = {
  id: string
  cao_id: string
  /** Junta os dias do mesmo fim de semana de provas (mesmo nome, organização e local). */
  evento_id: string | null
  data: string
  estado: EstadoCompeticao
  nome: string | null
  local: string | null
  organizador: string | null
  /** Estrela: prova que vai mesmo fazer ou muito importante */
  importante?: boolean
  tipo_prova: string | null
  juizes: string[] | null
  grau: string | null
  categoria: string | null
  estrelas: number | null
  correu_bem: string | null
  correu_menos_bem: string | null
  notas: string | null
  /** A Ana já respondeu ao aviso "descanso depois da prova". */
  descanso_decidido?: boolean
  criado_em: string
  competicao_mangas?: Manga[]
}

/** Uma época desportiva (ex.: "Época 2026/2027"): junta as provas e os treinos entre o início e o fim. */
export type Epoca = {
  id: string
  nome: string
  inicio: string
  fim: string
  criado_em: string
}

// ===================== FITNESS DOS CÃES (etapa 4) =====================
export type CategoriaFitness = 'treino' | 'tecnica' | 'descanso'
export const NOMES_CATEGORIA_FITNESS: Record<CategoriaFitness, string> = { treino: 'Treino', tecnica: 'Técnica (5 min)', descanso: 'Descanso' }
/** O que se pode escolher numa sessão nova (a Técnica saiu a pedido da Ana; as antigas continuam a abrir). */
export const CATEGORIAS_FITNESS: CategoriaFitness[] = ['treino']

/** Uma plataforma (ou outro material) que se escolhe em cada exercício. */
export type Plataforma = { id: string; nome: string; ordem: number; ativo: boolean }

/** Ficha de um exercício de fitness. */
export type ExercicioFitness = {
  id: string
  nome: string
  descricao: string | null
  equipamento: string | null
  duracao: string | null
  o_que_procurar: string | null
  o_que_trabalha: string | null
  ordem: number
  ativo: boolean
  /** O que se escolhe no treino (ex.: "Patas da frente em": Fixa / Cubo). */
  escolhas?: EscolhaFitness[] | null
  /** Código da ficha: grupo (F, T, P, M) + número, ex.: "F2". */
  codigo?: string | null
  /** Ficha que foi juntada a outra (já não aparece nas listas). */
  juntado_a?: string | null
}

/** Uma escolha de um exercício: chave "frente", "tras" ou "todas". */
export type EscolhaFitness = { chave: string; rotulo: string; opcoes: string[]; /** Pode escolher várias (guardadas como "A + B"). */ multipla?: boolean
  /** Opções que dependem de outra escolha, ex.: { "Subir 4 in": { chave: "prancha", so: ["Ponte"] } }. */
  condicoes?: Record<string, { chave: string; /** Só aparece com estes valores. */ so?: string[]; /** Não aparece com estes valores. */ exceto?: string[] }> }
/** O que foi escolhido em cada escolha: { frente: "Inclinada" }. */
export type Superficies = Record<string, string>

export type LinhaModelo = { id: string; exercicio_id: string | null; nome: string; aquecimento: boolean; ordem: number; superficies?: Superficies | null }

/** Um treino de um programa (ex.: Semana 2 · Treino 2.3 · Cardio). */
export type ModeloFitness = {
  id: string
  programa_id: string
  semana: number
  numero: number
  tipo: string | null
  fitness_modelo_linhas?: LinhaModelo[]
}

export type ProgramaFitness = { id: string; nome: string; ordem: number; ativo: boolean }

export type LinhaSessao = { id?: string; exercicio_id: string | null; nome: string; aquecimento: boolean; ordem: number; repeticoes: number | null; plataforma_ids: string[]; superficies?: Superficies | null }

export type SessaoFitness = {
  id: string
  cao_id: string
  data: string
  estado: EstadoTreino
  categoria: CategoriaFitness
  modelo_id: string | null
  titulo: string | null
  material: string | null
  series: number | null
  estrelas: number | null
  como_correu: string | null
  nota: string | null
  motivo: string | null
  motivo_tipo?: string | null
  criado_em: string
  sessao_fitness_linhas?: LinhaSessao[]
}
