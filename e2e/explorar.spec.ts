import { expect, test, type Page } from '@playwright/test'
import { catalogoExemplo } from '../core/catalogo/testes/exemplo'

// Catálogo de EXEMPLO servido no lugar do real, para os testes não dependerem dos dados publicados.
test.use({ serviceWorkers: 'block' })
test.beforeEach(async ({ page }) => {
  await page.route('**/dados/catalogo.json', (rota) => rota.fulfill({ json: catalogoExemplo() }))
})

const cartoes = (page: Page) => page.getByRole('list', { name: 'Perfumes' }).getByRole('link')

async function semDeslocamentoHorizontal(page: Page) {
  const [largura, visivel] = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.clientWidth,
  ])
  expect(largura).toBeLessThanOrEqual(visivel)
}

test('pesquisa, abre a ficha e volta com a pesquisa intacta', async ({ page }) => {
  await page.goto('#/explorar')
  await page.getByRole('searchbox', { name: 'Pesquisar' }).fill('sovage')
  await expect(page.getByText('3 perfumes')).toBeVisible()
  await cartoes(page).filter({ hasText: 'Eau de Parfum' }).first().click()
  await expect(page.getByRole('heading', { level: 1, name: 'Sauvage' })).toBeVisible()
  await page.getByRole('button', { name: 'Voltar' }).click()
  await expect(page.getByRole('searchbox', { name: 'Pesquisar' })).toHaveValue('sovage')
  await expect(page.getByText('3 perfumes')).toBeVisible()
})

test('combina filtros', async ({ page }) => {
  await page.goto('#/explorar')
  await page.getByRole('button', { name: 'Filtros' }).click()
  const folha = page.getByRole('dialog', { name: 'Filtros' })
  await folha.getByText('Masculino', { exact: false }).first().click()
  await folha.getByText(/^Dior/).click()
  await folha.getByRole('button', { name: 'Fechar' }).click()
  await expect(page.getByText('2 perfumes')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Filtros · 2' })).toBeVisible()
})

test('a pesquisa do Início leva a Explorar', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('searchbox', { name: 'Pesquisar perfumes' }).fill('bleu')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'Explorar' })).toBeVisible()
  await expect(cartoes(page)).toHaveCount(1)
})

test('Explorar e a ficha não deslocam na horizontal', async ({ page }) => {
  await page.goto('#/explorar')
  await expect(cartoes(page).first()).toBeVisible()
  await semDeslocamentoHorizontal(page)
  await page.goto('#/perfume/chanel-bleu-de-chanel-edp')
  await expect(page.getByRole('heading', { level: 1, name: 'Bleu de Chanel' })).toBeVisible()
  await semDeslocamentoHorizontal(page)
})
