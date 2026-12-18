import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// O navegador do jsdom é en-US; os testes usam o app em português.
localStorage.setItem('myfinance.lang', 'pt');

// Sem `globals: true` o Testing Library não limpa o DOM sozinho entre os testes.
afterEach(cleanup);
