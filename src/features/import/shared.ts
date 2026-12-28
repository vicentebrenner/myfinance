import { BASENAME } from '../../app/basename';

const CACHE = 'compartilhado';

/** No app instalado, o service worker recebe o arquivo que outro app compartilha. */
export async function prepareSharing() {
  if (!('serviceWorker' in navigator) || !matchMedia('(display-mode: standalone)').matches) return;
  await navigator.serviceWorker.register(`${BASENAME}/sw.js`);
}

/** O arquivo compartilhado, uma vez só: depois de ler, ele sai do aparelho. */
export async function takeShared(): Promise<File | undefined> {
  if (!('caches' in window)) return;
  const response = await (await caches.open(CACHE)).match('arquivo');
  await caches.delete(CACHE);
  if (!response) return;
  const name = decodeURIComponent(response.headers.get('x-name') ?? '');
  return new File([await response.blob()], name);
}
