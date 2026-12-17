import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GoogleButton } from './GoogleButton';

const signInWithIdToken = vi.fn();
vi.mock('./client', () => ({
  loadSupabase: async () => ({ auth: { signInWithIdToken } }),
}));

interface InitOptions {
  client_id: string;
  nonce: string;
  callback: (response: { credential: string }) => void;
}

function fakeGoogle() {
  const calls: { init?: InitOptions; rendered: number } = { rendered: 0 };
  window.google = {
    accounts: {
      id: {
        initialize: (options: InitOptions) => {
          calls.init = options;
        },
        renderButton: () => {
          calls.rendered++;
        },
      },
    },
  } as unknown as typeof window.google;
  return calls;
}

async function sha256Hex(text: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('');
}

afterEach(() => {
  vi.clearAllMocks();
  delete (window as { google?: unknown }).google;
});

describe('GoogleButton', () => {
  it('signs in with the Google ID token and the raw nonce', async () => {
    const google = fakeGoogle();
    signInWithIdToken.mockResolvedValue({ error: null });
    const onSignedIn = vi.fn();
    render(
      <GoogleButton
        clientId="cid"
        captchaToken={undefined}
        onSignedIn={onSignedIn}
        onError={vi.fn()}
      />,
    );
    await waitFor(() => expect(google.rendered).toBe(1));
    expect(google.init!.client_id).toBe('cid');
    await act(async () => google.init!.callback({ credential: 'jwt' }));
    await waitFor(() => expect(onSignedIn).toHaveBeenCalled());
    const sent = signInWithIdToken.mock.calls[0]![0];
    expect(sent).toMatchObject({ provider: 'google', token: 'jwt' });
    // O Google recebe o hash; o Supabase recebe o valor original e confere.
    expect(await sha256Hex(sent.nonce)).toBe(google.init!.nonce);
  });

  it('shows the Supabase error', async () => {
    const google = fakeGoogle();
    signInWithIdToken.mockResolvedValue({ error: { code: 'captcha_failed', message: 'x' } });
    const onError = vi.fn();
    render(<GoogleButton clientId="cid" captchaToken="t" onSignedIn={vi.fn()} onError={onError} />);
    await waitFor(() => expect(google.rendered).toBe(1));
    await act(async () => google.init!.callback({ credential: 'jwt' }));
    await waitFor(() =>
      expect(onError).toHaveBeenCalledWith(
        'Não foi possível verificar que você é humano. Tente de novo.',
      ),
    );
    expect(signInWithIdToken.mock.calls[0]![0].options).toEqual({ captchaToken: 't' });
  });

  it('asks to wait for the captcha before sending', async () => {
    const google = fakeGoogle();
    const onError = vi.fn();
    render(
      <GoogleButton clientId="cid" captchaToken={null} onSignedIn={vi.fn()} onError={onError} />,
    );
    await waitFor(() => expect(google.rendered).toBe(1));
    await act(async () => google.init!.callback({ credential: 'jwt' }));
    expect(onError).toHaveBeenCalledWith('Aguarde a verificação de segurança terminar.');
    expect(signInWithIdToken).not.toHaveBeenCalled();
  });

  it('says there is no connection when the Google script does not load', async () => {
    render(
      <GoogleButton
        clientId="cid"
        captchaToken={undefined}
        onSignedIn={vi.fn()}
        onError={vi.fn()}
      />,
    );
    const script = await waitFor(() => {
      const found = document.head.querySelector(
        'script[src="https://accounts.google.com/gsi/client"]',
      );
      expect(found).not.toBeNull();
      return found!;
    });
    act(() => {
      script.dispatchEvent(new Event('error'));
    });
    expect(await screen.findByText(/O botão do Google não carregou/)).toBeInTheDocument();
  });
});
