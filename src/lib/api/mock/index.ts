import type { Api } from '../types';

/** API falsa para o build `--mode mock` (Lighthouse e demonstrações sem banco). */
export const mockApi: Api = {
  async health() {
    return 'ok';
  },
};
