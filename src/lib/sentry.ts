import {
  BrowserClient,
  defaultStackParser,
  makeFetchTransport,
  Scope,
  type ErrorEvent,
} from '@sentry/browser';
import { lang } from './i18n';
import { cleanText } from './report';

/** Monta o evento de novo só com o que pode sair do navegador. */
export function cleanEvent(event: ErrorEvent): ErrorEvent {
  return {
    type: undefined,
    event_id: event.event_id,
    timestamp: event.timestamp,
    platform: event.platform,
    level: event.level,
    environment: event.environment,
    sdk: event.sdk,
    tags: { screen: cleanText(window.location.pathname), lang },
    contexts: { browser: { name: navigator.userAgent } },
    exception: {
      values: event.exception?.values?.map((v) => ({
        type: v.type,
        value: cleanText(v.value ?? ''),
        mechanism: v.mechanism && { type: v.mechanism.type, handled: v.mechanism.handled },
        stacktrace: {
          frames: v.stacktrace?.frames?.map((f) => ({
            filename: f.filename?.replace(/[?#].*/, ''),
            function: f.function,
            lineno: f.lineno,
            colno: f.colno,
            in_app: f.in_app,
          })),
        },
      })),
    },
  };
}

// Sem integrações: nada de cliques, rede ou gravação de tela.
const client = new BrowserClient({
  dsn: import.meta.env.VITE_SENTRY_DSN,
  environment: import.meta.env.MODE,
  transport: makeFetchTransport,
  stackParser: defaultStackParser,
  integrations: [],
  sendClientReports: false,
  // O Sentry não deduz o IP da pessoa.
  dataCollection: { userInfo: false },
  beforeSend: cleanEvent,
});
const scope = new Scope();
scope.setClient(client);
client.init();

export function send(error: Error): void {
  scope.captureException(error);
}
