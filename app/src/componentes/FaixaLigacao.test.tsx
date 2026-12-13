// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { ResultadoCarga } from '../dados/repositorio'
import { ProvedorCatalogo } from '../dados/ContextoCatalogo'
import { catalogoVazio } from '../testes/catalogo'
import { FaixaLigacao } from './FaixaLigacao'

const OBTIDO = '2026-12-13T09:12:00.000Z' // 09:12 em Lisboa (inverno)

async function mostrar(resultado: ResultadoCarga) {
  render(
    <ProvedorCatalogo carregar={async () => resultado}>
      <FaixaLigacao />
      <p>pronto</p>
    </ProvedorCatalogo>,
  )
  await screen.findByText('pronto')
  // deixa o efeito de carregamento terminar
  await new Promise((r) => setTimeout(r, 0))
}

describe('FaixaLigacao', () => {
  it('avisa que está sem ligação e mostra a data dos dados', async () => {
    await mostrar({ origem: 'copia', motivo: 'sem_ligacao', catalogo: catalogoVazio(), obtidoEm: OBTIDO })
    expect(screen.getByRole('status')).toHaveTextContent('Sem ligação — dados de 13/12 às 09:12')
  })

  it('avisa quando os dados publicados não puderam ser usados', async () => {
    await mostrar({ origem: 'copia', motivo: 'dados_invalidos', catalogo: catalogoVazio(), obtidoEm: OBTIDO })
    expect(screen.getByRole('status')).toHaveTextContent(
      'Não foi possível atualizar os dados — a mostrar os de 13/12 às 09:12',
    )
  })

  it('explica a primeira abertura sem ligação', async () => {
    await mostrar({ origem: 'nenhuma', motivo: 'sem_ligacao' })
    expect(screen.getByRole('status')).toHaveTextContent(
      'Ainda não há dados guardados neste aparelho. Liga-te à internet para os obter.',
    )
  })

  it('explica quando não há cópia e os dados publicados são inválidos', async () => {
    await mostrar({ origem: 'nenhuma', motivo: 'dados_invalidos' })
    expect(screen.getByRole('status')).toHaveTextContent(
      'Não foi possível carregar os dados. Tenta novamente mais tarde.',
    )
  })

  it('não mostra nada com dados acabados de obter', async () => {
    await mostrar({ origem: 'rede', catalogo: catalogoVazio(), obtidoEm: OBTIDO })
    expect(screen.queryByRole('status')).toBeNull()
  })
})
