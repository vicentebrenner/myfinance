import { BASENAME } from '../../app/basename';
import { loadSupabase } from '../auth/client';
import { VAPID_PUBLIC_KEY } from './vapid';

export type PushState = 'on' | 'off' | 'blocked' | 'install' | 'unsupported';

const registration = () => navigator.serviceWorker.getRegistration(`${BASENAME}/`);

export async function pushState(): Promise<PushState> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    // No iPhone só existe com o app na tela de início.
    return /iPhone|iPad/.test(navigator.userAgent) ? 'install' : 'unsupported';
  }
  if (Notification.permission === 'denied') return 'blocked';
  return (await (await registration())?.pushManager.getSubscription()) ? 'on' : 'off';
}

async function save(subscription: PushSubscription) {
  const { endpoint, keys } = subscription.toJSON();
  const supabase = await loadSupabase();
  const { error } = await supabase.rpc('save_push_subscription', {
    p_endpoint: endpoint!,
    p_p256dh: keys!.p256dh!,
    p_auth: keys!.auth!,
  });
  if (error) throw error;
}

/** Pede a permissão e liga os avisos neste aparelho. Devolve como ficou. */
export async function turnOn(): Promise<PushState> {
  if ((await Notification.requestPermission()) !== 'granted') return pushState();
  await navigator.serviceWorker.register(`${BASENAME}/sw.js`);
  const { pushManager } = await navigator.serviceWorker.ready;
  const subscription = await pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: VAPID_PUBLIC_KEY,
  });
  try {
    await save(subscription);
  } catch (e) {
    await subscription.unsubscribe();
    throw e;
  }
  return 'on';
}

/** `everywhere` tira também os outros aparelhos da conta. */
export async function turnOff(everywhere = false): Promise<void> {
  const subscription =
    'serviceWorker' in navigator
      ? await (await registration())?.pushManager?.getSubscription()
      : undefined;
  if (!subscription && !everywhere) return;
  const supabase = await loadSupabase();
  const { error } = await supabase.rpc(
    'remove_push_subscription',
    everywhere ? {} : { p_endpoint: subscription!.endpoint },
  );
  await subscription?.unsubscribe();
  if (error) throw error;
}
