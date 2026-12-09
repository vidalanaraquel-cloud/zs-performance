// MAQUETE (só para ver como fica): Saúde de cada cão. Dados de exemplo, nada é gravado.
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import type { Cao } from '../lib/tipos'
import { IcMais, IcVoltar } from './Icones'

type Tipo = 'vacina' | 'desparasitacao' | 'fisioterapia' | 'outro'
const ICONE: Record<Tipo, string> = { vacina: '💉', desparasitacao: '🐛', fisioterapia: '🩺', outro: '📋' }

type Registo = { tipo: Tipo; nome: string; ultima: string; repetir: string; proxima: string; estado: 'atraso' | 'breve' | 'emdia'; nota?: string }

function exemplos(nome: string): Registo[] {
  if (nome.includes('Otto')) return [
    { tipo: 'vacina', nome: 'Raiva', ultima: '21/12/2025', repetir: 'todos os anos', proxima: '21/12', estado: 'breve' },
    { tipo: 'desparasitacao', nome: 'Externa (pipeta)', ultima: '20/11', repetir: 'todos os meses', proxima: '20/12', estado: 'emdia' },
    { tipo: 'desparasitacao', nome: 'Interna', ultima: '10/10', repetir: 'a cada 3 meses', proxima: '10/01', estado: 'emdia' },
    { tipo: 'vacina', nome: 'Polivalente', ultima: '14/03', repetir: 'todos os anos', proxima: '14/03/2027', estado: 'emdia' },
  ]
  return [
    { tipo: 'desparasitacao', nome: 'Interna', ultima: '01/09', repetir: 'a cada 3 meses', proxima: '01/12', estado: 'atraso' },
    { tipo: 'fisioterapia', nome: 'Fisioterapia', ultima: '25/11', repetir: 'a cada 4 semanas', proxima: '23/12', estado: 'emdia', nota: 'Ombro esquerdo' },
    { tipo: 'desparasitacao', nome: 'Externa (coleira)', ultima: '15/08', repetir: 'a cada 6 meses', proxima: '15/02', estado: 'emdia' },
    { tipo: 'vacina', nome: 'Raiva', ultima: '05/05', repetir: 'todos os anos', proxima: '05/05/2027', estado: 'emdia' },
  ]
}

const TEXTO_ESTADO = { atraso: 'Em atraso', breve: 'Está quase', emdia: 'Em dia' }

/** Secção "Saúde" na página de cada cão. */
export function SecaoSaude({ cao }: { cao: Cao }) {
  const lista = exemplos(cao.nome)
  return (
    <section className="secao">
      <div className="cabecalho-secao">
        <h2>🩺 Saúde</h2>
        <Link to={`/agility/${cao.id}/saude/novo`} className="link">+ Registar</Link>
      </div>
      <div className="saude-lista">
        {lista.map((r, i) => (
          <div key={i} className={`cartao saude-item saude-${r.estado}`}>
            <span className="saude-icone">{ICONE[r.tipo]}</span>
            <div className="saude-texto">
              <strong>{r.tipo === 'vacina' ? `Vacina · ${r.nome}` : r.tipo === 'desparasitacao' ? `Desparasitação · ${r.nome}` : r.nome}</strong>
              <span>Última {r.ultima} · {r.repetir}</span>
              <span>Próxima <b>{r.proxima}</b>{r.nota ? ` · ${r.nota}` : ''}</span>
            </div>
            {r.estado === 'emdia'
              ? <span className="etiqueta saude-etiqueta">{TEXTO_ESTADO[r.estado]}</span>
              : <button type="button" className="botao botao-agility saude-feito">✓ Feito hoje</button>}
          </div>
        ))}
      </div>
    </section>
  )
}

/** Aviso na A Team, junto aos outros avisos. */
export function AvisoSaude({ caes }: { caes: Cao[] }) {
  const linhas = caes.flatMap((c) => exemplos(c.nome).filter((r) => r.estado !== 'emdia').map((r) => ({ c, r })))
  if (linhas.length === 0) return null
  return (
    <section className="aviso-saude" role="alert">
      <h2>🩺 Saúde</h2>
      <div className="aviso-saude-linhas">
        {linhas.map(({ c, r }, i) => (
          <div key={i} className="aviso-saude-item" style={{ borderLeftColor: c.cor_calendario }}>
            <div className="aviso-saude-texto">
              <strong><span style={{ color: c.cor_calendario }}>{c.nome}</span> · {r.tipo === 'vacina' ? `Vacina ${r.nome.toLowerCase()}` : r.tipo === 'desparasitacao' ? `Desparasitação ${r.nome.toLowerCase()}` : r.nome}</strong>
              <span className={r.estado === 'atraso' ? 'saude-vermelho' : ''}>{r.estado === 'atraso' ? `Em atraso desde ${r.proxima}` : `${r.proxima} · faltam 12 dias`}</span>
            </div>
            <button type="button" className="botao botao-agility">✓ Feito hoje</button>
            <button type="button" className="aviso-inscricao-x" aria-label="Lembrar mais tarde">✕</button>
          </div>
        ))}
      </div>
    </section>
  )
}

