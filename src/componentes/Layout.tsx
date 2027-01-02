import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useBlocker, useLocation, useNavigationType } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { anotarEcra } from '../lib/anterior'
import { supabase } from '../lib/supabase'
import { esquecerPorGuardar, haPorGuardar, janelaDeCima } from '../lib/saida'
import { Perguntar } from './Perguntar'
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
          {/* Pedido da Ana (29/12): a BARF só no perfil, o foco da app continua a ser o Agility */}
          <Link to="/barf" role="menuitem">BARF</Link>
          <Link to="/objetivos" role="menuitem">Objetivos</Link>
          <Link to="/agility/novo" role="menuitem">Acrescentar cão</Link>
          <Link to="/exportar" role="menuitem">Exportar para PDF</Link>
          <Link to="/definicoes" role="menuitem">Definições</Link>
          <button role="menuitem" onClick={() => supabase.auth.signOut()}>Terminar sessão</button>
        </div>
      )}
    </div>
  )
}

/**
 * Cada ecrã abre no topo. Sem isto ficava à altura em que estava o anterior: ao planear a partir da Semana,
 * os cães ficavam acima, fora da vista (Ana, 1/1/2027). Ao voltar atrás e ao mudar filtros não se mexe.
 */
function useAbrirNoTopo() {
  const { pathname } = useLocation()
  const tipo = useNavigationType()
  const anterior = useRef(pathname)
  useLayoutEffect(() => {
    if (anterior.current === pathname) return
    anterior.current = pathname
    if (tipo !== 'POP') window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [pathname, tipo])
}

/**
 * Sair a meio (menu de baixo, ligação ou "voltar" do telemóvel) perdia o que estava escrito sem perguntar (Ana, 2/1/2027).
 * Com uma janela aberta, "voltar" fecha só a janela; com alguma coisa por guardar, pergunta primeiro.
 */
function GuardaSaida() {
  const travao = useBlocker(({ currentLocation, nextLocation, historyAction }) =>
    (historyAction === 'POP' && Boolean(janelaDeCima())) || (currentLocation.pathname !== nextLocation.pathname && haPorGuardar()))
  const [pergunta, setPergunta] = useState(false)
  useEffect(() => {
    if (travao.state !== 'blocked') { setPergunta(false); return }
    const janela = janelaDeCima()
    if (janela) { janela.fechar(); travao.reset() } else setPergunta(true)
  }, [travao])
  if (!pergunta || travao.state !== 'blocked') return null
  return (
    <Perguntar titulo="Sair sem guardar?" texto="O que escreveu aqui perde-se." aoFechar={() => travao.reset()}>
      <button type="button" className="botao botao-agility confirmar-grande" onClick={() => travao.reset()}>Ficar aqui</button>
      <button type="button" className="botao botao-secundario confirmar-grande" onClick={() => { esquecerPorGuardar(); travao.proceed() }}>Sair sem guardar</button>
    </Perguntar>
  )
}

export default function Layout() {
  const { pathname, search } = useLocation()
  useAbrirNoTopo()
  useLayoutEffect(() => anotarEcra(pathname + search), [pathname, search])
  return (
    <div className="app">
      <aside className="barra-lateral">
        <Link to="/" className="marca">
          <img className="marca-logo" src="./favicon.svg" alt="" />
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
          <img className="marca-logo" src="./favicon.svg" alt="" />
          <span className="marca-texto">Z's Performance</span>
        </Link>
        <div className="topo-espaco" />
        <MenuPerfil />
      </header>

      <main className="conteudo">
        <Outlet />
      </main>
      <GuardaSaida />

      <nav className={`nav-baixo itens-${AREAS.length}`}>
        {AREAS.map(({ para, nome, Icone, cor }) => (
          <NavLink key={para} to={para} end={para === '/'} className={({ isActive }) => `nav-baixo-item cor-${cor} ${ativo(para, pathname, isActive) ? 'active' : ''}`}>
            <Icone /> <span>{nome}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
