import type { ComponentType } from 'react';
import { createBrowserRouter } from 'react-router';
import { AppLayout } from './layouts/AppLayout';
import { PublicLayout } from './layouts/PublicLayout';
import { NotFound } from './NotFound';
import { RequireAuth } from './RequireAuth';

export const BASENAME = '/myfinance';

function page<K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) {
  return async () => ({ Component: (await load())[name] });
}

export function createAppRouter() {
  return createBrowserRouter(
    [
      {
        element: <PublicLayout />,
        children: [
          { index: true, lazy: page(() => import('../pages/Landing'), 'Landing') },
          { path: 'entrar', lazy: page(() => import('../pages/auth/SignIn'), 'SignIn') },
          { path: '*', element: <NotFound /> },
        ],
      },
      {
        element: (
          <RequireAuth>
            <AppLayout />
          </RequireAuth>
        ),
        children: [
          { path: 'inicio', lazy: page(() => import('../pages/Home'), 'Home') },
          { path: 'mais', lazy: page(() => import('../pages/More'), 'More') },
        ],
      },
    ],
    { basename: BASENAME },
  );
}
