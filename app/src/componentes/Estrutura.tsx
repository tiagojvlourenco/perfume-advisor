import { Link, NavLink, Outlet, ScrollRestoration, useMatch } from 'react-router'
import { SECOES, type Secao } from '../navegacao'
import { AvisoNovaVersao } from './AvisoNovaVersao'
import { FaixaLigacao } from './FaixaLigacao'
import { Icone } from './Icones'

const margens = 'pl-[max(1.25rem,env(safe-area-inset-left))] pr-[max(1.25rem,env(safe-area-inset-right))]'

export function Estrutura() {
  return (
    <div className="min-h-dvh">
      <header
        className={`sticky top-0 z-30 border-b border-linha bg-fundo/85 pt-[env(safe-area-inset-top)] backdrop-blur-md ${margens}`}
      >
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4">
          <Link to="/" className="font-titulo text-2xl font-semibold tracking-wide">
            Perfume Advisor
          </Link>
          <div className="flex items-center gap-1">
            <NavLink
              to="/consultor"
              className="rounded-full border border-linha px-3.5 py-1.5 text-sm transition-colors duration-200 hover:border-dourado aria-[current=page]:border-dourado aria-[current=page]:text-dourado"
            >
              <span aria-hidden="true" className="text-dourado">
                ✦
              </span>{' '}
              Consultor
            </NavLink>
            <NavLink
              to="/definicoes"
              aria-label="Definições"
              className="rounded-full p-2 text-texto-suave transition-colors duration-200 hover:text-texto aria-[current=page]:text-texto"
            >
              <Icone nome="definicoes" />
            </NavLink>
          </div>
        </div>
      </header>

      <div className={margens}>
        <div className="mx-auto flex max-w-6xl">
          <nav
            aria-label="Secções principais"
            className="fixed inset-x-0 bottom-0 z-30 border-t border-linha bg-fundo/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:sticky md:top-[calc(3.5rem+env(safe-area-inset-top))] md:h-fit md:w-52 md:shrink-0 md:border-0 md:bg-transparent md:pt-8 md:pb-0 md:backdrop-blur-none"
          >
            <ul className="flex md:-ml-3 md:flex-col md:gap-1">
              {SECOES.map((secao) => (
                <li key={secao.rota} className="flex-1 md:flex-none">
                  <ItemNavegacao secao={secao} />
                </li>
              ))}
            </ul>
          </nav>

          <main
            className="min-w-0 flex-1 pt-8 pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-16 md:pl-10"
          >
            <FaixaLigacao />
            <Outlet />
          </main>
        </div>
      </div>
      <AvisoNovaVersao />
      <ScrollRestoration />
    </div>
  )
}

function ItemNavegacao({ secao }: { secao: Secao }) {
  const ativa = useMatch({ path: secao.rota, end: secao.rota === '/' })
  const tambem = useMatch(secao.tambem ?? '/__nenhuma__')
  return (
    <Link
      to={secao.rota}
      aria-current={ativa || tambem ? 'page' : undefined}
      className="flex flex-col items-center gap-0.5 py-2 text-texto-suave transition-colors duration-200 hover:text-texto aria-[current=page]:text-texto md:flex-row md:gap-3 md:rounded-xl md:px-3 md:py-2.5 md:aria-[current=page]:bg-areia"
    >
      <Icone nome={secao.icone} className="size-6 md:size-5" />
      <span className="text-[11px] tracking-wide md:text-[15px] md:tracking-normal">{secao.rotulo}</span>
    </Link>
  )
}
