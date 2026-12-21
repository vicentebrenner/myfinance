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
      // Chaves do Google Play: a usada muda com a versão do Android
      '72:31:DF:87:0C:F3:3A:DE:C4:D6:AC:E9:D5:BB:9B:14:6A:38:8F:F1:9F:6D:3D:4E:AE:30:85:38:BB:7E:86:2F',
      '51:D2:5F:7E:23:B3:70:16:35:A2:29:4A:17:1D:3E:7E:A2:9B:04:D6:F1:C1:71:E0:7A:06:73:E6:1C:9B:AA:DF',
      'AF:59:0F:A7:33:D1:20:7F:5B:75:C0:94:3F:33:AA:9C:31:ED:1D:F7:99:F1:66:DB:81:6A:8E:6A:5A:5F:2A:8E',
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
