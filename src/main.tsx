import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// Ao abrir a app (separador novo), começa sempre na A Team.
// Um simples recarregar (F5) no mesmo separador mantém a página.
if (!sessionStorage.getItem('zs-aberta')) {
  sessionStorage.setItem('zs-aberta', '1')
  if (window.location.hash && window.location.hash !== '#/') window.location.hash = '#/'
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
