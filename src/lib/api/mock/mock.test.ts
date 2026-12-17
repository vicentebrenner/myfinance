import { expect, it } from 'vitest';
import { mockApi } from './index';

it('mock api health resolves ok without network', async () => {
  await expect(mockApi.health()).resolves.toBe('ok');
});
