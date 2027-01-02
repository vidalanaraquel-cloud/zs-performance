import { useState } from 'react'
import { textoMotivo } from '../lib/motivos'
import { Link } from 'react-router-dom'
import type { Cao, EscolhaFitness, ExercicioFitness, SessaoFitness, Superficies } from '../lib/tipos'
import { dataCurta } from '../lib/datas'
import { CartaoPlanoHoje, Estrelas, EtiquetaEstado } from './Treinos'
import type { MotivoTipo } from '../lib/motivos'
import { NomesCaes } from './Diario'
import { TreinoFitnessCurto } from './LinhasDiario'
import { grupoDe, jumpBoxNoTreino, limparTitulo, nomeExercicioCurto, partesNome, textoNiveis, textoSuperficies, useExercicios, useNiveisExercicios } from '../lib/fitness'

/** Linha resumida de uma sessão de fitness (semana do cão, Início, página Fitness). */
export function ResumoFitness({ s, cao, juntos, mostrarData = true, mostrarCao = false, mostrarTipo = true }: { s: SessaoFitness; cao?: Cao; /** Os cães, quando fizeram todos o mesmo treino: um só cartão */ juntos?: Cao[]; mostrarData?: boolean; mostrarCao?: boolean; mostrarTipo?: boolean }) {
  const varios = juntos && juntos.length > 1 ? juntos : null
  const borda = cao && !varios ? { borderLeftColor: cao.cor_calendario } : undefined
  const topo = (
    <>
      {mostrarData && <strong>{dataCurta(s.data)}</strong>}
      {mostrarCao && varios ? <NomesCaes ids={varios.map((c) => c.id)} caes={varios} /> : mostrarCao && cao && <strong style={{ color: cao.cor_calendario }}>{cao.nome}</strong>}
      {mostrarTipo && <span className="etiqueta etiqueta-fitness">Fitness</span>}
    </>
  )
  if (s.categoria === 'descanso') {
    return (
      <Link to={`/fitness/sessao/${s.id}`} className="resumo-treino fitness descanso" style={borda}>
        <div className="resumo-topo">{topo}<span className="etiqueta etiqueta-descanso">Descanso</span></div>
      </Link>
    )
  }
  if (s.estado === 'realizado' && s.categoria === 'treino') {
    return (
      <div className="resumo-treino fitness treinos-dia" style={borda}>
        <div className="resumo-topo">{topo}</div>
        <TreinoFitnessCurto s={s} />
      </div>
    )
  }
  const linhas = (s.sessao_fitness_linhas ?? []).filter((l) => !l.aquecimento).sort((a, b) => a.ordem - b.ordem)
  return (
    <Link to={`/fitness/sessao/${s.id}`} className={`resumo-treino fitness estado-${s.estado}`} style={borda}>
      <div className="resumo-topo">
        {topo}
        <EtiquetaEstado estado={s.estado} />
        {s.estado === 'realizado' && <Estrelas valor={s.estrelas} tamanho={15} />}
      </div>
      <div className="resumo-texto">
        <span>{s.categoria === 'tecnica' ? 'Técnica (5 min)' : limparTitulo(s.titulo) ?? 'Treino de fitness'}</span>
        {s.categoria === 'tecnica' && s.nota && <span className="detalhe">{s.nota}</span>}
        {s.estado === 'cancelado' && textoMotivo(s.motivo_tipo, s.motivo) && <span className="detalhe">{textoMotivo(s.motivo_tipo, s.motivo)}</span>}
      </div>
      {s.categoria === 'treino' && linhas.length > 0 && (
        <div className="resumo-rodape">
          {linhas.map((l, i) => <span key={l.id ?? i} className="chip-mini">{nomeExercicioCurto(l)}{s.estado === 'realizado' && l.repeticoes != null ? ` · ${l.repeticoes}` : ''}</span>)}
          {s.estado === 'realizado' && s.series ? <span className="detalhe">{s.series} {s.series === 1 ? 'série' : 'séries'}</span> : null}
        </div>
      )}
    </Link>
  )
}

export const CAMPOS_FICHA: [keyof ExercicioFitness, string][] = [
  ['descricao', 'Descrição'],
  ['equipamento', 'Equipamento'],
  ['duracao', 'Duração / repetições'],
  ['o_que_procurar', 'O que procurar'],
  ['o_que_trabalha', 'O que trabalha'],
]

/** " (só Ponte)" ou " (menos na Ponte)", nas opções que dependem de outra escolha. */
function textoCondicao(x: EscolhaFitness, o: string): string {
  const c = x.condicoes?.[o]
  if (c?.so) return ` (só ${c.so.join(', ')})`
  return c?.exceto ? ` (menos ${c.exceto.join(', ')})` : ''
}

