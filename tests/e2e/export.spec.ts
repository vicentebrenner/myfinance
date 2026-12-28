import AxeBuilder from '@axe-core/playwright';
import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';
import { signUpConfirmed } from './helpers';

async function exportAs(page: Page, name: RegExp) {
  await page.getByRole('button', { name: 'Exportar' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('dialog', { name: 'Exportar dados' }).getByRole('button', { name }).click();
  const file = await download;
  await expect(page.getByRole('dialog')).toHaveCount(0);
  return { name: file.suggestedFilename(), path: (await file.path())! };
}

test('imports a spreadsheet, undoes it and exports everything', async ({ page }) => {
  await signUpConfirmed(page);
  await page.goto('./lancamentos');
  await page.getByRole('button', { name: 'Importar' }).click();
  const dialog = page.getByRole('dialog', { name: 'Importar planilha' });
  await dialog.getByLabel('Arquivo da planilha').setInputFiles({
    name: 'gastos.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(
      'Data;Descrição;Categoria;Valor\n05/12/2026;=1+1;Mercado;-1.234,56\n06/12/2026;ração;Pets;-80,00\n07/12/2026;salário;;5.000,00\nsem data;x;;1,00\n',
    ),
  });
  await expect(dialog.getByText('Lançamentos prontos para entrar: 3')).toBeVisible();
  await expect(dialog.getByText('Linhas que ficam de fora: 1')).toBeVisible();
  await expect(dialog.getByText('Categorias novas: Pets.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Importar', exact: true }).click();
  await expect(dialog.getByText('Importação concluída: 3')).toBeVisible();
  await dialog.getByRole('button', { name: 'Pronto' }).click();
  await expect(page.getByText('salário')).toBeVisible();
  await page.goto('./configuracoes');
  await expect(page.getByText(/^3 lançamentos em/)).toBeVisible();

  const xlsx = await exportAs(page, /Planilha do Excel/);
  expect(xlsx.name).toMatch(/^myfinance-\d{4}-\d{2}-\d{2}\.xlsx$/);
  const files = unzipSync(new Uint8Array(await readFile(xlsx.path)));
  const workbook = strFromU8(files['xl/workbook.xml']!);
  for (const sheet of ['Lançamentos', 'Orçamento', 'Caixinhas', 'Fechamentos', 'Categorias'])
    expect(workbook).toContain(`name="${sheet}"`);
  // Texto que parece fórmula vai como texto, nunca como fórmula.
  const first = strFromU8(files['xl/worksheets/sheet1.xml']!);
  expect(first).toContain('=1+1');
  expect(first).not.toContain('<f>');

  const json = await exportAs(page, /Backup/);
  const text = await readFile(json.path, 'utf8');
  expect(text).not.toContain('user_id');
  const backup = JSON.parse(text);
  expect(backup).toMatchObject({ app: 'MyFinance', version: 1 });
  expect(backup.data.transactions).toHaveLength(3);
  expect(backup.data.transactions[0]).toMatchObject({ amount_cents: 123456, kind: 'expense' });

  // Importar o mesmo arquivo de novo avisa o que já existe.
  await page.getByRole('button', { name: 'Importar' }).click();
  await page
    .getByRole('dialog')
    .getByLabel('Arquivo da planilha')
    .setInputFiles({
      name: 'gastos.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from('Data;Descrição;Valor\n06/12/2026;ração;-80,00\n'),
    });
  await expect(page.getByText('Importar também os que já existem na conta (1)')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Fechar' }).click();

  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(page.getByText('Importação desfeita.')).toBeVisible();
  await expect(page.getByText(/^3 lançamentos em/)).toHaveCount(0);
});

test('imports an xlsx exported by the app', async ({ page }) => {
  await signUpConfirmed(page);
  await page.getByRole('button', { name: 'Lançar' }).first().click();
  const launch = page.getByRole('dialog', { name: 'Novo lançamento' });
  await launch.getByLabel('Valor').fill('12,50');
  await launch.getByText('Mercado', { exact: true }).click();
  await launch.getByRole('button', { name: 'Salvar' }).click();
  await expect(launch).toBeHidden();

  await page.goto('./configuracoes');
  const xlsx = await exportAs(page, /Planilha do Excel/);
  await page.getByRole('button', { name: 'Importar' }).click();
  const dialog = page.getByRole('dialog', { name: 'Importar planilha' });
  await dialog.getByLabel('Arquivo da planilha').setInputFiles(xlsx.path);
  await expect(dialog.getByText(/já existem na conta \(1\)/)).toBeVisible();
});

async function importCsv(page: Page, text: string) {
  await page.goto('./lancamentos');
  await page.getByRole('button', { name: 'Importar' }).click();
  const dialog = page.getByRole('dialog', { name: 'Importar planilha' });
  await dialog
    .getByLabel('Arquivo da planilha')
    .setInputFiles({ name: 'a.csv', mimeType: 'text/csv', buffer: Buffer.from(text) });
  return dialog;
}

test('asks about a card bill, where spending has no minus sign', async ({ page }) => {
  await signUpConfirmed(page);
  const dialog = await importCsv(
    page,
    'date,title,amount\n2026-12-01,Mercado,30.00\n2026-12-02,Padaria,8.00\n2026-12-03,Pagamento recebido,-38.00\n',
  );
  await expect(
    dialog.getByText('"Mercado", de R$ 30,00, foi um gasto ou uma entrada?'),
  ).toBeVisible();
  await dialog.getByRole('button', { name: /^Gasto/ }).click();
  // O pagamento da própria fatura fica de fora, e dá para incluir.
  await expect(dialog.getByText('Gastos: 2 · Entradas: 0')).toBeVisible();
  await dialog.getByLabel(/^Incluir pagamento de fatura \(1\)/).check();
  await expect(dialog.getByText('Gastos: 2 · Entradas: 1')).toBeVisible();
  expect((await new AxeBuilder({ page }).include('dialog').analyze()).violations).toEqual([]);

  // Dá para corrigir na mão o que ele entendeu.
  await dialog.getByRole('button', { name: /Ajustar colunas/ }).click();
  await dialog.getByLabel('Descrição').selectOption('Não tem');
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog.getByText('Sem descrição').first()).toBeVisible();
});

test('a list of monthly bills becomes fixed expenses and can be undone', async ({ page }) => {
  await signUpConfirmed(page);
  const file =
    'Conta;Categoria;Dia venc.;Valor mensal (R$)\nInternet;Contas;10;99,90\nStreaming;Assinaturas;;20,00\nTotal;;;119,90\n';
  const dialog = await importCsv(page, file);
  await expect(dialog.getByText('Gastos fixos: 2 · Receitas: 0')).toBeVisible();
  await dialog.getByRole('button', { name: 'Importar', exact: true }).click();
  await expect(dialog.getByText('Importação concluída: 2')).toBeVisible();
  await dialog.getByRole('link', { name: 'Ver fixos' }).click();
  await expect(page.getByText('Streaming')).toBeVisible();

  const again = await importCsv(page, file + 'Academia;Saúde;5;80,00\n');
  await expect(again.getByText('Gastos fixos: 1 · Receitas: 0')).toBeVisible();
  await again.getByRole('button', { name: 'Importar', exact: true }).click();
  await again.getByRole('button', { name: 'Desfazer importação' }).click();
  await expect(again).toBeHidden();
  await page.goto('./fixos');
  await expect(page.getByText('Internet', { exact: true })).toBeVisible();
  await expect(page.getByText('Academia')).toHaveCount(0);
});

test('says what is missing when the file has no transactions', async ({ page }) => {
  await signUpConfirmed(page);
  const dialog = await importCsv(page, 'Nome;Nota\nAna;10\n');
  await expect(dialog.getByText(/Não achamos lançamentos nesse arquivo/)).toBeVisible();
});

test('restores a backup without changing or repeating what is there', async ({ page }) => {
  await signUpConfirmed(page);
  const dialog = await importCsv(
    page,
    'Data;Descrição;Categoria;Valor\n05/12/2026;feira;Mercado;-45,90\n06/12/2026;salário;;5.000,00\n',
  );
  await dialog.getByRole('button', { name: 'Importar', exact: true }).click();
  await dialog.getByRole('button', { name: 'Pronto' }).click();
  const json = await exportAs(page, /Backup/);

  // Apaga tudo (desfaz a importação) e traz de volta.
  await page.goto('./configuracoes');
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(page.getByText('Importação desfeita.')).toBeVisible();
  await page.goto('./lancamentos');
  for (const result of ['Backup restaurado', 'Sua conta já tinha tudo']) {
    await page.getByRole('button', { name: 'Importar' }).click();
    const restore = page.getByRole('dialog', { name: 'Importar planilha' });
    await restore.getByLabel('Arquivo da planilha').setInputFiles({
      name: json.name,
      mimeType: 'application/json',
      buffer: await readFile(json.path),
    });
    await expect(restore.getByText(/^Backup de/)).toBeVisible();
    await restore.getByRole('button', { name: 'Restaurar' }).click();
    await expect(restore.getByText(result)).toBeVisible();
    await restore.getByRole('button', { name: 'Pronto' }).click();
    await expect(page.getByText('feira')).toHaveCount(1);
  }
  await expect(page.getByText('R$ 45,90').first()).toBeVisible();

  await page.getByRole('button', { name: 'Importar' }).click();
  const other = page.getByRole('dialog', { name: 'Importar planilha' });
  await other
    .getByLabel('Arquivo da planilha')
    .setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await expect(other.getByText('Esse arquivo não é um backup do MyFinance.')).toBeVisible();
});

test('recognizes the category by the name and asks when unsure', async ({ page }) => {
  await signUpConfirmed(page);
  const file = (day: string) =>
    `Data;Descrição;Valor\n${day}/12/2026;UBER *TRIP;-18,00\n${day}/12/2026;Padaria do Zé;-12,00\n${day}/12/2026;Ana Azul;-90,00\n${day}/12/2026;Bruno Verde;-80,00\n`;
  const dialog = await importCsv(page, file('05'));
  await expect(dialog.getByText('Categorias que o app reconheceu: 1')).toBeVisible();
  // Em dúvida: vem com um palpite para conferir. Sem ideia: só importa depois de escolher.
  await expect(
    dialog.getByLabel('Categoria de Padaria do Zé').locator('option:checked'),
  ).toHaveText('Alimentação');
  const save = dialog.getByRole('button', { name: 'Importar', exact: true });
  await expect(save).toBeDisabled();
  expect((await new AxeBuilder({ page }).include('dialog').analyze()).violations).toEqual([]);
  await dialog.getByRole('button', { name: 'Pôr os 2 que faltam em Outros' }).click();
  // Uma sugerida que a conta não tem é criada junto.
  await dialog.getByLabel('Categoria de Ana Azul').selectOption('Viagens');
  await expect(dialog.getByText('Categorias novas: Viagens.')).toBeVisible();
  await save.click();
  await dialog.getByRole('button', { name: 'Pronto' }).click();
  await expect(page.getByRole('button', { name: /UBER \*TRIP/ })).toContainText('Transporte');
  await expect(page.getByRole('button', { name: /Ana Azul/ })).toContainText('Viagens');

  // Na próxima vez, o app já sabe.
  const again = await importCsv(page, file('06'));
  await expect(again.getByText('Categorias que o app reconheceu: 4')).toBeVisible();
  await expect(again.getByRole('button', { name: 'Importar', exact: true })).toBeEnabled();
});

test('a statement keeps the card bill payment and leaves savings transfers out', async ({
  page,
}) => {
  await signUpConfirmed(page);
  const dialog = await importCsv(
    page,
    'Data;Descrição;Categoria;Valor\n05/12/2026;Pagamento de fatura;Contas;-90,00\n05/12/2026;Aplicação RDB;Outros;-50,00\n06/12/2026;Mercado;Mercado;-20,00\n',
  );
  await expect(dialog.getByText('Gastos: 2 · Entradas: 0')).toBeVisible();
  expect((await new AxeBuilder({ page }).include('dialog').analyze()).violations).toEqual([]);
  await dialog.getByLabel(/^Incluir pagamento de fatura \(1\)/).uncheck();
  await expect(dialog.getByText('Gastos: 1 · Entradas: 0')).toBeVisible();
  await dialog.getByLabel(/^Incluir aplicações e resgates \(1\)/).check();
  await expect(dialog.getByText('Gastos: 2 · Entradas: 0')).toBeVisible();
});

test('imports an OFX statement once, even after the description changes', async ({ page }) => {
  await signUpConfirmed(page);
  const item = (type: string, amount: string, id: string, memo: string) =>
    `<STMTTRN>\n<TRNTYPE>${type}\n<DTPOSTED>20261205100000[-3:BRT]\n<TRNAMT>${amount}\n<FITID>${id}\n<MEMO>${memo}\n</STMTTRN>`;
  const ofx = `OFXHEADER:100\n\n<OFX><STMTRS><BANKTRANLIST>\n${item('DEBIT', '-35.00', 'a1', 'Uber *Trip')}\n${item('CREDIT', '80.00', 'a2', 'Pix recebido')}\n</BANKTRANLIST></STMTRS></OFX>`;
  const open = async () => {
    await page.goto('./configuracoes');
    await page.getByRole('button', { name: /Importar/ }).click();
    const dialog = page.getByRole('dialog', { name: 'Importar planilha' });
    await dialog
      .getByLabel('Arquivo da planilha')
      .setInputFiles({
        name: 'extrato.ofx',
        mimeType: 'application/x-ofx',
        buffer: Buffer.from(ofx),
      });
    return dialog;
  };
  const dialog = await open();
  await expect(dialog.getByText('Gastos: 1 · Entradas: 1')).toBeVisible();
  await dialog.getByRole('button', { name: 'Importar', exact: true }).click();
  await dialog.getByRole('button', { name: 'Pronto' }).click();

  await page.goto('./lancamentos?mes=2026-12');
  await page.getByRole('button', { name: /Uber/ }).click();
  await page.getByLabel('Descrição (opcional)').fill('Volta do cinema');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('button', { name: /Volta do cinema/ })).toBeVisible();

  const again = await open();
  await expect(again.getByText('Lançamentos prontos para entrar: 0')).toBeVisible();
});
