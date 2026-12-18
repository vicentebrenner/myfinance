import { useRef, useState } from 'react';
import { errorMessage } from '../lib/errors';

/** Envio de formulário: ignora o duplo clique e guarda a mensagem quando falha. */
export function useSubmit() {
  const sending = useRef(false);
  const [failure, setFailure] = useState<string>();

  async function send(action: () => Promise<void>) {
    if (sending.current) return;
    sending.current = true;
    setFailure(undefined);
    try {
      await action();
    } catch (e) {
      setFailure(errorMessage(e));
    } finally {
      sending.current = false;
    }
  }

  return { failure, send };
}
