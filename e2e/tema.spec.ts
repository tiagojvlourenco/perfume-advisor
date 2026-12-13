import { expect, test } from '@playwright/test'

test.use({ colorScheme: 'dark' })

test('em «Automático» segue o modo escuro do sistema', async ({ page }) => {
  await page.goto('./')
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'escuro')
})

test('em «Automático» acompanha a mudança do sistema em tempo real', async ({ page }) => {
  await page.goto('./')
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'escuro')
  await page.emulateMedia({ colorScheme: 'light' })
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'claro')
})

test('a escolha «Claro» persiste ao recarregar, sem clarão do tema errado', async ({ page }) => {
  await page.goto('#/definicoes')
  await page.locator('label', { hasText: 'Claro' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'claro')

  // Regista o tema no primeiro DOMContentLoaded, antes de a app React arrancar.
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      ;(window as unknown as { temaInicial?: string }).temaInicial = document.documentElement.dataset.tema
    })
  })
  await page.reload()
  expect(await page.evaluate(() => (window as unknown as { temaInicial?: string }).temaInicial)).toBe('claro')
  await expect(page.getByRole('radio', { name: 'Claro' })).toBeChecked()
})
