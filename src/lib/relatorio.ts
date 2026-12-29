// Relatório em PDF (Perfil › Exportar para PDF).
// Este ficheiro só é carregado quando a Ana carrega em "Criar PDF" (o jsPDF é grande).
import { jsPDF } from 'jspdf'
import { autoTable } from 'jspdf-autotable'
import { supabase } from './supabase'
import { SELECAO_TREINO, nomeCurto, pontas } from './dados'
import { SELECAO_FITNESS, limparTitulo, nomeExercicioCurto } from './fitness'
import { formatarData, hojeISO } from './datas'
import { resumoDescanso, type DiaEsforco } from './descanso'
import { textoMotivo } from './motivos'
import { contarPontos } from './pontos'
import type { Regras } from './regras'
import { TIPOS_SAUDE, type RegistoSaude } from './saude'
import { tituloTreinoGrid, type TreinoGrid } from './gridsTreinos'
import type { ExercicioGrid } from './grids'
import { NOMES_CATEGORIA, nomeEstadoCompeticao, type Cao, type Competencia, type Competicao, type Manga, type SessaoFitness, type Treino } from './tipos'
import { SELECAO_COMPETICAO, contarMotivos, contarProvas, nomeManga, textoManga, tituloProva } from '../componentes/Competicoes'

import { juntarAulas, lerAulas, lerAulasAntigas, textoEmFalta, textoEuros, textoHoras, textoTotal, totaisPorTreinador, type Aula } from './aulas'
import { SECCOES, type Seccao } from './relatorioSeccoes'

export type Periodo = { nome: string; inicio: string; fim: string }

/** Tudo o que o PDF precisa (já filtrado pelo cão e pelo período). */
export type DadosRelatorio = {
  caes: Cao[]
  periodo: Periodo
  seccoes: Seccao[]
  hoje: string
  competencias: Competencia[]
  regras: Regras
  treinos: Treino[]
  grids: TreinoGrid[]
  exercGrids: Pick<ExercicioGrid, 'id' | 'nome'>[]
  sessoes: SessaoFitness[]
  provas: Competicao[]
  saude: RegistoSaude[]
  /** Aulas com treinador: de todos os cães (o valor é um só pela aula). */
  aulas: Aula[]
  /** Dias de esforço de sempre (para contar o descanso como na Evolução). */
  esforco: DiaEsforco[]
  primeiro: Record<string, string | undefined>
}

/** Vai buscar os dados ao Supabase. */
export async function carregarDados(caes: Cao[], periodo: Periodo, seccoes: Seccao[], competencias: Competencia[], regras: Regras): Promise<DadosRelatorio> {
  const hoje = hojeISO()
  const ids = caes.map((c) => c.id)
  const ate = periodo.fim < hoje ? periodo.fim : hoje
  const erro = (r: { error: unknown }) => { if (r.error) throw r.error }
  const [t, g, s, p, sa, eg, au] = await Promise.all([
    supabase.from('treinos_agility').select(SELECAO_TREINO).in('cao_id', ids).lte('data', ate).order('data').limit(5000),
    supabase.from('treinos_grids').select('*').in('cao_id', ids).lte('data', ate).order('data').limit(5000),
    supabase.from('sessoes_fitness').select(SELECAO_FITNESS).in('cao_id', ids).lte('data', ate).order('data').limit(5000),
    supabase.from('competicoes').select(SELECAO_COMPETICAO).in('cao_id', ids).lte('data', ate).order('data').limit(3000),
    seccoes.includes('saude') ? supabase.from('saude_registos').select('*').in('cao_id', ids).order('data') : Promise.resolve({ data: [], error: null }),
    supabase.from('grids_exercicios').select('id, nome'),
    seccoes.includes('aulas') ? Promise.all([lerAulas(), lerAulasAntigas()]).then((l) => l.flat()) : Promise.resolve([]),
  ])
  ;[t, g, s, p, sa].forEach(erro)
  const treinos = (t.data as Treino[]) ?? []
  const grids = (g.data as TreinoGrid[]) ?? []
  const sessoes = (s.data as SessaoFitness[]) ?? []
  const provas = (p.data as Competicao[]) ?? []
  const esforco: DiaEsforco[] = [
    ...treinos.filter((x) => x.estado === 'realizado' && x.categoria === 'treino'),
    ...provas.filter((x) => x.estado === 'inscrita' || x.estado === 'realizada'),
  ].map((x) => ({ cao_id: x.cao_id, data: x.data }))
  const primeiro: Record<string, string | undefined> = {}
  for (const c of caes) primeiro[c.id] = [...treinos, ...sessoes, ...grids].filter((x) => x.cao_id === c.id).map((x) => x.data).sort()[0]
  const no = <T extends { data: string }>(l: T[]) => l.filter((x) => x.data >= periodo.inicio && x.data <= periodo.fim)
  return {
    caes, periodo, seccoes, hoje, competencias, regras, esforco, primeiro,
    treinos: no(treinos).filter((x) => x.estado !== 'planeado'),
    grids: no(grids).filter((x) => x.estado !== 'planeado'),
    sessoes: no(sessoes).filter((x) => x.estado !== 'planeado'),
    provas: no(provas).filter((x) => x.estado === 'realizada' || x.estado === 'cancelada' || x.estado === 'nao_foi'),
    saude: no(((sa.data as RegistoSaude[]) ?? []).filter((r) => !r.planeado)),
    aulas: juntarAulas(no(au)).reverse(),
    exercGrids: (eg.data as { id: string; nome: string }[]) ?? [],
  }
}

