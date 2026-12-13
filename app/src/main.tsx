import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'
import './estilos.css'
import { ProvedorCatalogo } from './dados/ContextoCatalogo'
import { criarRouter } from './rotas'
import { iniciarTema } from './tema'

iniciarTema()

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <ProvedorCatalogo>
      <RouterProvider router={criarRouter()} />
    </ProvedorCatalogo>
  </StrictMode>,
)
