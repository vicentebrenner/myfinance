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

  // Excluída, ela some da lista e do Guardado do mês.
  await page.getByText('Encerradas (1)').click();
  await page.getByRole('link', { name: /Viagem/ }).click();
  await page.getByRole('button', { name: 'Excluir' }).click();
  const sure = page.getByRole('dialog', { name: 'Excluir caixinha?' });
  await sure.getByRole('button', { name: 'Excluir' }).click();
  await expect(page.getByText('Caixinha excluída.')).toBeVisible();
  await expect(page.getByText('Encerradas (1)')).toHaveCount(0);
  await page.getByRole('link', { name: 'Início' }).first().click();
  await expect(page.getByText('Sobra prevista')).toBeVisible();
  await expect(page.getByText(/^Resgatado R/)).toHaveCount(0);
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
  await expect(page.getByText(/^A partir de .* guarde R\$/)).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('huge amounts fit on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.route('https://brasilapi.com.br/**', (route) =>
    route.fulfill({
      json: [
        { nome: 'CDI', valor: 10 },
        { nome: 'IPCA', valor: 4.5 },
      ],
    }),
  );
  await signUpConfirmed(page);
  await page.goto('./caixinhas');
  await page.getByRole('button', { name: 'Nova caixinha' }).click();
  const create = page.getByRole('dialog', { name: 'Nova caixinha' });
  await create.getByLabel('Nome').fill('Casa');
  await create.getByLabel('Meta').fill('10000000');
  await create.getByRole('button', { name: 'Prazo (opcional)' }).click();
  await expect(create.getByRole('button', { name: 'Ano anterior' })).toBeDisabled();
  await create.getByRole('button', { name: 'Salvar' }).click();
  await page.getByRole('link', { name: 'Casa' }).click();
  await expect(await move(page, 'Guardar', '10000000')).toBeHidden();

  const row = page.getByRole('region', { name: 'Movimentações' }).getByRole('listitem');
  const label = (await row.getByText(/^Guardado · /).boundingBox())!;
  const amount = (await row.getByText('+R$ 10.000.000,00').boundingBox())!;
  expect(label.y).toBeGreaterThanOrEqual(amount.y + amount.height);

  await page.getByRole('button', { name: 'Lançar' }).first().click();
  const launch = page.getByRole('dialog', { name: 'Novo lançamento' });
  await launch.getByLabel('Valor').fill('10000000');
  await launch.getByText('Mercado', { exact: true }).click();
  await launch.getByRole('button', { name: 'Salvar' }).click();
  await expect(launch).toBeHidden();

  await page.goto('./fixos');
  await page.getByRole('button', { name: 'Novo fixo' }).first().click();
  const fixed = page.getByRole('dialog', { name: 'Novo gasto fixo' });
  await fixed.getByLabel('Nome').fill('Aluguel');
  await fixed.getByLabel('Valor').fill('10000000');
  await fixed.getByText('Moradia', { exact: true }).click();
  await fixed.getByRole('button', { name: 'Salvar' }).click();
  await expect(fixed).toBeHidden();

  for (const path of [
    'caixinhas',
    'inicio',
    'lancamentos',
    'fixos',
    'orcamento',
    'proximos-meses',
    'planejamento',
  ]) {
    await page.goto(`./${path}`);
    await expect(page.getByText(/R\$\s\d0\.000\.000,00/).first()).toBeVisible();
    // Fonte larga: cada aparelho usa a sua, e a do iPhone é mais larga que a do Windows.
    await page.addStyleTag({ content: '* { font-family: Verdana, "DejaVu Sans" !important }' });
    expect.soft(await clipped(page), path).toEqual([]);
  }
});

/** Textos que passam da largura do próprio bloco. */
function clipped(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll('main p, main span, main dd, main a, main dl div')]
      .filter((e) => e.clientWidth > 1 && e.scrollWidth > e.clientWidth + 1)
      .filter((e) => getComputedStyle(e).textOverflow !== 'ellipsis')
      .map((e) => e.textContent),
  );
}

test('a new goal shows how much to save per month before saving', async ({ page }) => {
  await startDemo(page);
  await page.goto('./caixinhas');
  await page.getByRole('button', { name: 'Nova caixinha' }).click();
  const create = page.getByRole('dialog', { name: 'Nova caixinha' });
  await create.getByLabel('Nome').fill('Bicicleta');
  await create.getByLabel('Meta').fill('1000');
  await expect(create.getByText(/Guarde/)).toBeHidden();
  await create.getByRole('button', { name: 'Prazo (opcional)' }).click();
  await create.getByRole('button', { name: 'Próximo ano' }).click();
  await create.getByRole('button', { name: /^dez/i }).click();
  const plan = create.getByText(/^Guarde .* por mês durante \d+ meses/);
  await expect(plan).toBeVisible();
  const perMonth = (await plan.innerText()).match(/R\$\s[\d.,]+/)![0];
  await create.getByRole('button', { name: 'Salvar' }).click();
  await expect(create).toBeHidden();
  // O mesmo valor que o banco calcula depois.
  await expect(page.getByText(`Guarde ${perMonth} por mês até dezembro`)).toBeVisible();

  // Guardar menos que o combinado recalcula os próximos meses para cima.
  await page.getByRole('link', { name: 'Bicicleta' }).click();
  await expect(await move(page, 'Guardar', '10')).toBeHidden();
  const next = page.getByText(/^A partir de .* guarde .* por mês até dezembro/);
  await expect(next).toBeVisible();
  const cents = (text: string) => Number(text.match(/R\$\s([\d.,]+)/)![1]!.replace(/\D/g, ''));
  expect(cents(await next.innerText())).toBeGreaterThan(cents(perMonth));
});