const QUAIS: Record<Tipo, string[]> = {
  vacina: ['Raiva', 'Polivalente', 'Leptospirose', 'Tosse do canil', 'Leishmaniose'],
  desparasitacao: ['Interna', 'Externa (pipeta)', 'Externa (coleira)', 'Comprimido'],
  fisioterapia: [],
  outro: [],
}
const REPETIR: Record<Tipo, string[]> = {
  vacina: ['Não repete', '6 meses', '1 ano', '3 anos'],
  desparasitacao: ['Não repete', '1 mês', '3 meses', '6 meses'],
  fisioterapia: ['Não repete', '1 semana', '2 semanas', '4 semanas'],
  outro: ['Não repete', '1 mês', '3 meses', '1 ano'],
}
const PRE: Record<Tipo, string> = { vacina: '1 ano', desparasitacao: '3 meses', fisioterapia: '4 semanas', outro: 'Não repete' }
const PROXIMA: Record<string, string> = { '6 meses': '09/06/2027', '1 ano': '09/12/2027', '3 anos': '09/12/2029', '1 mês': '09/01/2027', '3 meses': '09/03/2027', '1 semana': '16/12/2026', '2 semanas': '23/12/2026', '4 semanas': '06/01/2027' }

/** Página "Registar saúde" (maquete). */
export function SaudeFormMaquete() {
  const { id } = useParams()
  const ini = (new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('tipo') as Tipo) || 'desparasitacao'
  const [tipo, setTipo] = useState<Tipo>(ini)
  const [qual, setQual] = useState(QUAIS[ini][0] ?? '')
  const [repetir, setRepetir] = useState(PRE[ini])
  const [dia, setDia] = useState('Hoje')
  const mudarTipo = (t: Tipo) => { setTipo(t); setQual(QUAIS[t][0] ?? ''); setRepetir(PRE[t]) }
  return (
    <div className="pagina estreita">
      <Link to={`/agility/${id}`} className="voltar"><IcVoltar tamanho={18} /> Zybú</Link>
      <h1 className="titulo-pagina cor-texto-agility">Registar saúde</h1>
      <div className="formulario">
        <section className="cartao formulario">
          <fieldset><legend>O quê?</legend>
            <div className="chips">
              {(['vacina', 'desparasitacao', 'fisioterapia', 'outro'] as Tipo[]).map((t) => (
                <button key={t} type="button" className={`chip chip-grande ${tipo === t ? 'ativo' : ''}`} onClick={() => mudarTipo(t)}>
                  {ICONE[t]} {t === 'vacina' ? 'Vacina' : t === 'desparasitacao' ? 'Desparasitação' : t === 'fisioterapia' ? 'Fisioterapia' : 'Outro'}
                </button>
              ))}
            </div>
          </fieldset>
          {QUAIS[tipo].length > 0 && (
            <fieldset><legend>Qual?</legend>
              <div className="chips">
                {QUAIS[tipo].map((q) => <button key={q} type="button" className={`chip ${qual === q ? 'ativo' : ''}`} onClick={() => setQual(q)}>{q}</button>)}
                <button type="button" className="chip">+ outra</button>
              </div>
            </fieldset>
          )}
          <fieldset><legend>Quando?</legend>
            <div className="chips">
              {['Hoje', 'Ontem', 'Outro dia'].map((d) => <button key={d} type="button" className={`chip ${dia === d ? 'ativo' : ''}`} onClick={() => setDia(d)}>{d}</button>)}
            </div>
          </fieldset>
          <fieldset><legend>Repetir a cada</legend>
            <div className="chips">
              {REPETIR[tipo].map((r) => <button key={r} type="button" className={`chip ${repetir === r ? 'ativo' : ''}`} onClick={() => setRepetir(r)}>{r}</button>)}
            </div>
            {repetir !== 'Não repete' && <p className="saude-proxima">🔔 Próxima: <b>{PROXIMA[repetir]}</b> (aviso na A Team)</p>}
          </fieldset>
          <label>Nota (opcional)
            <input placeholder={tipo === 'fisioterapia' ? 'Ex.: ombro esquerdo' : 'Ex.: marca, veterinário'} />
          </label>
        </section>
        <div className="acoes">
          <button type="button" className="botao botao-agility"><IcMais tamanho={18} /> Guardar</button>
        </div>
      </div>
    </div>
  )
}
