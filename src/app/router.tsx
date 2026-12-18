import type { ComponentType } from 'react';
import { createBrowserRouter, Outlet, redirect } from 'react-router';
import { PublicLayout } from './layouts/PublicLayout';
import { Loading } from './Loading';
import { NotFound } from './NotFound';
import { RequireAuth } from './RequireAuth';

import { BASENAME } from './basename';

function page<K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) {
  return async () => ({ Component: (await load())[name] });
}

export function createAppRouter() {
  return createBrowserRouter(
    [
      {
        element: <PublicLayout />,
        HydrateFallback: Loading,
        children: [
          { index: true, lazy: page(() => import('../pages/Landing'), 'Landing') },
          { path: 'entrar', lazy: page(() => import('../pages/auth/SignIn'), 'SignIn') },
          { path: 'criar-conta', lazy: page(() => import('../pages/auth/SignUp'), 'SignUp') },
          {
            path: 'recuperar-senha',
            lazy: page(() => import('../pages/auth/ForgotPassword'), 'ForgotPassword'),
          },
          {
            path: 'redefinir-senha',
            lazy: page(() => import('../pages/auth/ResetPassword'), 'ResetPassword'),
          },
          {
            path: 'auth/callback',
            lazy: page(() => import('../pages/auth/AuthCallback'), 'AuthCallback'),
          },
          { path: 'demonstracao', lazy: page(() => import('../pages/Demo'), 'Demo') },
          { path: 'privacidade', lazy: page(() => import('../pages/Privacy'), 'Privacy') },
          { path: 'termos', lazy: page(() => import('../pages/Terms'), 'Terms') },
          { path: '*', element: <NotFound /> },
        ],
      },
      {
        element: (
          <RequireAuth>
            <Outlet />
          </RequireAuth>
        ),
        HydrateFallback: Loading,
        children: [
          {
            path: 'primeiro-acesso',
            lazy: page(() => import('../pages/Onboarding'), 'Onboarding'),
          },
          {
            // A casca logada (com o Lançar e o Zod) só baixa depois de entrar.
            lazy: page(() => import('./layouts/AppLayout'), 'AppLayout'),
            children: [
              { path: 'inicio', lazy: page(() => import('../pages/Home'), 'Home') },
              {
                path: 'lancamentos',
                lazy: page(() => import('../pages/Transactions'), 'Transactions'),
              },
              { path: 'caixinhas', lazy: page(() => import('../pages/Goals'), 'Goals') },
              {
                path: 'caixinhas/:id',
                lazy: page(() => import('../pages/GoalDetail'), 'GoalDetail'),
              },
              { path: 'historico', lazy: page(() => import('../pages/History'), 'History') },
              { path: 'proximos-meses', lazy: page(() => import('../pages/Forecast'), 'Forecast') },
              // Endereços antigos: continuam valendo em favoritos e links.
              { path: 'notificacoes', loader: () => redirect('/inicio?avisos') },
              { path: 'mais', loader: () => redirect('/configuracoes') },
              { path: 'mais/categorias', loader: () => redirect('/configuracoes/categorias') },
              { path: 'planejamento', lazy: page(() => import('../pages/Planning'), 'Planning') },
              { path: 'fechamento', lazy: page(() => import('../pages/Closing'), 'Closing') },
              { path: 'fixos', lazy: page(() => import('../pages/Fixed'), 'Fixed') },
              { path: 'receitas', lazy: page(() => import('../pages/Incomes'), 'Incomes') },
              { path: 'orcamento', lazy: page(() => import('../pages/Budget'), 'Budget') },
              {
                path: 'configuracoes',
                lazy: page(() => import('../pages/Settings'), 'Settings'),
              },
              {
                path: 'configuracoes/categorias',
                lazy: page(() => import('../pages/Categories'), 'Categories'),
              },
            ],
          },
        ],
      },
    ],
    { basename: BASENAME },
  );
}
