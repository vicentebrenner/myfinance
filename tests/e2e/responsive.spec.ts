import { expect, test, type Page } from '@playwright/test';
import { startDemo } from './helpers';

const APP = [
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
  'orcamento',
  'configuracoes',
  'configuracoes/categorias',
];
const PUBLIC = ['', 'entrar', 'criar-conta', 'privacidade', 'excluir-conta'];

async function fits(page: Page, path: string) {
  await page.goto(`./${path}`);
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
  await page.waitForLoadState('networkidle');
  // Cada aparelho usa a sua fonte: confere com uma das mais largas.
  await page.addStyleTag({ content: '* { font-family: Verdana, "DejaVu Sans" !important }' });
  const size = await page.evaluate(() => ({
    extra: document.documentElement.scrollWidth - window.innerWidth,
    header: document.querySelector('header')!.offsetHeight,
  }));
  expect.soft(size.extra, `${path} width`).toBeLessThanOrEqual(0);
  // Uma linha só: o topo fica fixo e não pode comer a tela.
  expect.soft(size.header, `${path} header`).toBeLessThanOrEqual(70);
}

for (const width of [320, 360]) {
  test(`every page fits a ${width} px phone with a one-line header`, async ({ page }) => {
    // São muitas páginas: com a máquina ocupada, 30 s não bastam.
    test.slow();
    await page.setViewportSize({ width, height: 640 });
    for (const path of PUBLIC) await fits(page, path);
    await startDemo(page);
    for (const path of APP) await fits(page, path);
  });
}
