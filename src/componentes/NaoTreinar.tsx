import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useVoltarFecha } from '../lib/saida'
import { hojeISO, somarDias } from '../lib/datas'
import { ZONAS } from '../lib/evolucao'
import { zonasBloqueadas } from '../lib/fitnessAtraso'
import type { Cao } from '../lib/tipos'
import { traduzirErro } from './Comuns'

/** Nome curto de cada parte do corpo, para a linha discreta no cartão do cão. */
const CURTO: Record<string, string> = { 'Parte da frente e ombros': 'Frente e ombros', 'Parte traseira': 'Trás' }
const ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`

/**
 * "Não treinar" (pedido da Ana, 16/12): o veterinário disse para não trabalhar uma parte do corpo
 * durante uns dias. No cartão do cão é só um link pequeno (ou uma linha quando está ativo);
 * a janela abre ao tocar. Até à data, as sugestões e o aviso "Precisa de treinar" saltam essas partes.
 */
export function LinkNaoTreinar({ cao, aoMudar }: { cao: Cao; aoMudar: (c: Cao) => void }) {
  const [aberto, setAberto] = useState(false)
  const ativas = zonasBloqueadas(cao, hojeISO())
  return (
    <>
      <button type="button" className={`link-nao-treinar ${ativas.length ? 'ativo' : ''}`} onClick={() => setAberto(true)}>
        {ativas.length ? `🚫 Sem ${ativas.map((z) => CURTO[z] ?? z).join(', ')} até ${ddmm(cao.restricao_ate!)}` : '🚫 Não treinar'}
      </button>
      {aberto && <JanelaNaoTreinar cao={cao} aoFechar={() => setAberto(false)} aoGuardar={(c) => { aoMudar(c); setAberto(false) }} />}
    </>
  )
}

function JanelaNaoTreinar({ cao, aoFechar, aoGuardar }: { cao: Cao; aoFechar: () => void; aoGuardar: (c: Cao) => void }) {
  useVoltarFecha(aoFechar)
  const hoje = hojeISO()
  const ativo = zonasBloqueadas(cao, hoje).length > 0
  const [zonas, setZonas] = useState<string[]>(ativo ? cao.restricao_zonas ?? [] : [])
  const [ate, setAte] = useState<string>(ativo ? cao.restricao_ate ?? somarDias(hoje, 7) : somarDias(hoje, 7))
  const [motivo, setMotivo] = useState(ativo ? cao.restricao_motivo ?? '' : '')
  const [erro, setErro] = useState<string | null>(null)
  const atalhos: [string, number][] = [['1 semana', 7], ['2 semanas', 14], ['1 mês', 30]]

  async function gravar(dados: Pick<Cao, 'restricao_zonas' | 'restricao_ate' | 'restricao_motivo'>) {
    const { error } = await supabase.from('caes').update(dados).eq('id', cao.id)
    if (error) return setErro(traduzirErro(error))
    aoGuardar({ ...cao, ...dados })
  }

  return (
    <div className="folha-fundo" onClick={aoFechar}>
      <div className="folha" role="dialog" aria-label={`Não treinar: ${cao.nome}`} onClick={(e) => e.stopPropagation()}>
        <div className="folha-topo">
          <strong>🚫 {cao.nome}: não treinar</strong>
          <button type="button" className="botao botao-secundario pequeno" onClick={aoFechar}>Fechar</button>
        </div>
        <div className="folha-lista nao-treinar">
          <span className="sub-titulo">Que partes do corpo?</span>
          <div className="chips" role="group" aria-label="Partes do corpo">
            {ZONAS.map((z) => {
              const sim = zonas.includes(z.nome)
              return <button type="button" key={z.nome} aria-pressed={sim} className={`chip ${sim ? 'ativo' : ''}`} onClick={() => setZonas(sim ? zonas.filter((x) => x !== z.nome) : [...zonas, z.nome])}>{z.nome}</button>
            })}
          </div>
          <span className="sub-titulo">Até quando?</span>
          <div className="chips">
            {atalhos.map(([t, n]) => <button type="button" key={t} className={`chip ${ate === somarDias(hoje, n) ? 'ativo' : ''}`} onClick={() => setAte(somarDias(hoje, n))}>{t}</button>)}
          </div>
          <input type="date" value={ate} min={hoje} onChange={(e) => setAte(e.target.value)} aria-label="Até ao dia" />
          <input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Porquê? (opcional, ex.: veterinário)" aria-label="Porquê" />
          {erro && <p className="erro">{erro}</p>}
          <div className="acoes montar-acoes">
            <button type="button" className="botao botao-fitness" disabled={!zonas.length || !ate} onClick={() => gravar({ restricao_zonas: zonas, restricao_ate: ate, restricao_motivo: motivo.trim() || null })}>Guardar</button>
            {ativo && <button type="button" className="botao botao-secundario" onClick={() => gravar({ restricao_zonas: null, restricao_ate: null, restricao_motivo: null })}>Já pode treinar tudo</button>}
          </div>
          <p className="detalhe">Até essa data, as sugestões e o aviso "Precisa de treinar" deixam de lado estas partes.</p>
        </div>
      </div>
    </div>
  )
}
