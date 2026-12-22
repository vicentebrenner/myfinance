import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const user = { id: 'u1', email: 'ana@exemplo.com', name: 'Ana', createdAt: '2026-01-01T00:00:00Z' };
const jwt = (seconds: number) =>
  `x.${btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + seconds }))}.x`;

const server = vi.fn<(path: string, init: RequestInit) => Response | Promise<Response>>();
let auth: typeof import('./auth');

beforeEach(async () => {
  localStorage.clear();
  window.history.replaceState({}, '', '/myfinance/');
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => server(path, init));
  vi.resetModules();
  auth = await import('./auth');
});
afterEach(() => {
  server.mockReset();
  vi.unstubAllGlobals();
});

describe('loadSession', () => {
  it('keeps the session for the next visit and reuses the token that came with it', async () => {
    const token = jwt(900);
    server.mockReturnValue(Response.json({ user }, { headers: { 'set-auth-jwt': token } }));
    const session = await auth.loadSession();
    expect(session?.user).toEqual({ ...user, demo: false });
    expect(auth.savedSession()).toEqual(session);
    expect(await auth.getToken()).toBe(token);
    expect(server).toHaveBeenCalledTimes(1);
  });

  it('opens with the last session when there is no network', async () => {
    server.mockReturnValueOnce(Response.json({ user }));
    await auth.loadSession();
    server.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    expect((await auth.loadSession())?.user.id).toBe('u1');
  });

  it('forgets a session that ended in another device', async () => {
    server.mockReturnValueOnce(Response.json({ user }));
    await auth.loadSession();
    const seen = vi.fn();
    auth.onSessionChange(seen);
    server.mockReturnValueOnce(Response.json(null));
    await auth.loadSession();
    expect(seen).toHaveBeenCalledWith(null);
    expect(auth.savedSession()).toBeNull();
  });

  it('trades the code from Google for the session', async () => {
    window.history.replaceState(
      {},
      '',
      '/myfinance/auth/callback?neon_auth_session_verifier=a%2Bb',
    );
    server.mockReturnValue(Response.json({ user }));
    await auth.loadSession();
    expect(server.mock.calls[0]![0]).toBe('/api/auth/get-session?neon_auth_session_verifier=a%2Bb');
  });
});

describe('getToken', () => {
  it('asks once for parallel requests and renews an expired one', async () => {
    server.mockImplementation(() => Response.json({ token: jwt(10) }));
    await Promise.all([auth.getToken(), auth.getToken()]);
    expect(server).toHaveBeenCalledTimes(1);
    await auth.getToken();
    expect(server).toHaveBeenCalledTimes(2);
  });

  it('signs the screen out when the session is over', async () => {
    const seen = vi.fn();
    auth.onSessionChange(seen);
    server.mockReturnValue(Response.json({ code: 'UNAUTHORIZED' }, { status: 401 }));
    await expect(auth.getToken()).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    expect(seen).toHaveBeenCalledWith(null);
  });
});

it('knows a demo account by its address', async () => {
  server.mockReturnValue(Response.json({ user: { ...user, email: 'demo-1@demo.invalid' } }));
  await auth.signIn('demo-1@demo.invalid', 'x');
  expect(auth.savedSession()?.user.demo).toBe(true);
});

it('tells too many attempts apart from other errors', async () => {
  server.mockReturnValue(new Response('', { status: 429 }));
  await expect(auth.signIn('a@b.c', 'x')).rejects.toMatchObject({ code: 'RATE_LIMIT' });
});
