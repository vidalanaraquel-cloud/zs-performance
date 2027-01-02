import { useCallback, useEffect, useRef } from 'react'
import { useNavigate, type NavigateOptions } from 'react-router-dom'

/** Registos abertos com alguma coisa escrita por guardar, e janelas abertas por cima (a última é a de cima). */
const abertos = new Set<{ sujo: boolean }>()
const janelas: { fechar: () => void }[] = []

export const haPorGuardar = () => [...abertos].some((r) => r.sujo)
export const janelaDeCima = () => janelas[janelas.length - 1]

/**
 * Diz à app o que está escrito num registo, para perguntar antes de sair sem guardar (Ana, 2/1/2027).
 * `estado` null = ainda a carregar, ou nada aberto para escrever. O ponto de partida é o que está no ecrã ao primeiro toque
 * (o que a app preenche sozinha ao abrir não conta como escrito). `mudou`: para quem já sabe se há mudanças.
 */
export function usePorGuardar(estado: unknown, mudou?: boolean) {
  const agora = estado == null ? null : JSON.stringify(estado)
  const atual = useRef(agora)
  const inicio = useRef<string | null>(null)
  const registo = useRef({ sujo: false })
  useEffect(() => {
    atual.current = agora
    if (agora === null) inicio.current = null // fechado ou acabado de guardar: começa de novo
    registo.current.sujo = mudou ?? (inicio.current !== null && agora !== null && agora !== inicio.current)
  }, [agora, mudou])
  useEffect(() => {
    const r = registo.current
    abertos.add(r)
    const primeiroToque = () => { inicio.current ??= atual.current }
    document.addEventListener('pointerdown', primeiroToque, true)
    document.addEventListener('keydown', primeiroToque, true)
    document.addEventListener('input', primeiroToque, true)
    return () => {
      abertos.delete(r)
      document.removeEventListener('pointerdown', primeiroToque, true)
      document.removeEventListener('keydown', primeiroToque, true)
      document.removeEventListener('input', primeiroToque, true)
    }
  }, [])
}

/** Já foi guardado (ou a Ana escolheu sair): deixa de perguntar. */
export const esquecerPorGuardar = () => abertos.forEach((r) => { r.sujo = false })

/** Para os registos: sair depois de guardar ou apagar, sem perguntar. O registo sai do histórico: "voltar" não o abre outra vez, vazio. */
export function useNavegarGuardado() {
  const navegar = useNavigate()
  return useCallback((para: string, opcoes?: NavigateOptions) => { esquecerPorGuardar(); navegar(para, { replace: true, ...opcoes }) }, [navegar])
}

/** Janela por cima do ecrã: o "voltar" do telemóvel fecha só a janela. */
export function useVoltarFecha(fechar: () => void) {
  const janela = useRef({ fechar })
  useEffect(() => { janela.current.fechar = fechar })
  useEffect(() => {
    const j = janela.current
    janelas.push(j)
    return () => { janelas.splice(janelas.indexOf(j), 1) }
  }, [])
}
