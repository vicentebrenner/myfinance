import { describe, expect, it } from 'vitest';
import { pageStatus } from './pages';

const HTML = 'text/html; charset=utf-8';

describe('pageStatus', () => {
  it.each(['/', '/entrar', '/entrar/', '/Entrar', '/caixinhas/123', '/configuracoes/categorias'])(
    'keeps 200 for %s',
    (path) => expect(pageStatus(path, 200, HTML)).toBe(200),
  );

  it.each(['/nao-existe', '/caixinhas/1/2', '/assets/velho.js', '/imagem.png'])(
    'turns %s into 404 when the app HTML comes back',
    (path) => expect(pageStatus(path, 200, HTML)).toBe(404),
  );

  it('leaves real files and other answers alone', () => {
    expect(pageStatus('/robots.txt', 200, 'text/plain')).toBe(200);
    expect(pageStatus('/googlea7c1c786e1ed424f.html', 200, HTML)).toBe(200);
    expect(pageStatus('/nao-existe', 304, null)).toBe(304);
    expect(pageStatus('/entrar', 502, HTML)).toBe(502);
  });
});
