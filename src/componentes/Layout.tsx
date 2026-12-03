import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'
import { IcAgility, IcCalendario, IcEvolucao, IcFitness, IcInicio, IcPerfil } from './Icones'

const AREAS = [
  { para: '/', nome: 'Início', Icone: IcInicio, cor: 'inicio' },
  { para: '/agility', nome: 'Agility', Icone: IcAgility, cor: 'agility' },
  { para: '/fitness', nome: 'Fitness', Icone: IcFitness, cor: 'fitness' },
  { para: '/calendario', nome: 'Calendário', Icone: IcCalendario, cor: 'calendario' },
  { para: '/evolucao', nome: 'Evolução', Icone: IcEvolucao, cor: 'evolucao' },
]

function MenuPerfil() {
  const { utilizador } = useAuth()
  const [aberto, setAberto] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const local = useLocation()
  useEffect(() => setAberto(false), [local.pathname])
  useEffect(() => {
    const fechar = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setAberto(false) }
    document.addEventListener('mousedown', fechar)
    return () => document.removeEventListener('mousedown', fechar)
  }, [])
  return (
    <div className="menu-perfil" ref={ref}>
      <button className="botao-perfil" onClick={() => setAberto(!aberto)} aria-label="Perfil" aria-expanded={aberto}>
        <IcPerfil />
      </button>
      {aberto && (
        <div className="menu-perfil-lista" role="menu">
          <div className="menu-perfil-email">{utilizador?.email}</div>
          <Link to="/objetivos" role="menuitem">Objetivos</Link>
          <Link to="/definicoes" role="menuitem">Definições</Link>
          <button role="menuitem" onClick={() => supabase.auth.signOut()}>Terminar sessão</button>
        </div>
      )}
    </div>
  )
}

export default function Layout() {
  return (
    <div className="app">
      <aside className="barra-lateral">
        <Link to="/" className="marca">
          <span className="marca-logo">Z</span>
          <span className="marca-texto">Z's Performance<small>Agility · Fitness · Evolution</small></span>
        </Link>
        <nav className="nav-lateral">
          {AREAS.map(({ para, nome, Icone, cor }) => (
            <NavLink key={para} to={para} end={para === '/'} className={`nav-item cor-${cor}`}>
              <Icone /> <span>{nome}</span>
            </NavLink>
          ))}
        </nav>
      </aside>

      <header className="topo">
        <Link to="/" className="marca marca-movel">
          <span className="marca-logo">Z</span>
          <span className="marca-texto">Z's Performance</span>
        </Link>
        <div className="topo-espaco" />
        <MenuPerfil />
      </header>

      <main className="conteudo">
        <Outlet />
      </main>

      <nav className="nav-baixo">
        {AREAS.map(({ para, nome, Icone, cor }) => (
          <NavLink key={para} to={para} end={para === '/'} className={`nav-baixo-item cor-${cor}`}>
            <Icone /> <span>{nome}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
