import { createClient } from '@supabase/supabase-js'

// Estes dois valores são públicos (podem estar no código).
// A proteção dos dados é feita pelas regras de segurança (RLS) no Supabase.
const url = import.meta.env.VITE_SUPABASE_URL as string
const chave = import.meta.env.VITE_SUPABASE_ANON_KEY as string

export const configurado = Boolean(url && chave)

export const supabase = createClient(url || 'https://exemplo.supabase.co', chave || 'sem-chave', {
  auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
})

/** Endereço base da app (sem # nem parâmetros), usado nos emails do Supabase. */
export function enderecoApp() {
  return window.location.origin + window.location.pathname
}
