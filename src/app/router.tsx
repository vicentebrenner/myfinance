import { createBrowserRouter } from 'react-router';
import { App } from './App';
import { NotFound } from './NotFound';

export const BASENAME = '/myfinance';

export function createAppRouter() {
  return createBrowserRouter(
    [
      { path: '/', element: <App /> },
      { path: '*', element: <NotFound /> },
    ],
    { basename: BASENAME },
  );
}
