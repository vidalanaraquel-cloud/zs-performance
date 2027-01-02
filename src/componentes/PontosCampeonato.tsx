import { Link } from 'react-router-dom'
import { FIM_JOKER, SELETIVAS_PARA, type Cao, type Competicao } from '../lib/tipos'
import { formatarData, hojeISO } from '../lib/datas'
import { dataPodeCompetir } from '../lib/agilityAtraso'
import { epocaAtual } from '../lib/evolucao'
import { useRegras } from '../lib/regras'
import { GraficoVelocidade } from './GraficoVelocidade'
import { progressoCao, velocidadeMinima, type CriterioMundial, type PtEs } from '../lib/pontos'

const virgula = (n: number) => String(n).replace('.', ',')

function Barra({ texto, valor, precisa }: { texto: string; valor: number; precisa: number }) {
  const ok = valor >= precisa
  return (
    <div className="pc-linha">
      <div className="pc-linha-topo"><span>{texto}</span><strong>{Math.min(valor, precisa)} de {precisa}{ok ? ' ✓' : ''}</strong></div>
      <div className="barras-fundo"><span style={{ width: `${Math.min(100, (valor / Math.max(1, precisa)) * 100)}%` }} /></div>
    </div>
  )
}

function Estado({ ok, texto }: { ok: boolean; texto?: string }) {
  return <span className={`pc-estado ${ok ? 'ok' : 'falta'}`}>{ok ? `✓ ${texto ?? 'Cumprido'}` : 'Falta'}</span>
}

/** Tabela 🇵🇹 · 🇪🇸 · Total de um critério do Mundial. */
function Tabela({ linhas }: { linhas: [string, PtEs, number][] }) {
  return (
    <table className="pc-tabela">
      <thead><tr><th /><th>🇵🇹</th><th>🇪🇸</th><th>Total</th></tr></thead>
      <tbody>
        {linhas.map(([t, x, precisa]) => {
          const total = x.pt + x.es
          return <tr key={t}><td>{t}</td><td>{x.pt}</td><td>{x.es}</td><td><strong>{Math.min(total, precisa)} de {precisa}{total >= precisa ? ' ✓' : ''}</strong></td></tr>
        })}
      </tbody>
    </table>
  )
}

function NotaPortugal({ c }: { c: CriterioMundial }) {
  if (c.precisaTotal === 0) return null
  const ok = c.emPortugal >= c.minPortugal
  return <p className="detalhe">Em Portugal: {c.emPortugal} de {c.precisaTotal} pontos (mínimo {c.minPortugal}){ok ? ' ✓' : ''}</p>
}

/**
 * Quadro "Pontos do campeonato", um bloco por cão:
 * Graus 1 e 2: pontos para subir de grau, desde sempre. Grau 3: critérios do Mundial e provas do CN, só nesta época.
 */
