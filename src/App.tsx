import { createHashRouter, Navigate, Route, RouterProvider, Routes, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { AuthProvider, useAuth } from './lib/auth'
import { configurado } from './lib/supabase'
import Layout from './componentes/Layout'
import { Carregando } from './componentes/Comuns'
import Entrar from './paginas/Entrar'
import NovaPalavraPasse from './paginas/NovaPalavraPasse'
import Inicio from './paginas/Inicio'
import Agility from './paginas/Agility'
import AgilityExercicios from './paginas/AgilityExercicios'
import CaoForm from './paginas/CaoForm'
import CaoPerfil from './paginas/CaoPerfil'
import Objetivos from './paginas/Objetivos'
import Definicoes from './paginas/Definicoes'
import Diario from './paginas/Diario'
import FitnessDiario from './paginas/FitnessDiario'
import TreinoForm from './paginas/TreinoForm'
import Competicoes from './paginas/Competicoes'
import NovaProva from './paginas/NovaProva'
import ProvaEvento from './paginas/ProvaEvento'
import Epoca from './paginas/Epoca'
import EpocaForm from './paginas/EpocaForm'
import Fitness from './paginas/Fitness'
import FitnessForm from './paginas/FitnessForm'
import FitnessPrograma from './paginas/FitnessPrograma'
import FitnessExercicios from './paginas/FitnessExercicios'
import FitnessExercicio from './paginas/FitnessExercicio'
import FitnessPlataformas from './paginas/FitnessPlataformas'
import GridsTreinos from './paginas/GridsTreinos'
import GridsTreinoForm from './paginas/GridsTreinoForm'
import GridExercicio from './paginas/GridExercicio'
import GridsFichas from './paginas/GridsFichas'
import Evolucao from './paginas/Evolucao'
import RegrasCampeonato from './paginas/RegrasCampeonato'
import Calendario from './paginas/Calendario'
import SaudeForm from './paginas/SaudeForm'
import Exportar from './paginas/Exportar'
import Barf from './paginas/Barf'
import BarfCompra from './paginas/BarfCompra'
import KitProva from './paginas/KitProva'
import DiaProva from './paginas/DiaProva'

// Um formulário novo de cada vez que muda o cão, o dia ou o estado pedido
function NovoTreino() {
  const { search } = useLocation()
  return <TreinoForm key={search} />
}
function NovaSessaoFitness() {
  const { search } = useLocation()
  return <FitnessForm key={search} />
}
function SaudeChave() {
  const { pathname } = useLocation()
  return <SaudeForm key={pathname} />
}
function NovoGrids() {
  const { search } = useLocation()
  return <GridsTreinoForm key={search} />
}
function NovaCompeticao() {
  const { search } = useLocation()
  return <NovaProva key={search} />
}

function Rotas() {
  const { sessao, aCarregar, emRecuperacao } = useAuth()
  if (!configurado) return <div className="ecra-entrada"><div className="entrada-cartao"><h2>Falta ligar ao Supabase</h2><p>Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY.</p></div></div>
  if (aCarregar) return <div className="ecra-entrada"><Carregando /></div>
  if (!sessao) return <Entrar />
  if (emRecuperacao) return <NovaPalavraPasse />
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Inicio />} />
        <Route path="agility" element={<Agility />} />
        <Route path="agility/novo" element={<CaoForm />} />
        <Route path="agility/exercicios" element={<AgilityExercicios />} />
        <Route path="agility/diario" element={<Diario />} />
        <Route path="agility/treino/novo" element={<NovoTreino />} />
        <Route path="agility/treino/:tid" element={<TreinoForm />} />
        <Route path="provas" element={<Competicoes />} />
        <Route path="provas/nova" element={<NovaCompeticao />} />
        <Route path="provas/kit" element={<KitProva />} />
        <Route path="provas/dia" element={<DiaProva />} />
        <Route path="provas/prova/:chave" element={<ProvaEvento />} />
        <Route path="agility/competicoes" element={<Navigate to="/provas" replace />} />
        <Route path="agility/grids" element={<GridsTreinos />} />
        <Route path="agility/grids/fichas" element={<GridsFichas />} />
        <Route path="agility/grids/novo" element={<NovoGrids />} />
        <Route path="agility/grids/treino/:id" element={<GridsTreinoForm />} />
        <Route path="agility/grid/:id" element={<GridExercicio />} />
        <Route path="provas/epoca/nova" element={<EpocaForm />} />
        <Route path="provas/epoca/:id" element={<Epoca />} />
        <Route path="provas/epoca/:id/editar" element={<EpocaForm />} />
        <Route path="agility/:id/saude/novo" element={<SaudeChave />} />
        <Route path="agility/:id/saude/:rid" element={<SaudeChave />} />
        <Route path="agility/:id/semana" element={<SemanaParaCalendario />} />
        <Route path="agility/:id" element={<CaoPerfil />} />
        <Route path="agility/:id/editar" element={<CaoForm />} />
        <Route path="fitness" element={<Fitness />} />
        <Route path="fitness/diario" element={<FitnessDiario />} />
        <Route path="fitness/sessao/nova" element={<NovaSessaoFitness />} />
        <Route path="fitness/sessao/:sid" element={<FitnessForm />} />
        <Route path="fitness/programa" element={<FitnessPrograma />} />
        <Route path="fitness/exercicios" element={<FitnessExercicios />} />
        <Route path="fitness/plataformas" element={<FitnessPlataformas />} />
        <Route path="fitness/exercicio/:id" element={<FitnessExercicio />} />
        <Route path="calendario" element={<Calendario />} />
        <Route path="evolucao" element={<Evolucao />} />
        <Route path="evolucao/regras" element={<RegrasCampeonato />} />
        <Route path="objetivos" element={<Objetivos />} />
        <Route path="definicoes" element={<Definicoes />} />
        <Route path="barf" element={<Barf />} />
        <Route path="barf/compra/:id" element={<BarfCompra />} />
        <Route path="exportar" element={<Exportar />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

// Criado só ao abrir (o main.tsx acerta antes o endereço para a A Team). Este tipo de router deixa perguntar antes de sair.
let router: ReturnType<typeof createHashRouter> | null = null
const oRouter = () => (router ??= createHashRouter([{ path: '*', element: <Rotas /> }]))

export default function App() {
  return (
    <AuthProvider>
      <RouterProvider router={oRouter()} />
    </AuthProvider>
  )
}

/** A antiga "Semana do cão" passou a ser o Calendário já filtrado para esse cão. */
function SemanaParaCalendario() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const s = params.get('s')
  return <Navigate to={`/calendario?cao=${id}${s ? `&d=${s}` : ''}`} replace />
}
