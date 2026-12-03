export type Cao = {
  id: string
  dono: string
  nome: string
  foto_caminho: string | null
  raca: string | null
  data_nascimento: string | null
  grau_competicao: string | null
  cor_calendario: string
  notas: string | null
  ativo: boolean
  criado_em: string
}

export type Competencia = {
  id: string
  nome: string
  ordem: number
  ativa: boolean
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
