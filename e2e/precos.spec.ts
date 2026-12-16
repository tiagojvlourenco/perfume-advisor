import { expect, test, type Page } from '@playwright/test'
import { catalogoComPrecos } from '../core/precos/testes/exemplo'

// Catálogo de EXEMPLO com preços fictícios, servido no lugar do real.
test.use({ serviceWorkers: 'block' })
test.beforeEach(async ({ page }) => {
  await page.route('**/dados/catalogo.json', (rota) => rota.fulfill({ json: catalogoComPrecos(new Date()) }))
})

async function semDeslocamentoHorizontal(page: Page) {
  const [largura, visivel] = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.clientWidth,
  ])
  expect(largura).toBeLessThanOrEqual(visivel)
}

test('a ficha mostra o estado e a data de cada preço', async ({ page }) => {
  await page.goto('#/perfume/dior-sauvage-edp')
  const precos = page.getByRole('region', { name: 'Preços' })
  await expect(precos.getByText(/^Atualizado · /).first()).toBeVisible()
  await expect(precos.getByText(/^Erro na consulta · /).first()).toBeVisible()
  await expect(precos.getByText(/^Melhor preço/).first()).toBeVisible()
})

test('Comparar mostra o melhor preço de cada tamanho', async ({ page }) => {
  await page.goto('#/comparar')
  const lista = page.getByRole('list', { name: 'Melhores preços' })
  await expect(lista.getByRole('listitem').first()).toContainText('75,00')
  await lista.getByRole('link').first().click()
  await expect(page.getByRole('heading', { level: 1, name: 'Sauvage' })).toBeVisible()
})

test('os preços não deslocam na horizontal', async ({ page }) => {
  await page.goto('#/perfume/dior-sauvage-edp')
  await expect(page.getByRole('region', { name: 'Preços' }).getByText(/^Melhor preço/).first()).toBeVisible()
  await semDeslocamentoHorizontal(page)
  await page.goto('#/comparar')
  await expect(page.getByRole('list', { name: 'Melhores preços' })).toBeVisible()
  await semDeslocamentoHorizontal(page)
})

test('Definições → Gestão mostra as lojas e o estado da recolha', async ({ page }) => {
  await page.goto('#/definicoes')
  await page.getByRole('link', { name: 'Gestão da recolha de preços' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Gestão' })).toBeVisible()
  const lojas = page.getByRole('list', { name: 'Lojas' })
  await expect(lojas.getByRole('listitem')).toHaveCount(5)
  await expect(lojas.getByRole('listitem').filter({ hasText: 'Loja D' })).toContainText('Em pausa até')
  await expect(page.getByRole('button', { name: 'Atualizar agora' })).toBeDisabled()
  await semDeslocamentoHorizontal(page)
})
