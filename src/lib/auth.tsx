import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from './supabase'

type Estado = { sessao: Session | null; utilizador: User | null; aCarregar: boolean; emRecuperacao: boolean; terminarRecuperacao: () => void }

const Ctx = createContext<Estado>({ sessao: null, utilizador: null, aCarregar: true, emRecuperacao: false, terminarRecuperacao: () => {} })

// Quando a Ana abre o link do email "recuperar palavra-passe", o endereço traz "?recuperar=1".
const veioDeRecuperacao = new URLSearchParams(window.location.search).has('recuperar')

export function AuthProvider({ children }: { children: ReactNode }) {
  const [sessao, setSessao] = useState<Session | null>(null)
  const [aCarregar, setACarregar] = useState(true)
  const [emRecuperacao, setEmRecuperacao] = useState(veioDeRecuperacao)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSessao(data.session)
      setACarregar(false)
    })
    const { data } = supabase.auth.onAuthStateChange((evento, s) => {
      setSessao(s)
      setACarregar(false)
      if (evento === 'PASSWORD_RECOVERY') setEmRecuperacao(true)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  function terminarRecuperacao() {
    setEmRecuperacao(false)
    // limpa "?recuperar=1" do endereço
    window.history.replaceState(null, '', window.location.pathname + window.location.hash)
  }

  return (
    <Ctx.Provider value={{ sessao, utilizador: sessao?.user ?? null, aCarregar, emRecuperacao, terminarRecuperacao }}>
      {children}
    </Ctx.Provider>
  )
}

export const useAuth = () => useContext(Ctx)
