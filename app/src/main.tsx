import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'
import './estilos.css'
import { criarRouter } from './rotas'
import { iniciarTema } from './tema'

iniciarTema()

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <RouterProvider router={criarRouter()} />
  </StrictMode>,
)
