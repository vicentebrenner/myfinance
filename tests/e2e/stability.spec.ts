import { expect, test, type Page } from '@playwright/test';
import { startDemo } from './helpers';

const API = '**://localhost:54321/**';

/** O envio chega ao banco, mas a resposta se perde no caminho. Só na primeira vez. */
async function loseFirstAnswer(page: Page, path: RegExp) {
  let lost = false;
  await page.route(API, async (route) => {
    const request = route.request();
    if (lost || request.method() !== 'POST' || !path.test(request.url())) return route.fallback();
    lost = true;
    await route.fetch();
    return route.abort();
  });
}

async function openImport(page: Page, lines: string[]) {
  await page.goto('./lancamentos?importar');
  const dialog = page.getByRole('dialog', { name: 'Importar planilha' });
  await dialog
    .getByLabel('Arquivo da planilha')
    .setInputFiles({ name: 'a.csv', mimeType: 'text/csv', buffer: Buffer.from(lines.join('\n')) });
  return dialog;
}

async function tryTwice(page: Page, dialog: ReturnType<Page['getByRole']>) {
  const send = dialog.getByRole('button', { name: 'Importar', exact: true });
  await send.click();
  await expect(dialog.getByText('Sem conexão. Tente de novo.')).toBeVisible();
  await send.click();
  await expect(dialog.getByText(/^Importação concluída/)).toBeVisible();
}

const day = new Date().toISOString().slice(0, 8) + '01';

test('importing again after a lost answer does not repeat the transactions', async ({ page }) => {
  await startDemo(page);
  await loseFirstAnswer(page, /\/transactions/);
  await tryTwice(
    page,
    await openImport(page, ['Data;Descrição;Categoria;Valor', `${day};Queda;Mercado;-81,00`]),
  );
  await page.goto('./lancamentos');
  await expect(page.getByRole('button', { name: /Queda/ })).toHaveCount(1);

  // Apagar e desfazer mantém a linha na importação, que ainda pode ser desfeita.
  await page.getByRole('button', { name: /Queda/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Apagar', exact: true }).click();
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(page.getByRole('button', { name: /Queda/ })).toHaveCount(1);
  await page.goto('./configuracoes');
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(page.getByText('Importação desfeita.')).toBeVisible();
  await page.goto('./lancamentos');
  await expect(page.getByText('Supermercado').first()).toBeVisible();
  await expect(page.getByRole('button', { name: /Queda/ })).toHaveCount(0);
});

test('nor the fixed expenses', async ({ page }) => {
  await startDemo(page);
  await loseFirstAnswer(page, /create_recurring_item/);
  await tryTwice(
    page,
    await openImport(page, ['Gastos fixos;Categoria;Valor mensal;Dia', 'Academia;Saúde;99,00;5']),
  );
  await page.goto('./fixos');
  await expect(page.getByText('Academia', { exact: true })).toHaveCount(1);
});

test('asks for the category when the one in the file is archived', async ({ page }) => {
  await startDemo(page);
  await page.goto('./configuracoes/categorias');
  await page.getByRole('button', { name: 'Arquivar Saúde' }).click();
  await expect(page.getByText('Arquivadas (1)')).toBeVisible();
  const dialog = await openImport(page, [
    'Data;Descrição;Categoria;Valor',
    `${day};Consulta;Saúde;-81,00`,
  ]);
  await expect(dialog.getByText('Qual é a categoria?')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Importar', exact: true })).toBeDisabled();
});

test('going back closes the window and stays on the page', async ({ page }) => {
  await startDemo(page);
  await page.getByRole('link', { name: 'Lançamentos' }).locator('visible=true').first().click();
  await expect(page).toHaveURL(/lancamentos$/);
  await page.getByRole('button', { name: 'Lançar' }).locator('visible=true').first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page).toHaveURL(/lancamentos$/);
  await page.goBack();
  await expect(page).toHaveURL(/inicio$/);
});

test('each page has its own title', async ({ page }) => {
  await page.goto('./termos');
  await expect(page).toHaveTitle('Termos de Uso · MyFinance');
  await page.goto('./');
  await expect(page).toHaveTitle('MyFinance: controle de gastos e orçamento do mês');
  await startDemo(page);
  await expect(page).toHaveTitle('Início · MyFinance');
  await page.goto('./cartoes');
  await expect(page).toHaveTitle('Cartões · MyFinance');
});

test('the screen does not jump while it loads on a phone', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'só o Chromium mede o deslocamento');
  await page.setViewportSize({ width: 412, height: 823 });
  await startDemo(page);
  await page.addInitScript(() => {
    const seen = window as unknown as { shift: number };
    seen.shift = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) seen.shift += (e as unknown as { value: number }).value;
    }).observe({ type: 'layout-shift', buffered: true });
  });
  // Rede de celular: cada resposta chega num momento.
  let n = 0;
  await page.route(API, async (route) => {
    await new Promise((done) => setTimeout(done, 200 + (n++ % 5) * 150));
    await route.fallback();
  });
  for (const path of ['inicio', 'lancamentos']) {
    await page.goto(`./${path}`);
    await page.waitForLoadState('networkidle');
    const shift = await page.evaluate(() => (window as unknown as { shift: number }).shift);
    expect.soft(shift, path).toBeLessThan(0.1);
  }
});

test('a failed save shows the error even with the form scrolled down', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 600 });
  await startDemo(page);
  await page.goto('./lancamentos');
  await page.getByRole('button', { name: 'Lançar', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Novo lançamento' });
  await dialog.getByLabel('Valor').fill('55');
  await dialog.getByText('Mercado', { exact: true }).click();
  await dialog.getByLabel('Descrição (opcional)').fill('Sem rede');
  await page.route(API, (route) => route.abort());
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog.getByText('Sem conexão. Tente de novo.')).toBeInViewport();
});
