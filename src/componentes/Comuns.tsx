import { useEffect, useRef, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useFotoUrl } from '../lib/fotos'
import { IcAgility, IcObra } from './Icones'

export function Vazio({ titulo, texto, acao }: { titulo: string; texto?: string; acao?: ReactNode }) {
  return (
    <div className="vazio">
      <p className="vazio-titulo">{titulo}</p>
      {texto && <p className="vazio-texto">{texto}</p>}
      {acao}
    </div>
  )
}

export function EmConstrucao({ area, cor, etapa, texto }: { area: string; cor: string; etapa: string; texto: string }) {
  return (
    <div className="pagina">
      <h1 className={`titulo-pagina cor-texto-${cor}`}>{area}</h1>
      <div className={`cartao em-construcao borda-${cor}`}>
        <IcObra tamanho={40} />
        <h2>Em construção</h2>
        <p>{texto}</p>
        <p className="etiqueta">Chega na {etapa}</p>
      </div>
    </div>
  )
}

export function FotoCao({ caminho, nome, tamanho = 64, cor }: { caminho: string | null; nome: string; tamanho?: number; cor?: string }) {
  const url = useFotoUrl(caminho)
  return (
    <div className="foto-cao" style={{ width: tamanho, height: tamanho, background: cor ?? 'var(--agility-claro)' }}>
      {url ? <img src={url} alt={`Fotografia de ${nome}`} /> : caminho ? null : <IcAgility tamanho={tamanho * 0.5} />}
    </div>
  )
}

export function Carregando() {
  return <div className="carregando" aria-label="A carregar"><span /></div>
}

export function Erro({ mensagem }: { mensagem: string | null }) {
  const caixa = useRef<HTMLDivElement>(null)
  // Traz a mensagem para a vista: em ecrãs compridos ficava em baixo e o Guardar parecia não fazer nada
  useEffect(() => { if (mensagem) caixa.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }) }, [mensagem])
  if (!mensagem) return null
  return <div ref={caixa} className="erro" role="alert">{mensagem}</div>
}

export function LinkBotao({ para, children, cor = 'agility' }: { para: string; children: ReactNode; cor?: string }) {
  return <Link to={para} className={`botao botao-${cor}`}>{children}</Link>
}

/** Mensagens de erro do Supabase traduzidas para português. */
export function traduzirErro(e: unknown): string {
  const m = (e as { message?: string })?.message ?? String(e)
  if (/Invalid login credentials/i.test(m)) return 'Email ou palavra-passe incorretos.'
  if (/Email not confirmed/i.test(m)) return 'Ainda não confirmou o email. Veja a sua caixa de correio (e o spam).'
  if (/User already registered/i.test(m)) return 'Já existe uma conta com este email. Experimente entrar.'
  if (/Password should be at least/i.test(m)) return 'A palavra-passe tem de ter pelo menos 6 caracteres.'
  if (/rate limit/i.test(m)) return 'Foram feitos demasiados pedidos. Aguarde uns minutos e tente de novo.'
  if (/Failed to fetch|NetworkError/i.test(m)) return 'Sem ligação à internet. Verifique a ligação e tente de novo.'
  if (/same.*password|different from the old/i.test(m)) return 'A nova palavra-passe tem de ser diferente da anterior.'
  return 'Ocorreu um erro: ' + m
}
