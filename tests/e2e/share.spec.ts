import { expect, test } from '@playwright/test';
import { signUpConfirmed } from './helpers';

test.skip(({ browserName }) => browserName !== 'chromium', 'só o Chromium recebe arquivos');

test('a file shared by another app opens in the import screen, once', async ({ page }) => {
  // O navegador de teste não instala o app.
  await page.addInitScript(() => {
    const real = window.matchMedia.bind(window);
    window.matchMedia = (query) =>
      query === '(display-mode: standalone)' ? ({ matches: true } as MediaQueryList) : real(query);
  });
  await signUpConfirmed(page);
  await page.evaluate(async () => navigator.serviceWorker.ready);
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);

  await page.evaluate(() => {
    const form = document.createElement('form');
    form.method = 'POST';
    form.action = '/myfinance/compartilhar';
    form.enctype = 'multipart/form-data';
    const input = document.createElement('input');
    input.type = 'file';
    input.name = 'file';
    const files = new DataTransfer();
    files.items.add(new File(['Data;Descrição;Valor\n05/12/2026;Uber;-20,00\n'], 'extrato.csv'));
    input.files = files.files;
    form.append(input);
    document.body.append(form);
    form.submit();
  });
  await expect(page).toHaveURL(/\/lancamentos\?importar/);
  const dialog = page.getByRole('dialog', { name: 'Importar planilha' });
  await expect(dialog.getByText('Gastos: 1 · Entradas: 0')).toBeVisible();

  await page.reload();
  await expect(dialog.getByText('Escolha ou arraste o arquivo')).toBeVisible();
  await dialog.getByRole('button', { name: 'Fechar' }).click();
  await expect(page).toHaveURL(/\/lancamentos$/);
});
