import { useState, type FormEvent } from 'react'
import { supabase, enderecoApp } from '../lib/supabase'
import { Erro, traduzirErro } from '../componentes/Comuns'

type Modo = 'entrar' | 'criar' | 'recuperar'

export default function Entrar() {
  const [modo, setModo] = useState<Modo>('entrar')
  const [email, setEmail] = useState('')
  const [pp, setPp] = useState('')
  const [pp2, setPp2] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [aEnviar, setAEnviar] = useState(false)

  function mudar(m: Modo) {
    setModo(m); setErro(null); setAviso(null)
  }

  async function submeter(e: FormEvent) {
    e.preventDefault()
    setErro(null); setAviso(null)
    if (modo === 'criar' && pp !== pp2) return setErro('As duas palavras-passe não são iguais.')
    setAEnviar(true)
    try {
      if (modo === 'entrar') {
        const { error } = await supabase.auth.signInWithPassword({ email, password: pp })
        if (error) throw error
      } else if (modo === 'criar') {
        const { data, error } = await supabase.auth.signUp({ email, password: pp, options: { emailRedirectTo: enderecoApp() } })
        if (error) throw error
        if (!data.session) setAviso('Conta criada! Enviámos-lhe um email. Abra-o e carregue no link para confirmar a conta; depois pode entrar.')
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: enderecoApp() + '?recuperar=1' })
        if (error) throw error
        setAviso('Se existir uma conta com este email, vai receber um link para escolher uma nova palavra-passe.')
      }
    } catch (e) {
      setErro(traduzirErro(e))
    } finally {
      setAEnviar(false)
    }
  }

  const titulos: Record<Modo, string> = { entrar: 'Entrar', criar: 'Criar conta', recuperar: 'Recuperar palavra-passe' }

  return (
    <div className="ecra-entrada">
      <div className="entrada-cartao">
        <div className="entrada-marca">
          <img className="marca-logo grande" src="./favicon.svg" alt="" />
          <h1>Z's Performance</h1>
          <p>Agility, Fitness &amp; Evolution</p>
        </div>
        <h2>{titulos[modo]}</h2>
        <form onSubmit={submeter} className="formulario">
          <label>Email
            <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          {modo !== 'recuperar' && (
            <label>Palavra-passe
              <input type="password" autoComplete={modo === 'criar' ? 'new-password' : 'current-password'} required minLength={6} value={pp} onChange={(e) => setPp(e.target.value)} />
            </label>
          )}
          {modo === 'criar' && (
            <label>Repetir palavra-passe
              <input type="password" autoComplete="new-password" required minLength={6} value={pp2} onChange={(e) => setPp2(e.target.value)} />
            </label>
          )}
          <Erro mensagem={erro} />
          {aviso && <div className="aviso" role="status">{aviso}</div>}
          <button className="botao botao-agility largo" disabled={aEnviar}>
            {aEnviar ? 'Um momento…' : modo === 'entrar' ? 'Entrar' : modo === 'criar' ? 'Criar conta' : 'Enviar link'}
          </button>
        </form>
        <div className="entrada-links">
          {modo !== 'entrar' && <button className="link" onClick={() => mudar('entrar')}>Já tenho conta: entrar</button>}
          {modo !== 'criar' && <button className="link" onClick={() => mudar('criar')}>Criar conta nova</button>}
          {modo !== 'recuperar' && <button className="link" onClick={() => mudar('recuperar')}>Esqueci-me da palavra-passe</button>}
        </div>
      </div>
    </div>
  )
}
