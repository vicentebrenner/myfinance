export const SITE = 'https://myfinance.vicentebrenner.com';

// O app responde na raiz do subdomínio e em /myfinance no endereço antigo e no local.
export const BASENAME = window.location.hostname.startsWith('myfinance.') ? '' : '/myfinance';
