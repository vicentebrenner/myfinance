import { act, render, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useCaptcha } from './useCaptcha';

afterEach(() => {
  vi.unstubAllEnvs();
  delete (window as { turnstile?: unknown }).turnstile;
});

describe('useCaptcha', () => {
  it('is off without a site key', () => {
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', '');
    const { result } = renderHook(() => useCaptcha());
    expect(result.current.widget).toBeNull();
    expect(result.current.token).toBeUndefined();
  });

  it('keeps the token from the widget and clears it on reset', async () => {
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key');
    let onToken: (token: string) => void = () => {};
    const reset = vi.fn();
    window.turnstile = {
      render: (_el, options) => {
        onToken = options.callback;
        return 'w1';
      },
      reset,
      remove: vi.fn(),
    };
    const { result } = renderHook(() => useCaptcha());
    expect(result.current.token).toBeNull();
    render(<>{result.current.widget}</>);
    await act(async () => {});
    act(() => onToken('tok'));
    expect(result.current.token).toBe('tok');
    act(() => result.current.reset());
    expect(result.current.token).toBeNull();
    expect(reset).toHaveBeenCalledWith('w1');
  });
});