export function PontosCampeonato({ caes, provas, epoca }: { caes: Cao[]; provas: Competicao[]; epoca: { nome: string; inicio: string; fim: string } }) {
  const r = useRegras()
  const hoje = hojeISO()
  // Só competem cães com mais de 18 meses (regulamento CPC): até lá o cão não aparece aqui, só a data em que começa.
  const podeDesde = (c: Cao) => { const d = dataPodeCompetir(c.data_nascimento); return d && d > hoje && !provas.some((p) => p.cao_id === c.id && p.estado === 'realizada') ? d : null }
  const jovens = caes.filter((c) => podeDesde(c))
  return (
    <section className="cartao secao-evolucao pontos-campeonato">
      <div className="cabecalho-secao">
        <h2>🏆 Pontos do campeonato</h2>
        <Link to="/evolucao/regras" className="link">Regras</Link>
      </div>
      {caes.filter((c) => !podeDesde(c)).map((c) => {
        const p = progressoCao(c, provas, r, epoca)
        const cab = [c.grau_competicao, c.categoria_competicao].filter(Boolean).join(' · ')
        return (
          <div key={c.id} className="bloco-cao" style={{ borderLeftColor: c.cor_calendario }}>
            <h3 className="nome-cao-bloco" style={{ color: c.cor_calendario }}>{c.nome}{cab && <span className="pc-grau"> · {cab}</span>}</h3>
            {!p.grau && <p className="detalhe">Ponha o grau no <Link to={`/agility/${c.id}/editar`}>perfil de {c.nome}</Link> para ver os pontos.</p>}

            {p.subida && (
              <>
                <p className="detalhe">Desde a 1.ª prova · os pontos passam de época em época até subir ao Grau {p.subida.para}</p>
                {p.subida.cumprido && <p className="tudo-bem">🎉 Já tem os pontos para o Grau {p.subida.para} (desde {formatarData(p.subida.cumpridoEm)})</p>}
                <Barra texto="Excelentes Zerados em Agility" valor={p.subida.agility} precisa={p.subida.precisaAgility} />
                {p.subida.precisaJumping != null && <Barra texto="Excelentes Zerados em Jumping" valor={p.subida.jumping ?? 0} precisa={p.subida.precisaJumping} />}
                {p.subida.precisaJuizes != null && <Barra texto="Juízes diferentes" valor={p.subida.juizes ?? 0} precisa={p.subida.precisaJuizes} />}
                {!!p.subida.semJuiz && <p className="detalhe">⚠️ {p.subida.semJuiz} {p.subida.semJuiz === 1 ? 'zerado sem' : 'zerados sem'} juiz escrito: escreva o juiz na manga para contar.</p>}
                {p.subida.para === 2 && !p.subida.cumprido && hojeISO() < FIM_JOKER && <p className="detalhe">{p.subida.podeJoker ? '✓ Já pode correr provas Joker.' : `Com ${r.g1Joker} zerados já pode correr provas Joker.`}</p>}
              </>
            )}

            {p.grau === '3' && p.velocidade && p.excelencia && (
              <>
                <p className="detalhe">{epoca.nome} ({formatarData(epoca.inicio)} a {formatarData(epoca.fim)}) · começa do zero em cada época<br />Contam só provas CN e de Espanha ({epoca.inicio >= FIM_JOKER ? 'Seletivas não' : 'Joker e Seletivas não'})</p>
                <div className="pc-criterio">
                  <div className="pc-criterio-topo"><h4>⚡ Velocidade</h4><Estado ok={p.velocidade.cumprido} /></div>
                  <Tabela linhas={[[`Agility ≥ ${virgula(c.categoria_competicao === 'I' || c.categoria_competicao === 'L' ? r.velAgilityIL : r.velAgilitySM)} m/s`, p.velocidade.agility, p.velocidade.precisaAgility], [`Jumping ≥ ${virgula(c.categoria_competicao === 'I' || c.categoria_competicao === 'L' ? r.velJumpingIL : r.velJumpingSM)} m/s`, p.velocidade.jumping, p.velocidade.precisaJumping]]} />
                  <NotaPortugal c={p.velocidade} />
                  <GraficoVelocidade cao={c} provas={provas} minimos={{ agility: velocidadeMinima('agility', c.categoria_competicao, r), jumping: velocidadeMinima('jumping', c.categoria_competicao, r) }} />
                </div>
                <div className="pc-criterio">
                  <div className="pc-criterio-topo"><h4>⭐ Excelência</h4><Estado ok={p.excelencia.cumprido} /></div>
                  <Tabela linhas={[['Zerados Agility', p.excelencia.agility, p.excelencia.precisaAgility], ['Zerados Jumping', p.excelencia.jumping, p.excelencia.precisaJumping], ['ou duplos zerados', p.excelencia.duplos, p.excelencia.precisaDuplos]]} />
                  <NotaPortugal c={p.excelencia} />
                </div>
              </>
            )}

            {p.provasCN != null && (
              <div className="pc-criterio">
                <Barra texto={`🇵🇹 Provas CN nesta época`} valor={p.provasCN} precisa={p.precisaCN} />
                <p className="detalhe">{epoca.inicio >= FIM_JOKER ? `Para poder ir às Seletivas (contam para ${SELETIVAS_PARA}).` : 'Para poder ir às Seletivas (Joker não conta).'}</p>
              </div>
            )}
          </div>
        )
      })}
      {jovens.map((c) => {
        const d = podeDesde(c)!
        return (
          <p key={c.id} className="detalhe pc-jovem" style={{ borderLeftColor: c.cor_calendario }}>
            <strong style={{ color: c.cor_calendario }}>{c.nome}</strong> só pode competir a partir de <strong>{formatarData(d)}</strong> (18 meses), já na {epocaAtual([], d).nome}. Os pontos aparecem aqui a partir desse dia.
          </p>
        )
      })}
    </section>
  )
}
