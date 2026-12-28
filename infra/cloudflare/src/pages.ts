/** Páginas do app. Um teste em src/app/router.test.tsx confere com as rotas de verdade. */
export const PAGES = [
  '/',
  '/entrar',
  '/criar-conta',
  '/recuperar-senha',
  '/redefinir-senha',
  '/auth/callback',
  '/demonstracao',
  '/privacidade',
  '/termos',
  '/excluir-conta',
  '/primeiro-acesso',
  '/inicio',
  '/lancamentos',
  '/caixinhas',
  '/caixinhas/:id',
  '/historico',
  '/proximos-meses',
  '/notificacoes',
  '/mais',
  '/mais/categorias',
  '/planejamento',
  '/fechamento',
  '/fixos',
  '/assinaturas',
  '/cartoes',
  '/receitas',
  '/orcamento',
  '/configuracoes',
  '/configuracoes/categorias',
];

/** O app responde a qualquer endereço; aqui o que não existe vira 404. */
export function pageStatus(pathname: string, status: number, contentType: string | null): number {
  if (status !== 200 || !contentType?.startsWith('text/html') || pathname.endsWith('.html'))
    return status;
  const path = pathname.replace(/\/+$/, '').toLowerCase() || '/';
  const known = PAGES.includes(path) || /^\/caixinhas\/[^/]+$/.test(path);
  return known ? 200 : 404;
}
