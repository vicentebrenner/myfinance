import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { AuthProvider } from './app/AuthProvider';
import { queryClient } from './app/queryClient';
import { createAppRouter } from './app/router';
import { LOCALE } from './lib/i18n';
import { watchErrors } from './lib/report';
import './index.css';

document.documentElement.lang = LOCALE;
watchErrors();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={createAppRouter()} />
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
);
