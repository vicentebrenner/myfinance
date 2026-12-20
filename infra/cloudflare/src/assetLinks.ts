// O app do Android só abre o site em tela cheia se o domínio confirmar a assinatura dele.
const APP = {
  relation: [
    'delegate_permission/common.handle_all_urls',
    'delegate_permission/common.use_as_origin',
  ],
  target: {
    namespace: 'android_app',
    package_name: 'com.vicentebrenner.myfinance',
    sha256_cert_fingerprints: [
      // Chave de envio
      'E8:1B:B7:E3:F6:7E:5C:E6:41:2C:EF:10:40:F4:A4:CF:D9:B8:8F:B0:A0:2E:A5:0B:4E:66:B1:2C:9C:73:6F:EE',
    ],
  },
};

export const ASSET_LINKS = '/.well-known/assetlinks.json';

/** O arquivo é um só para o domínio: mantém o que o site da raiz publicar e soma o MyFinance. */
export async function assetLinks(root: Response): Promise<Response> {
  let others: unknown = [];
  if (root.ok) others = await root.json().catch(() => []);
  return Response.json([...(Array.isArray(others) ? others : []), APP], {
    headers: { 'cache-control': 'public, max-age=3600' },
  });
}
