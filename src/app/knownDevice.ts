const KNOWN_DEVICE = 'myfinance.known-device';

/** Alguém já entrou neste aparelho? Quem volta vai para Entrar; quem nunca veio, para a página inicial. */
export function isKnownDevice(): boolean {
  return localStorage.getItem(KNOWN_DEVICE) !== null;
}

export function rememberDevice() {
  localStorage.setItem(KNOWN_DEVICE, '1');
}
