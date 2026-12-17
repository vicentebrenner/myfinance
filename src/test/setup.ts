import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach } from 'vitest';

// Sem `globals: true` o Testing Library não limpa o DOM sozinho entre os testes.
afterEach(cleanup);

// A primeira tela lazy de cada arquivo é transformada na hora; com todos os workers juntos,
// isso passa de 1 s e o findBy desistia antes.
configure({ asyncUtilTimeout: 10000 });
