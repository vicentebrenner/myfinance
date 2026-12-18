const loading = new Map<string, Promise<void>>();

/** Carrega um script externo uma vez; se falhar, a próxima chamada tenta de novo. */
export function loadScript(src: string, loaded: boolean): Promise<void> {
  if (loaded) return Promise.resolve();
  const current = loading.get(src);
  if (current) return current;
  const promise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      loading.delete(src);
      reject(new Error(src));
    };
    document.head.append(script);
  });
  loading.set(src, promise);
  return promise;
}
