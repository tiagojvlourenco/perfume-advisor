import { expect, test } from '@playwright/test'

test('sem ligação, a app abre com os últimos dados e a data deles', async ({ page, context }) => {
  test.skip(test.info().project.name !== 'chromium', 'o modo offline é testado uma vez, no Chromium')
  await page.goto('#/explorar')
  await expect(page.getByRole('heading', { level: 1, name: 'Explorar' })).toBeVisible()
  // Na primeira visita o Service Worker instala-se; espera que controle a página.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.reload()
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true)

  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('link', { name: 'Perfume Advisor' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 1, name: 'Explorar' })).toBeVisible()
  await expect(page.getByRole('status')).toContainText('Sem ligação — dados de')
})
