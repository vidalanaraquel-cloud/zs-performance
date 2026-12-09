import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'
import { IcAgility, IcCalendario, IcEquipa, IcEvolucao, IcFitness, IcPerfil, IcTrofeu } from './Icones'

// A página de cada cão (/agility/<id>…) pertence à A Team, não à Agility.
const PAGINA_CAO = /^\/agility\/[0-9a-f]{8}-[0-9a-f]{4}-/
function ativo(para: string, caminho: string, ligado: boolean) {
  const cao = PAGINA_CAO.test(caminho)
  if (para === '/') return ligado || cao
  if (para === '/agility') return ligado && !cao
  return ligado
}

const AREAS = [
  { para: '/', nome: 'A Team', Icone: IcEquipa, cor: 'inicio' },
  { para: '/agility', nome: 'Agility', Icone: IcAgility, cor: 'agility' },
  { para: '/fitness', nome: 'Fitness', Icone: IcFitness, cor: 'fitness' },
  { para: '/provas', nome: 'Provas', Icone: IcTrofeu, cor: 'provas' },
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

// MAQUETE: ?menu=b esconde a Evolução do menu de baixo e põe-na no topo
const VARIANTE_B = new URLSearchParams(window.location.search).get('menu') === 'b'

export default function Layout() {
  const { pathname } = useLocation()
  const areasBaixo = VARIANTE_B ? AREAS.filter((a) => a.para !== '/evolucao') : AREAS
  return (
    <div className="app">
      <aside className="barra-lateral">
        <Link to="/" className="marca">
          <span className="marca-logo">Z</span>
          <span className="marca-texto">Z's Performance<small>Agility · Fitness · Evolution</small></span>
        </Link>
        <nav className="nav-lateral">
          {AREAS.map(({ para, nome, Icone, cor }) => (
            <NavLink key={para} to={para} end={para === '/'} className={({ isActive }) => `nav-item cor-${cor} ${ativo(para, pathname, isActive) ? 'active' : ''}`}>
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
        {VARIANTE_B && <Link to="/evolucao" className="botao-perfil botao-topo-evolucao" aria-label="Evolução"><IcEvolucao /></Link>}
        <MenuPerfil />
      </header>

      <main className="conteudo">
        <Outlet />
      </main>

      <nav className={`nav-baixo itens-${areasBaixo.length}`}>
        {areasBaixo.map(({ para, nome, Icone, cor }) => (
          <NavLink key={para} to={para} end={para === '/'} className={({ isActive }) => `nav-baixo-item cor-${cor} ${ativo(para, pathname, isActive) ? 'active' : ''}`}>
            <Icone /> <span>{nome}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