/** Os dados de uma ficha (só leitura). */
export function DetalhesFicha({ e }: { e: ExercicioFitness }) {
  const niveis = textoNiveis(useNiveisExercicios()?.get(e.id))
  const campos = CAMPOS_FICHA.filter(([k]) => e[k])
  if (campos.length === 0 && !niveis && !e.escolhas?.length) return <p className="detalhe">Esta ficha ainda não tem detalhes.</p>
  return (
    <dl className="ficha">
      {niveis && <div><dt>Nível</dt><dd>{niveis}</dd></div>}
      {campos.map(([k, nome]) => (<div key={k}><dt>{nome}</dt><dd>{String(e[k])}</dd></div>))}
      {(e.escolhas ?? []).map((x) => (<div key={x.chave}><dt>{x.rotulo} (escolhes no treino{x.multipla ? ", vários" : ""})</dt><dd>{x.opcoes.map((o) => o + textoCondicao(x, o)).join(' · ')}</dd></div>))}
    </dl>
  )
}

/** Nome de uma ficha em duas linhas: o que fica fixo (pequeno, cinzento) e o que o cão faz (negrito). */
export function NomeExercicio({ nome, className = '', semAntes = false }: { nome: string; className?: string; semAntes?: boolean }) {
  const { antes: a, acao } = partesNome(nome)
  const antes = semAntes ? null : a
  return (
    <span className={`nome-ex ${className}`}>
      {antes && <span className="nome-ex-antes">{antes} →</span>}
      <strong className="nome-ex-acao">{acao}</strong>
    </span>
  )
}

/** Plano de Fitness de hoje com ✓ Foi isto / ✗ Mudou, igual ao do Agility (A Team e página Fitness; pedido da Ana, 17/12). */
export function PlanoHojeFitness({ s, aoCancelar }: { s: SessaoFitness; aoCancelar: (motivo: MotivoTipo, texto: string) => Promise<void> }) {
  const exs = (s.sessao_fitness_linhas ?? []).filter((l) => !l.aquecimento).sort((a, b) => a.ordem - b.ordem)
  const nivel = /^Treino (\d+\.\d+)/.exec(limparTitulo(s.titulo) ?? '')
  // "Fitness Jump Box planeado" quando o treino tem Jump Box (pedido da Ana, 18/12)
  const fichas = useExercicios()
  const jb = jumpBoxNoTreino(s.sessao_fitness_linhas, new Set((fichas ?? []).filter((e) => grupoDe(e.codigo) === 'J').map((e) => e.id)))
  const titulo = jb === 'so' ? 'Fitness Jump Box planeado' : jb ? 'Fitness + Jump Box planeado' : 'Fitness planeado'
  return (
    <CartaoPlanoHoje classe="plano-fitness" titulo={titulo} para={`/fitness/sessao/${s.id}`} mudouPara={`/fitness/sessao/${s.id}?mudou=1`} aoCancelar={aoCancelar}>
      {/* "Treino livre" já não aparece (é o normal); só o nível de um treino do programa ou a Técnica */}
      {(s.categoria === 'tecnica' || nivel || (limparTitulo(s.titulo) && limparTitulo(s.titulo) !== 'Treino livre')) && (
        <span>{s.categoria === 'tecnica' ? 'Técnica (5 min)' : nivel ? `Nível ${nivel[1].split('.')[0]} · ${nivel[1]}` : limparTitulo(s.titulo)}</span>
      )}
      {exs.length > 0 && <ol className="plano-fitness-lista">{exs.map((l, i) => <LinhaPlanoFitness key={l.id ?? i} l={l} codigo={(fichas ?? []).find((e) => e.id === l.exercicio_id)?.codigo ?? null} />)}</ol>}
    </CartaoPlanoHoje>
  )
}

/**
 * Uma linha do plano de hoje, curta (pedido da Ana, 18/12): o código e o que foi escolhido
 * ("J1 · 30 cm · Recorte + Out em extensão"); tocar mostra o nome completo do exercício.
 */
function LinhaPlanoFitness({ l, codigo }: { l: { nome: string; superficies?: Superficies | null }; codigo: string | null }) {
  const [aberta, setAberta] = useState(false)
  const sup = textoSuperficies(l.superficies)
  const { acao } = partesNome(l.nome)
  // Sem código não se sabe que exercício é: fica o nome curto. Sem escolhas: código + nome, sem nada para abrir
  if (!codigo) return <li>{nomeExercicioCurto(l)}</li>
  if (!sup) return <li><span className="plano-linha-curta"><span className="ficha-fit-codigo">{codigo}</span>{acao}</span></li>
  return (
    <li>
      <button type="button" className="plano-linha-curta" aria-expanded={aberta} onClick={() => setAberta(!aberta)}>
        <span className="ficha-fit-codigo">{codigo}</span>{sup}
      </button>
      {aberta && <span className="plano-linha-nome">{acao}</span>}
    </li>
  )
}
