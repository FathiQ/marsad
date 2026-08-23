import { test } from '@playwright/test'

import { mockDemo } from './demo-cluster'

/**
 * The README's screenshots, regenerated rather than hand-captured.
 *
 * Excluded from the smoke run and driven by `make screenshots`, so the pictures
 * in the docs can be reproduced from a command instead of remembered as a
 * ritual. They render the example cluster — what somebody gets from
 * `kubectl apply -f examples/` — so a reader recognises what they are looking
 * at rather than seeing a cluster that exists nowhere.
 */
// Relative to web/, which is Playwright's working directory — the docs live
// at the repo root.
const SHOTS = '../docs/screenshots'

test.use({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' })

test('graph-workload @docs', async ({ page }) => {
  await mockDemo(page, 'workload')
  await page.goto('/')
  // The level switch has to agree with what is drawn, or the picture teaches a
  // reader that the control does not do anything.
  await page.locator('body').press('w')
  await page.waitForFunction(() => document.fonts.status === 'loaded')
  await page.waitForTimeout(3500)
  await page.screenshot({ path: `${SHOTS}/graph-workload.png` })
})

test('graph-namespace @docs', async ({ page }) => {
  await mockDemo(page, 'namespace')
  await page.goto('/')
  await page.waitForFunction(() => document.fonts.status === 'loaded')
  await page.waitForTimeout(3500)
  await page.screenshot({ path: `${SHOTS}/graph-namespace.png` })
})

test('inspector @docs', async ({ page }) => {
  // A workload with rules and the policies behind them — not a namespace with
  // two rows, which is what this used to show.
  await mockDemo(page, 'workload')
  await page.goto('/')
  await page.locator('body').press('w')
  await page.locator('body').press('/')
  await page.getByPlaceholder(/Search workloads/).fill('api')
  await page.getByRole('option', { name: /^api/ }).first().click()
  await page.waitForTimeout(2000)
  await page.screenshot({ path: `${SHOTS}/inspector.png` })
})

test('simulate @docs', async ({ page }) => {
  // Denied, by a named rule, with what the destination does accept — not
  // "allowed by default" on both halves, which demonstrated nothing.
  await mockDemo(page, 'workload')
  await page.goto('/')
  await page.locator('body').press('w')
  await page.locator('body').press('s')

  const dialog = page.getByRole('dialog', { name: /Would this connection be allowed/ })
  await dialog.locator('#sim-from').fill('worker')
  await dialog.locator('#sim-from').press('ArrowDown')
  await dialog.locator('#sim-from').press('Enter')
  await dialog.locator('#sim-to').fill('db')
  await dialog.locator('#sim-to').press('ArrowDown')
  await dialog.locator('#sim-to').press('Enter')
  await dialog.locator('#sim-port').fill('5432')
  await dialog.getByRole('button', { name: 'Check' }).click()
  await page.waitForTimeout(1800)
  await page.screenshot({ path: `${SHOTS}/simulate.png` })
})

test('search @docs', async ({ page }) => {
  await mockDemo(page, 'workload')
  await page.goto('/')
  await page.locator('body').press('/')
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${SHOTS}/search.png` })
})
