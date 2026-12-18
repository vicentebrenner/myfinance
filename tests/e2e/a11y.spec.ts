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
  'notificacoes',
  'fixos',
  'receitas',
  'orcamento',
  'mais',
  'mais/categorias',
];

async function axe(page: Page) {
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  return result.violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
  );
}

for (const scheme of ['light', 'dark'] as const) {
  test(`every app page passes axe in the ${scheme} theme`, async ({ page }) => {
    await startDemo(page);
    if (scheme === 'dark') {
      await page.goto('./mais');
      await page.getByRole('button', { name: 'Escuro' }).click();
      await expect(page.getByText('Tema salvo.')).toBeVisible();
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

test('demo banner and navigation targets are at least 44 px tall', async ({ page }) => {
  await startDemo(page);
  const targets = [
    page.getByRole('button', { name: 'Criar minha conta' }),
    page.getByRole('button', { name: 'Lançar' }).first(),
  ];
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
