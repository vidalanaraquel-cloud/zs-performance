import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { Erro, traduzirErro } from '../componentes/Comuns'

export default function NovaPalavraPasse() {
  const { terminarRecuperacao } = useAuth()
  const [pp, setPp] = useState('')
  const [pp2, setPp2] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [aEnviar, setAEnviar] = useState(false)

  async function submeter(e: FormEvent) {
    e.preventDefault()
    if (pp !== pp2) return setErro('As duas palavras-passe não são iguais.')
    setAEnviar(true); setErro(null)
    const { error } = await supabase.auth.updateUser({ password: pp })
    setAEnviar(false)
    if (error) return setErro(traduzirErro(error))
    terminarRecuperacao()
  }

  return (
    <div className="ecra-entrada">
      <div className="entrada-cartao">
        <div className="entrada-marca">
          <img className="marca-logo grande" src="./favicon.svg" alt="" />
          <h1>Nova palavra-passe</h1>
          <p>Escolha a palavra-passe que vai passar a usar.</p>
        </div>
        <form onSubmit={submeter} className="formulario">
          <label>Nova palavra-passe
            <input type="password" autoComplete="new-password" required minLength={6} value={pp} onChange={(e) => setPp(e.target.value)} />
          </label>
          <label>Repetir palavra-passe
            <input type="password" autoComplete="new-password" required minLength={6} value={pp2} onChange={(e) => setPp2(e.target.value)} />
          </label>
          <Erro mensagem={erro} />
          <button className="botao botao-agility largo" disabled={aEnviar}>{aEnviar ? 'A guardar…' : 'Guardar e continuar'}</button>
        </form>
      </div>
    </div>
  )
}
