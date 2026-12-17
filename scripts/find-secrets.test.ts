import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { findSecrets } from './find-secrets.mjs';

const jwt = (payload: object) =>
  ['eyJhbGciOiJIUzI1NiJ9', Buffer.from(JSON.stringify(payload)).toString('base64url'), 'sig'].join(
    '.',
  );

let dir = '';
function distWith(content: string) {
  dir = mkdtempSync(join(tmpdir(), 'dist-'));
  writeFileSync(join(dir, 'index.js'), content);
  return dir;
}
afterEach(() => dir && rmSync(dir, { recursive: true, force: true }));

describe('findSecrets', () => {
  it('flags a legacy service_role JWT even though the role is base64-encoded', () => {
    expect(findSecrets(distWith(`const k="${jwt({ role: 'service_role' })}"`))).not.toEqual([]);
  });

  it('accepts the public anon JWT', () => {
    expect(findSecrets(distWith(`const k="${jwt({ role: 'anon' })}"`))).toEqual([]);
  });

  it('flags plain secret markers', () => {
    expect(findSecrets(distWith('x="sb_secret_abc"'))).not.toEqual([]);
  });

  it('fails when the folder does not exist', () => {
    expect(() => findSecrets(join(tmpdir(), 'nao-existe-dist'))).toThrow();
  });
});
