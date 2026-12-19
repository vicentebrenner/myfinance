export interface KeyPair {
  publicKey: string;
  privateKey: string;
}

const utf8 = (text: string) => new TextEncoder().encode(text);

export function b64(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

export function unb64(text: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
}

function join(...parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

function jwk({ publicKey, privateKey }: KeyPair) {
  const raw = unb64(publicKey);
  return {
    kty: 'EC',
    crv: 'P-256',
    x: b64(raw.slice(1, 33)),
    y: b64(raw.slice(33)),
    d: privateKey,
  };
}

async function hkdf(
  salt: Uint8Array<ArrayBuffer>,
  secret: Uint8Array<ArrayBuffer>,
  info: Uint8Array<ArrayBuffer>,
  size: number,
) {
  const key = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits']);
  const params = { name: 'HKDF', hash: 'SHA-256', salt, info };
  return new Uint8Array(await crypto.subtle.deriveBits(params, key, size * 8));
}

async function newKeyPair(): Promise<KeyPair> {
  const pair = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, [
    'deriveBits',
  ])) as CryptoKeyPair;
  const raw = (await crypto.subtle.exportKey('raw', pair.publicKey)) as ArrayBuffer;
  const exported = (await crypto.subtle.exportKey('jwk', pair.privateKey)) as JsonWebKey;
  return { publicKey: b64(new Uint8Array(raw)), privateKey: exported.d! };
}

/** Corpo cifrado para o aparelho (RFC 8291, aes128gcm): quem entrega o aviso não consegue ler. */
export async function encrypt(
  text: string,
  device: { p256dh: string; auth: string },
  fixed?: { salt: Uint8Array<ArrayBuffer>; server: KeyPair },
): Promise<Uint8Array<ArrayBuffer>> {
  const salt = fixed?.salt ?? crypto.getRandomValues(new Uint8Array(16));
  const server = fixed?.server ?? (await newKeyPair());
  const curve = { name: 'ECDH', namedCurve: 'P-256' };
  const theirs = unb64(device.p256dh);
  const ours = unb64(server.publicKey);

  const privateKey = await crypto.subtle.importKey('jwk', jwk(server), curve, false, [
    'deriveBits',
  ]);
  const publicKey = await crypto.subtle.importKey('raw', theirs, curve, false, []);
  const shared = new Uint8Array(
    // Os tipos do Workers chamam o campo de "$public", mas em execução ele é "public".
    await crypto.subtle.deriveBits({ name: 'ECDH', public: publicKey } as never, privateKey, 256),
  );

  const secret = await hkdf(
    unb64(device.auth),
    shared,
    join(utf8('WebPush: info\0'), theirs, ours),
    32,
  );
  const contentKey = await hkdf(salt, secret, utf8('Content-Encoding: aes128gcm\0'), 16);
  const iv = await hkdf(salt, secret, utf8('Content-Encoding: nonce\0'), 12);
  const aes = await crypto.subtle.importKey('raw', contentKey, 'AES-GCM', false, ['encrypt']);
  const body = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    aes,
    join(utf8(text), new Uint8Array([2])),
  );
  const recordSize = new Uint8Array([0, 0, 16, 0]);
  return join(salt, recordSize, new Uint8Array([ours.length]), ours, new Uint8Array(body));
}

/** Prova ao serviço de push que o aviso é nosso (VAPID, RFC 8292). */
export async function vapidHeader(endpoint: string, keys: KeyPair): Promise<string> {
  const part = (value: object) => b64(utf8(JSON.stringify(value)));
  const claims = {
    aud: new URL(endpoint).origin,
    exp: Math.floor(Date.now() / 1000) + 12 * 3600,
    sub: 'mailto:contato@vicentebrenner.com',
  };
  const unsigned = `${part({ typ: 'JWT', alg: 'ES256' })}.${part(claims)}`;
  const key = await crypto.subtle.importKey(
    'jwk',
    jwk(keys),
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    key,
    utf8(unsigned),
  );
  return `vapid t=${unsigned}.${b64(new Uint8Array(signature))}, k=${keys.publicKey}`;
}
