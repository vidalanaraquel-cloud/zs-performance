import { useEffect, useState } from 'react'
import { supabase } from './supabase'

/*
 * Memória rápida das listas que quase não mudam (cães, fichas, programas, escolhas do Agility).
 * Ao mudar de página, a lista aparece logo com o que já se tinha carregado e, ao mesmo tempo,
 * vai-se buscar outra vez ao Supabase para ficar sempre atualizada (pedido da Ana, 18/12: app lenta).
 * Pedidos iguais feitos ao mesmo tempo (vários quadros na mesma página) vão só uma vez à internet.
 */
const valores = new Map<string, unknown>()
const aCaminho = new Map<string, Promise<unknown>>()

function buscar<T>(chave: string, carregar: () => PromiseLike<T>): Promise<T> {
  const atual = aCaminho.get(chave) as Promise<T> | undefined
  if (atual) return atual
  const p = Promise.resolve(carregar()).then((v) => { valores.set(chave, v); return v })
  const limpar = () => { aCaminho.delete(chave) }
  p.then(limpar, limpar)
  aCaminho.set(chave, p)
  return p
}

export function useCache<T>(chave: string, carregar: () => PromiseLike<T>): T | null {
  const [v, setV] = useState<T | null>(() => (valores.has(chave) ? (valores.get(chave) as T) : null))
  useEffect(() => {
    let vivo = true
    if (valores.has(chave)) setV(valores.get(chave) as T)
    buscar(chave, carregar).then((x) => { if (vivo) setV(x) }, () => {})
    return () => { vivo = false }
  }, [chave])
  return v
}

// Ao sair da conta esquece tudo, para não mostrar dados de outra pessoa
supabase.auth.onAuthStateChange((evento) => { if (evento === 'SIGNED_OUT') { valores.clear(); aCaminho.clear() } })
