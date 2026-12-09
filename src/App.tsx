import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './lib/auth'
import { configurado } from './lib/supabase'
import Layout from './componentes/Layout'
import { Carregando } from './componentes/Comuns'
import Entrar from './paginas/Entrar'
import NovaPalavraPasse from './paginas/NovaPalavraPasse'
import Inicio from './paginas/Inicio'
import Agility from './paginas/Agility'
import CaoForm from './paginas/CaoForm'
import CaoPerfil from './paginas/CaoPerfil'
import Objetivos from './paginas/Objetivos'
import Definicoes from './paginas/Definicoes'
import SemanaCao from './paginas/SemanaCao'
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
import Grids from './paginas/Grids'
import GridExercicio from './paginas/GridExercicio'
import Evolucao from './paginas/Evolucao'
import Calendario from './paginas/Calendario'
import { SaudeFormMaquete } from './componentes/SaudeMaquete'
import { GridsFormMaquete, GridsPaginaMaquete } from './componentes/GridsMaquete'

// Um formulário novo de cada vez que muda o cão, o dia ou o estado pedido
function NovoTreino() {
  const { search } = useLocation()
  return <TreinoForm key={search} />
}
function NovaSessaoFitness() {
  const { search } = useLocation()
  return <FitnessForm key={search} />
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
        <Route path="agility/diario" element={<Diario />} />
        <Route path="agility/treino/novo" element={<NovoTreino />} />
        <Route path="agility/treino/:tid" element={<TreinoForm />} />
        <Route path="agility/competicoes" element={<Competicoes />} />
        <Route path="agility/competicao/nova" element={<NovaCompeticao />} />
        <Route path="agility/prova/:chave" element={<ProvaEvento />} />
        <Route path="agility/grids" element={<GridsPaginaMaquete />} />
        <Route path="agility/grids/novo" element={<GridsFormMaquete />} />
        <Route path="agility/grids/biblioteca" element={<Grids />} />
        <Route path="agility/grid/:id" element={<GridExercicio />} />
        <Route path="agility/epoca/nova" element={<EpocaForm />} />
        <Route path="agility/epoca/:id" element={<Epoca />} />
        <Route path="agility/epoca/:id/editar" element={<EpocaForm />} />
        <Route path="provas" element={<Competicoes />} />
        <Route path="agility/:id/saude/novo" element={<SaudeFormMaquete />} />
        <Route path="agility/:id/semana" element={<SemanaCao />} />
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
        <Route path="objetivos" element={<Objetivos />} />
        <Route path="definicoes" element={<Definicoes />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <HashRouter>
        <Rotas />
      </HashRouter>
    </AuthProvider>
  )
}
