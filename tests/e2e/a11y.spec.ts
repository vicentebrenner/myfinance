import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { startDemo } from './helpers';

const PAGES = [
  'inicio',
  'lancamentos',
  'caixinhas',
  'historico',
  'fechamento',
  'proximos-meses',
  'assinaturas',
  'cartoes',
  'planejamento',
  'fixos',
  'receitas',
  'orcamento',
  'configuracoes',
  'configuracoes/categorias',
];

async function axe(page: Page) {
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .options({ rules: { 'label-content-name-mismatch': { enabled: true } } })
    .analyze();
  return result.violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
  );
}

for (const scheme of ['light', 'dark'] as const) {
  test(`every app page passes axe in the ${scheme} theme`, async ({ page }) => {
    // Passa por todas as páginas num teste só.
    test.slow();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await startDemo(page);
    if (scheme === 'dark') {
      await page.goto('./configuracoes');
      await page.getByRole('button', { name: 'Escuro' }).click();
      await expect(page.locator('html')).toHaveClass(/dark/);
      await page.waitForLoadState('networkidle');
    }
    for (const path of PAGES) {
      await page.goto(`./${path}`);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      await page.waitForLoadState('networkidle');
      expect(await axe(page), path).toEqual([]);
    }
    await page.getByRole('button', { name: 'Lançar' }).first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    expect(await axe(page), 'launch dialog').toEqual([]);
  });
}

test('demo and navigation targets are at least 44 px tall', async ({ page }) => {
  await startDemo(page);
  const targets = [page.getByRole('button', { name: 'Lançar' }).first()];
  for (const link of await page
    .getByRole('navigation', { name: 'Principal' })
    .getByRole('link')
    .all()) {
    if (await link.isVisible()) targets.push(link);
  }
  for (const target of targets) {
    const box = await target.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  }
});
