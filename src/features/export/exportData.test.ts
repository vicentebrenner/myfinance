import { describe, expect, it, vi } from 'vitest';
import { fetchAll } from './exportData';

describe('fetchAll', () => {
  it('keeps asking for pages of 1000 until a short page comes', async () => {
    const sizes = [1000, 1000, 3];
    const page = vi.fn((from: number, to: number) => {
      expect(to - from).toBe(999);
      const size = sizes.shift()!;
      return Promise.resolve({
        data: Array.from({ length: size }, (_, i) => from + i),
        error: null,
      });
    });
    const rows = await fetchAll(page);
    expect(rows).toHaveLength(2003);
    expect(rows[2002]).toBe(2002);
    expect(page).toHaveBeenCalledTimes(3);
  });

  it('fails when any page fails', async () => {
    const page = vi
      .fn()
      .mockResolvedValueOnce({ data: Array(1000).fill(0), error: null })
      .mockResolvedValueOnce({ data: null, error: { message: 'boom' } });
    await expect(fetchAll(page)).rejects.toEqual({ message: 'boom' });
  });
});
