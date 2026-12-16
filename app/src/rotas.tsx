import { createHashRouter, type RouteObject } from 'react-router'
import { Estrutura } from './componentes/Estrutura'
import Colecao from './ecras/Colecao'
import Comparar from './ecras/Comparar'
import Consultor from './ecras/Consultor'
import Definicoes from './ecras/Definicoes'
import Explorar from './ecras/Explorar'
import Favoritos from './ecras/Favoritos'
import Ficha from './ecras/Ficha'
import Gestao from './ecras/Gestao'
import Inicio from './ecras/Inicio'
import NaoEncontrado from './ecras/NaoEncontrado'

export const rotas: RouteObject[] = [
  {
    element: <Estrutura />,
    children: [
      { index: true, element: <Inicio /> },
      { path: 'explorar', element: <Explorar /> },
      { path: 'perfume/:id', element: <Ficha /> },
      { path: 'comparar', element: <Comparar /> },
      { path: 'favoritos', element: <Favoritos /> },
      { path: 'colecao', element: <Colecao /> },
      { path: 'consultor', element: <Consultor /> },
      { path: 'definicoes', element: <Definicoes /> },
      { path: 'gestao', element: <Gestao /> },
      { path: '*', element: <NaoEncontrado /> },
    ],
  },
]

/** Rotas por hash (`#/explorar`): funcionam no GitHub Pages e sem rede, sem configurar o servidor. */
export function criarRouter() {
  return createHashRouter(rotas)
}