// ---------------------------------------------------------------- desenho do PDF

const COR = {
  evolucao: '#3730a3', agility: '#0f766e', grids: '#7c3aed', fitness: '#db2777', provas: '#a16207', saude: '#dc2626',
  texto: '#0f172a', suave: '#64748b', linha: '#e5e7eb', fundo: '#f8fafc',
}
const COR_SECCAO: Record<Seccao, string> = { resumo: COR.evolucao, agility: COR.agility, grids: COR.grids, fitness: COR.fitness, provas: COR.provas, aulas: COR.agility, saude: COR.saude }

/** As letras do PDF (Helvetica) não têm emojis nem estrelas: tira-os e troca alguns símbolos. */
export function limpo(v: unknown): string {
  return String(v ?? '')
    .replace(/[★⭐]/g, '*').replace(/✓|✔/g, 'v').replace(/[✗✕]/g, 'x').replace(/→/g, '->')
    .replace(/[^\n\u0020-\u007E\u00A0-\u00FF\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026\u203A\u20AC]/g, '')
    .replace(/ {2,}/g, ' ').trim()
}
const virgula = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',')
const pl = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`
const estrelas = (n: number | null | undefined) => (n ? `${n}/5` : '')
const nomesCaes = (caes: Cao[]) => (caes.length === 2 ? `${caes[0].nome} e ${caes[1].nome}` : caes.map((c) => c.nome).join(', '))

/** Cria o PDF e devolve-o (o ecrã trata de o descarregar). */
export function desenharPDF(d: DadosRelatorio): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const L = doc.internal.pageSize.getWidth()
  const M = 14
  const nomeCao = (id: string) => d.caes.find((c) => c.id === id)?.nome ?? ''
  const corCao = (id: string) => d.caes.find((c) => c.id === id)?.cor_calendario ?? COR.texto
  const variosCaes = d.caes.length > 1

  // ---- capa (topo da primeira página)
  doc.setFillColor(COR.evolucao)
  doc.rect(0, 0, L, 42, 'F')
  doc.setFillColor(COR.agility)
  doc.rect(0, 42, L, 2.2, 'F')
  doc.setTextColor('#ffffff')
  doc.setFont('helvetica', 'bold'); doc.setFontSize(10)
  doc.text("Z'S PERFORMANCE · AGILITY, FITNESS & EVOLUTION", M, 13)
  doc.setFontSize(22)
  doc.text(limpo(`Relatório de ${nomesCaes(d.caes)}`), M, 25)
  doc.setFont('helvetica', 'normal'); doc.setFontSize(11)
  doc.text(limpo(`${d.periodo.nome} · de ${formatarData(d.periodo.inicio)} a ${formatarData(d.periodo.fim)}`), M, 33)
  doc.setFontSize(9)
  doc.text(`Criado a ${formatarData(d.hoje)}`, L - M, 13, { align: 'right' })
  let y = 54

  const titulo = (s: Seccao, nome: string, sub?: string) => {
    if (y > 255) { doc.addPage(); y = 18 }
    doc.setFillColor(COR_SECCAO[s])
    doc.roundedRect(M, y - 5, 3, 7, 1, 1, 'F')
    doc.setTextColor(COR_SECCAO[s]); doc.setFont('helvetica', 'bold'); doc.setFontSize(15)
    doc.text(limpo(nome), M + 6, y)
    if (sub) { doc.setTextColor(COR.suave); doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.text(limpo(sub), L - M, y, { align: 'right' }) }
    y += 5
  }
  const subtitulo = (texto: string, cor = COR.texto) => {
    if (y > 268) { doc.addPage(); y = 18 }
    doc.setTextColor(cor); doc.setFont('helvetica', 'bold'); doc.setFontSize(11)
    doc.text(limpo(texto), M, y + 2)
    y += 5
  }
  const paragrafo = (texto: string) => {
    doc.setTextColor(COR.suave); doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5)
    const linhas = doc.splitTextToSize(limpo(texto), L - 2 * M)
    if (y + linhas.length * 4.5 > 282) { doc.addPage(); y = 18 }
    doc.text(linhas, M, y + 2)
    y += linhas.length * 4.5 + 2
  }
  const vazio = (texto: string) => { paragrafo(texto); y += 4 }
  const tabela = (s: Seccao, cabecalho: string[], linhas: unknown[][], opcoes: { larguras?: Record<number, number>; corCaoCol?: number; idsCao?: string[] } = {}) => {
    autoTable(doc, {
      startY: y + 1,
      head: [cabecalho.map(limpo)],
      body: linhas.map((l) => l.map(limpo)),
      margin: { left: M, right: M, top: 16, bottom: 16 },
      theme: 'striped',
      styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 1.8, textColor: COR.texto, lineColor: COR.linha, valign: 'top', overflow: 'linebreak' },
      headStyles: { fillColor: COR_SECCAO[s], textColor: '#ffffff', fontStyle: 'bold' },
      alternateRowStyles: { fillColor: COR.fundo },
      columnStyles: Object.fromEntries(Object.entries(opcoes.larguras ?? {}).map(([k, w]) => [k, { cellWidth: w }])),
      didParseCell: (h) => {
        if (h.section === 'body' && opcoes.corCaoCol === h.column.index && opcoes.idsCao) {
          h.cell.styles.textColor = corCao(opcoes.idsCao[h.row.index]); h.cell.styles.fontStyle = 'bold'
        }
      },
    })
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9
  }

  for (const s of SECCOES.filter((x) => d.seccoes.includes(x.id))) {
    if (s.id === 'resumo') desenharResumo()
    if (s.id === 'agility') {
      const l = d.treinos
      titulo('agility', s.nome, pl(l.filter((t) => t.estado === 'realizado' && t.categoria === 'treino').length, 'treino', 'treinos'))
      if (!l.length) vazio('Sem treinos registados neste período.')
      else {
        const linhas = l.map((t) => {
          const cat = t.categoria ?? 'treino'
          const escolhas = pontas(d.competencias, (t.treino_competencias ?? []).map((c) => c.competencia_id))
          const comEstrelas = new Map((t.treino_competencias ?? []).map((c) => [c.competencia_id, c]))
          const oQue = t.estado === 'cancelado' ? `${NOMES_CATEGORIA[cat]} cancelado`
            : cat === 'trilho' ? `Trilho${t.km ? ` · ${virgula(Number(t.km))} km` : ''}${t.nadou ? ' · nadou' : ''}`
            : cat === 'descanso' ? 'Descanso'
            : [escolhas.map((id) => { const c = comEstrelas.get(id); return `${nomeCurto(d.competencias, id)}${c?.estrelas ? ` (${c.estrelas}/5)` : ''}${c?.nota ? `: ${c.nota}` : ''}` }).join('\n') || 'Treino', t.treinador ? `Com ${t.treinador}` : ''].filter(Boolean).join('\n')
          const notas = t.estado === 'cancelado' || (cat === 'descanso' && t.motivo_tipo) ? textoMotivo(t.motivo_tipo, t.observacoes) ?? ''
            : [t.correu_bem && `Bem: ${t.correu_bem}`, t.correu_menos_bem && `Menos bem: ${t.correu_menos_bem}`, t.dificuldades && `Dificuldades: ${t.dificuldades}`, t.observacoes].filter(Boolean).join('\n')
          return variosCaes ? [formatarData(t.data), nomeCao(t.cao_id), oQue, estrelas(t.estrelas), notas] : [formatarData(t.data), oQue, estrelas(t.estrelas), notas]
        })
        tabela('agility', variosCaes ? ['Data', 'Cão', 'O que se treinou', 'Estrelas', 'Notas'] : ['Data', 'O que se treinou', 'Estrelas', 'Notas'], linhas,
          variosCaes ? { larguras: { 0: 20, 1: 16, 3: 15 }, corCaoCol: 1, idsCao: l.map((t) => t.cao_id) } : { larguras: { 0: 20, 2: 15 } })
      }
    }
    if (s.id === 'grids') {
      const l = d.grids
      titulo('grids', s.nome, pl(l.filter((t) => t.estado === 'realizado').length, 'treino', 'treinos'))
      if (!l.length) vazio('Sem treinos de Grids neste período.')
      else {
        const linhas = l.map((t) => {
          const nome = tituloTreinoGrid(t, d.exercGrids as ExercicioGrid[]) + (t.estado === 'cancelado' ? ' (cancelado)' : '')
          const nota = t.estado === 'cancelado' ? textoMotivo(t.motivo_tipo, t.nota) ?? '' : t.nota ?? ''
          return variosCaes ? [formatarData(t.data), nomeCao(t.cao_id), nome, estrelas(t.estrelas), nota] : [formatarData(t.data), nome, estrelas(t.estrelas), nota]
        })
        tabela('grids', variosCaes ? ['Data', 'Cão', 'Exercício', 'Estrelas', 'Nota'] : ['Data', 'Exercício', 'Estrelas', 'Nota'], linhas,
          variosCaes ? { larguras: { 0: 20, 1: 16, 3: 15 }, corCaoCol: 1, idsCao: l.map((t) => t.cao_id) } : { larguras: { 0: 20, 2: 15 } })
      }
    }
    if (s.id === 'fitness') {
      const l = d.sessoes.filter((x) => x.categoria !== 'descanso')
      titulo('fitness', s.nome, pl(l.filter((x) => x.estado === 'realizado').length, 'treino', 'treinos'))
      if (!l.length) vazio('Sem treinos de Fitness neste período.')
      else {
        const linhas = l.map((x) => {
          const ex = [...(x.sessao_fitness_linhas ?? [])].sort((a, b) => a.ordem - b.ordem).filter((e) => !e.aquecimento)
            .map((e) => `${nomeExercicioCurto(e)}${e.repeticoes ? ` x${e.repeticoes}` : ''}`).join(', ')
          const nome = (limparTitulo(x.titulo) ?? 'Treino livre') + (x.estado === 'cancelado' ? ' (cancelado)' : '')
          const nota = x.estado === 'cancelado' ? textoMotivo(x.motivo_tipo, x.motivo) ?? '' : [x.como_correu, x.nota].filter(Boolean).join('\n')
          return variosCaes ? [formatarData(x.data), nomeCao(x.cao_id), nome, ex, estrelas(x.estrelas), nota] : [formatarData(x.data), nome, ex, estrelas(x.estrelas), nota]
        })
        tabela('fitness', variosCaes ? ['Data', 'Cão', 'Treino', 'Exercícios', 'Estrelas', 'Notas'] : ['Data', 'Treino', 'Exercícios', 'Estrelas', 'Notas'], linhas,
          variosCaes ? { larguras: { 0: 20, 1: 16, 2: 30, 4: 15 }, corCaoCol: 1, idsCao: l.map((t) => t.cao_id) } : { larguras: { 0: 20, 1: 32, 3: 15 } })
      }
    }
    if (s.id === 'provas') {
      const l = d.provas
      titulo('provas', s.nome, pl(l.filter((p) => p.estado === 'realizada').length, 'prova', 'provas'))
      if (!l.length) vazio('Sem provas neste período.')
      else {
        const linhas = l.map((p) => {
          const nome = [tituloProva(p), [p.tipo_prova, p.grau ? `Grau ${p.grau}` : null, p.categoria].filter(Boolean).join(' · ')].filter(Boolean).join('\n')
          const mangas = p.estado !== 'realizada' ? `${nomeEstadoCompeticao(p.estado, p.data)}${p.notas ? `: ${p.notas}` : ''}`
            : [...(p.competicao_mangas ?? [])].sort((a, b) => a.ordem - b.ordem).map((m) => {
              const faltas = m.faltas_obstaculos?.length ? ` (faltas: ${m.faltas_obstaculos.join(', ')})` : ''
              return `${nomeManga(m)}: ${textoManga(m) || '-'}${porqueEliminado(m)}${faltas}${m.juiz ? ` · juiz ${m.juiz}` : ''}`
            }).join('\n') || 'Sem mangas registadas'
          return variosCaes ? [formatarData(p.data), nomeCao(p.cao_id), nome, mangas, estrelas(p.estrelas)] : [formatarData(p.data), nome, mangas, estrelas(p.estrelas)]
        })
        tabela('provas', variosCaes ? ['Data', 'Cão', 'Prova', 'Mangas', 'Estrelas'] : ['Data', 'Prova', 'Mangas', 'Estrelas'], linhas,
          variosCaes ? { larguras: { 0: 20, 1: 16, 2: 42, 4: 15 }, corCaoCol: 1, idsCao: l.map((t) => t.cao_id) } : { larguras: { 0: 20, 1: 48, 3: 15 } })
      }
    }
    if (s.id === 'aulas') {
      const l = d.aulas
      titulo('aulas', s.nome, pl(l.length, 'aula', 'aulas'))
      if (!l.length) vazio('Sem aulas com treinador neste período.')
      else {
        for (const x of totaisPorTreinador(l)) paragrafo(`${x.nome}: ${textoTotal(x, true)}${textoEmFalta(x, true) ? ` (${textoEmFalta(x, true).toLowerCase()})` : ''}`)
        tabela('aulas', ['Data', 'Treinador', 'Duração', 'Valor'], l.map((a) => [formatarData(a.data), a.treinador, a.min != null ? textoHoras(a.min) : '', a.valor === 0 ? 'Oferta' : a.valor != null ? textoEuros(a.valor) : '']),
          { larguras: { 0: 24, 2: 28, 3: 28 } })
      }
    }
    if (s.id === 'saude') {
      const l = d.saude
      titulo('saude', s.nome, pl(l.length, 'registo', 'registos'))
      if (!l.length) vazio('Sem registos de saúde neste período.')
      else {
        const tipo = (t: string) => TIPOS_SAUDE.find((x) => x.id === t)?.nome ?? t
        // Seguro: quantas despesas foram enviadas, por cão (fisio e veterinário à parte)
        const enviados = l.filter((r) => r.seguro)
        if (enviados.length) {
          const conta = d.caes.map((c) => {
            const m = enviados.filter((r) => r.cao_id === c.id)
            const fisio = m.filter((r) => r.tipo === 'fisioterapia').length
            const partes = [fisio ? `${fisio} fisio` : '', m.length - fisio ? `${m.length - fisio} veterinário` : ''].filter(Boolean).join(', ')
            return m.length ? `${c.nome} ${m.length} (${partes})` : ''
          }).filter(Boolean).join(' · ')
          paragrafo(`Enviados para o seguro: ${conta}`)
        }
        const linhas = l.map((r) => [formatarData(r.data), ...(variosCaes ? [nomeCao(r.cao_id)] : []), tipo(r.tipo), r.nome, r.nota ?? '', ...(enviados.length ? [r.seguro ? 'Sim' : ''] : [])])
        const cabecalho = ['Data', ...(variosCaes ? ['Cão'] : []), 'Tipo', 'Qual', 'Nota', ...(enviados.length ? ['Seguro'] : [])]
        const colSeguro: Record<number, number> = enviados.length ? { [cabecalho.length - 1]: 16 } : {}
        tabela('saude', cabecalho, linhas,
          variosCaes ? { larguras: { 0: 20, 1: 16, ...colSeguro }, corCaoCol: 1, idsCao: l.map((t) => t.cao_id) } : { larguras: { 0: 20, ...colSeguro } })
      }
    }
  }

  // ---- rodapé em todas as páginas
  const n = doc.getNumberOfPages()
  for (let i = 1; i <= n; i++) {
    doc.setPage(i)
    const A = doc.internal.pageSize.getHeight()
    doc.setDrawColor(COR.linha); doc.line(M, A - 11, L - M, A - 11)
    doc.setTextColor(COR.suave); doc.setFont('helvetica', 'normal'); doc.setFontSize(8)
    doc.text(limpo(`Z's Performance · ${nomesCaes(d.caes)} · ${d.periodo.nome}`), M, A - 6.5)
    doc.text(`Página ${i} de ${n}`, L - M, A - 6.5, { align: 'right' })
  }
  return doc

  // ---- Evolução: números de cada cão lado a lado
  function desenharResumo() {
    titulo('resumo', 'Evolução')
    const preparacao = [...d.sessoes.filter((x) => x.categoria !== 'descanso'), ...d.grids].filter((x) => x.estado === 'realizado')
    const col = d.caes.map((c) => {
      const t = d.treinos.filter((x) => x.cao_id === c.id && x.estado === 'realizado')
      const feitos = t.filter((x) => x.categoria === 'treino')
      const trilhos = t.filter((x) => x.categoria === 'trilho')
      const km = trilhos.reduce((s, x) => s + Number(x.km ?? 0), 0)
      const comE = feitos.filter((x) => x.estrelas)
      const desc = resumoDescanso(d.esforco, preparacao, c.id, d.periodo.inicio, d.periodo.fim, d.hoje, d.primeiro[c.id])
      const ps = d.provas.filter((p) => p.cao_id === c.id && p.estado === 'realizada')
      const contas = contarProvas(ps)
      const pts = contarPontos(ps, d.regras)
      const pontosTxt = (['PA', 'PE', 'PV'] as const).filter((k) => pts[k].total).map((k) => `${pts[k].total} ${k}`).join(' · ') || '0'
      return {
        c, ps, contas,
        valores: [
          feitos.length, d.grids.filter((x) => x.cao_id === c.id && x.estado === 'realizado').length,
          d.sessoes.filter((x) => x.cao_id === c.id && x.estado === 'realizado' && x.categoria !== 'descanso').length,
          desc ? `${desc.descanso} de ${desc.total}` : '-',
          desc ? `${desc.semAgility} de ${desc.total} (rec. ${desc.recomendado})` : '-',
          `${trilhos.length}${km ? ` · ${virgula(km)} km` : ''}`,
          comE.length ? virgula(comE.reduce((s, x) => s + (x.estrelas ?? 0), 0) / comE.length) : '-',
          ps.length, contas.mangas, contas.zerados, contas.excelentes, contas.eliminados, pontosTxt,
        ],
      }
    })
    const nomes = ['Treinos de Agility', 'Treinos de Grids', 'Treinos de Fitness', 'Dias de descanso', 'Dias sem Agility', 'Trilhos', 'Estrelas em média (Agility)', 'Provas', 'Mangas', 'Excelentes Zerados', 'Excelentes', 'Eliminados', 'Pontos (PA / PE / PV)']
    autoTable(doc, {
      startY: y + 1,
      head: [['', ...col.map((x) => limpo(x.c.nome))]],
      body: nomes.map((n, i) => [n, ...col.map((x) => limpo(x.valores[i]))]),
      margin: { left: M, right: M, top: 16, bottom: 16 },
      theme: 'plain',
      styles: { font: 'helvetica', fontSize: 9.5, cellPadding: { top: 1.8, bottom: 1.8, left: 2.5, right: 2.5 }, textColor: COR.texto, lineColor: COR.linha, lineWidth: { bottom: 0.2 } },
      headStyles: { fontStyle: 'bold', fontSize: 11, lineWidth: { bottom: 0.6 }, lineColor: COR.evolucao },
      columnStyles: { 0: { textColor: COR.suave, cellWidth: 62 } },
      didParseCell: (h) => {
        if (h.column.index > 0) { h.cell.styles.fontStyle = 'bold'; if (h.section === 'head') h.cell.styles.textColor = col[h.column.index - 1].c.cor_calendario }
        if (h.section === 'body' && h.row.index === 6) h.cell.styles.lineWidth = { top: 0.6, bottom: 0.2 }
      },
    })
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8

    for (const { c, ps } of col) {
      // Faltas por obstáculo
      const faltas = new Map<string, number>()
      for (const m of ps.flatMap((p) => p.competicao_mangas ?? [])) for (const o of m.faltas_obstaculos ?? []) faltas.set(o, (faltas.get(o) ?? 0) + 1)
      // Melhor e pior (média de estrelas por técnica no período)
      const somas = new Map<string, { soma: number; n: number }>()
      for (const t of d.treinos) {
        if (t.cao_id !== c.id || t.estado !== 'realizado') continue
        for (const tc of t.treino_competencias ?? []) {
          if (!tc.estrelas) continue
          const x = somas.get(tc.competencia_id) ?? { soma: 0, n: 0 }
          somas.set(tc.competencia_id, { soma: x.soma + tc.estrelas, n: x.n + 1 })
        }
      }
      const medias = [...somas.entries()].map(([id, x]) => ({ id, media: x.soma / x.n, n: x.n })).sort((a, b) => b.media - a.media || b.n - a.n)
      const melhores = medias.slice(0, 3)
      const piores = medias.length > 3 ? medias.slice(-3).reverse().filter((x) => !melhores.includes(x)) : []
      const fmt = (x: { id: string; media: number; n: number }) => `${nomeCurto(d.competencias, x.id)} (${virgula(x.media)}/5 em ${pl(x.n, 'treino', 'treinos')})`
      if (!faltas.size && medias.length < 2 && !contarMotivos(ps).motivos.length && !contarMotivos(ps).corrigir) continue
      if (y > 250) { doc.addPage(); y = 18 }
      subtitulo(c.nome, c.cor_calendario)
      if (medias.length >= 2) paragrafo(`Corre melhor: ${melhores.map(fmt).join(' · ')}`)
      if (piores.length) paragrafo(`Precisa de mais trabalho: ${piores.map(fmt).join(' · ')}`)
      const elim = contarMotivos(ps)
      const elimTexto = [...elim.motivos.map(([mo, k]) => `${mo} ${k}`), ...(elim.corrigir ? [`De propósito, para corrigir ${elim.corrigir}`] : [])]
      if (elimTexto.length) paragrafo(`Porquê das eliminações: ${elimTexto.join(' · ')}`)
      if (faltas.size) paragrafo(`O que dá faltas em prova: ${[...faltas.entries()].sort((a, b) => b[1] - a[1]).map(([o, n]) => `${o} ${n}`).join(' · ')}`)
      y += 3
    }
    y += 3
  }
}

