import { describe, expect, it } from 'vitest';
import { b64, encrypt, unb64, vapidHeader } from './webpush';

// Exemplo da RFC 8291, seção 5.
const server = {
  publicKey:
    'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
  privateKey: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
};

describe('encrypt', () => {
  it('matches the example of RFC 8291', async () => {
    const body = await encrypt(
      'When I grow up, I want to be a watermelon',
      {
        p256dh:
          'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
        auth: 'BTBZMqHH6r4Tts7J_aSIgg',
      },
      { salt: unb64('DGv6ra1nlYgDCS1FRnbzlw'), server },
    );
    expect(b64(body)).toBe(
      'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
    );
  });
});

describe('vapidHeader', () => {
  it('signs a token for the push service', async () => {
    const header = await vapidHeader('https://fcm.googleapis.com/fcm/send/abc', server);
    const [, token = '', k] = /^vapid t=(.+), k=(.+)$/.exec(header)!;
    expect(k).toBe(server.publicKey);
    const [head = '', claims = '', signature = ''] = token.split('.');
    expect(JSON.parse(new TextDecoder().decode(unb64(claims)))).toMatchObject({
      aud: 'https://fcm.googleapis.com',
      sub: 'mailto:contato@vicentebrenner.com',
    });
    const key = await crypto.subtle.importKey(
      'raw',
      unb64(server.publicKey),
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify'],
    );
    const valid = await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      key,
      unb64(signature),
      new TextEncoder().encode(`${head}.${claims}`),
    );
    expect(valid).toBe(true);
  });
});
