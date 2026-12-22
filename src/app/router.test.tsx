import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { RouteObject } from 'react-router';
import { PAGES } from '../../infra/cloudflare/src/pages';
import { createAppRouter } from './router';
import { renderAt } from './test-utils';

describe('router under /myfinance base', () => {
  it('renders NotFound for unknown routes under the base', async () => {
    renderAt('/nao-existe');
    expect(await screen.findByText('Página não encontrada')).toBeInTheDocument();
  });
});

function paths(routes: RouteObject[], base = ''): string[] {
  return routes.flatMap((route) => {
    const path = route.path ? `${base}/${route.path}` : base;
    const own = route.index ? ['/'] : route.path && route.path !== '*' ? [path] : [];
    return [...own, ...paths(route.children ?? [], path)];
  });
}

it('has every page in the list the Worker uses to answer 404', () => {
  expect(paths(createAppRouter().routes as RouteObject[]).sort()).toEqual([...PAGES].sort());
});
