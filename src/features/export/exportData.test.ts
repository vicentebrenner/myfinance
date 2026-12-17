import { describe, expect, it, vi } from 'vitest';
import { fetchAll } from './exportData';

describe('fetchAll', () => {
  it('keeps asking for pages of 1000 until an empty page comes', async () => {
    const sizes = [1000, 1000, 3, 0];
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
    expect(page).toHaveBeenCalledTimes(4);
  });

  it('gets everything when the server returns smaller pages than asked', async () => {
    // Se o max_rows do PostgREST baixar para 500, cada página volta com 500 mesmo pedindo 1000.
    const all = Array.from({ length: 1203 }, (_, i) => i);
    const page = vi.fn((from: number, to: number) =>
      Promise.resolve({ data: all.slice(from, Math.min(to + 1, from + 500)), error: null }),
    );
    const rows = await fetchAll(page);
    expect(rows).toEqual(all);
  });

  it('fails when any page fails', async () => {
    const page = vi
      .fn()
      .mockResolvedValueOnce({ data: Array(1000).fill(0), error: null })
      .mockResolvedValueOnce({ data: null, error: { message: 'boom' } });
    await expect(fetchAll(page)).rejects.toEqual({ message: 'boom' });
  });
});
