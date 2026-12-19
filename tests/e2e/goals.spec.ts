import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { signUpConfirmed, startDemo } from './helpers';

async function move(page: Page, kind: 'Guardar' | 'Resgatar', amount: string) {
  await page.getByRole('button', { name: kind, exact: true }).click();
  const dialog = page.getByRole('dialog', { name: kind });
  await dialog.getByLabel('Valor').fill(amount);
  await dialog.getByRole('button', { name: kind }).click();
  return dialog;
}

test('goal: save, withdraw, never negative, undo and close', async ({ page }) => {
  await page.route('https://brasilapi.com.br/**', (route) =>
    route.fulfill({
      json: [
        { nome: 'CDI', valor: 10 },
        { nome: 'IPCA', valor: 4.5 },
      ],
    }),
  );
  await signUpConfirmed(page);
  await page.getByRole('link', { name: 'Caixinhas' }).first().click();
  await expect(page.getByText('Nenhuma caixinha aberta.')).toBeVisible();

  await page.getByRole('button', { name: 'Nova caixinha' }).click();
  const create = page.getByRole('dialog', { name: 'Nova caixinha' });
  await create.getByLabel('Nome').fill('Viagem');
  await create.getByLabel('Meta').fill('1000');
  await create.getByRole('button', { name: 'Salvar' }).click();
  await expect(create).toBeHidden();
  await expect(page.getByText('Faltam R$ 1.000,00.')).toBeVisible();

  await page.getByRole('link', { name: 'Viagem' }).click();
  await expect(page.getByRole('heading', { name: 'Viagem' })).toBeVisible();
  await expect(await move(page, 'Guardar', '300')).toBeHidden();
  const balance = page.getByRole('region', { name: 'Saldo', exact: true });
  await expect(balance).toContainText('R$ 300,00');
  await expect(page.getByRole('region', { name: 'Se estivesse rendendo' })).toContainText(
    '+R$ 24,75',
  );
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  const withdraw = await move(page, 'Resgatar', '500');
  await expect(
    withdraw.getByText('A caixinha não tem esse saldo.', { exact: false }),
  ).toBeVisible();
  await withdraw.getByLabel('Valor').fill('100');
  await withdraw.getByRole('button', { name: 'Resgatar' }).click();
  await expect(withdraw).toBeHidden();
  await expect(balance).toContainText('R$ 200,00');

  await page.getByRole('button', { name: /^Apagar: Guardado/ }).click();
  await expect(
    page.getByText('Essa mudança deixaria a caixinha com saldo negativo.'),
  ).toBeVisible();
  await page.getByRole('button', { name: /^Apagar: Resgatado/ }).click();
  await expect(balance).toContainText('R$ 300,00');
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(balance).toContainText('R$ 200,00');

  await page.getByRole('link', { name: 'Início' }).first().click();
  await expect(page.getByText('Resgatado R$ 100,00')).toBeVisible();
  await page
    .getByRole('region', { name: 'Caixinhas' })
    .getByRole('link', { name: /Viagem/ })
    .click();

  await page.getByRole('button', { name: 'Opções da caixinha' }).click();
  await page.getByRole('menuitem', { name: 'Encerrar caixinha' }).click();
  await page.getByRole('button', { name: 'Resgatar e encerrar' }).click();
  await page.getByRole('button', { name: 'Sim, encerrar' }).click();
  await expect(page.getByText('Encerrada', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Guardar' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Voltar para Caixinhas' }).click();
  await expect(page.getByText('Encerradas (1)')).toBeVisible();
});

test('a goal without movements is deleted with undo', async ({ page }) => {
  await signUpConfirmed(page);
  await page.goto('./caixinhas');
  await page.getByRole('button', { name: 'Nova caixinha' }).click();
  const create = page.getByRole('dialog', { name: 'Nova caixinha' });
  await create.getByLabel('Nome').fill('Carro');
  await create.getByLabel('Meta').fill('20000');
  await create.getByRole('button', { name: 'Salvar' }).click();
  await page.getByRole('link', { name: 'Carro' }).click();
  await page.getByRole('button', { name: 'Opções da caixinha' }).click();
  await page.getByRole('menuitem', { name: 'Apagar caixinha' }).click();
  await expect(page).toHaveURL(/\/caixinhas$/);
  await expect(page.getByText('Nenhuma caixinha aberta.')).toBeVisible();
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(page.getByRole('link', { name: 'Carro' })).toBeVisible();
});

test('the demo comes with goals', async ({ page }) => {
  await startDemo(page);
  await expect(
    page.getByRole('region', { name: 'Caixinhas' }).getByRole('link', { name: /Viagem/ }),
  ).toBeVisible();
  await page.goto('./caixinhas');
  await page.getByRole('link', { name: 'Viagem' }).click();
  await expect(page.getByText(/^Guarde R\$/)).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