/** Nome do ficheiro: "zs-performance-zybu-epoca-2026-2027.pdf". */
export function nomeFicheiro(d: Pick<DadosRelatorio, 'caes' | 'periodo'>): string {
  const base = `zs-performance-${d.caes.length === 1 ? d.caes[0].nome : 'a-team'}-${d.periodo.nome}`
  return base.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.pdf'
}

/** Busca, desenha e descarrega. */
export async function exportarPDF(caes: Cao[], periodo: Periodo, seccoes: Seccao[], competencias: Competencia[], regras: Regras) {
  const d = await carregarDados(caes, periodo, seccoes, competencias, regras)
  const doc = desenharPDF(d)
  doc.save(nomeFicheiro(d))
}

/** " (porquê: Condução › Layering · Discriminação: túnel em vez da passarela)" numa manga eliminada, para o treinador. */
function porqueEliminado(m: Manga): string {
  if (!m.eliminado) return ''
  const onde = m.eliminacao_onde ?? []
  const outro = m.eliminacao_outro?.trim()
  const partes = (m.eliminacao_motivos ?? []).map((mo) => {
    const det = onde.filter((d) => d.startsWith(`${mo} › `)).map((d) => d.slice(mo.length + 3))
      .map((d) => (d === 'Outro' && outro && !m.eliminacao_motivos?.includes('Discriminação') ? outro : d))
    const nome = mo === 'Correção' ? 'Correção de propósito' : mo
    if (mo === 'Discriminação') return outro ? `${nome}: ${outro}` : nome
    return det.length ? `${nome} › ${det.join(', ')}` : nome
  })
  return partes.length ? ` (porquê: ${partes.join(' · ')})` : ''
}
