import type { Lang } from '../lib/i18n';

/** Bandeira redonda do idioma. Vai sempre com o nome ao lado. */
export function Flag({ lang }: { lang: Lang }) {
  return (
    <span aria-hidden="true" className="size-5 shrink-0 overflow-hidden rounded-full">
      {lang === 'pt' ? (
        <svg viewBox="0 0 20 20">
          <rect width="20" height="20" fill="#009739" />
          <path d="M10 3 18 10 10 17 2 10Z" fill="#FEDD00" />
          <circle cx="10" cy="10" r="3.6" fill="#012169" />
        </svg>
      ) : (
        <svg viewBox="0 0 20 20">
          <rect width="20" height="20" fill="#fff" />
          <path
            d="M0 1.5h20M0 4.6h20M0 7.7h20M0 10.8h20M0 13.9h20M0 17h20"
            stroke="#B22234"
            strokeWidth="1.55"
          />
          <rect width="10" height="9.3" fill="#3C3B6E" />
          <path
            d="M2 2h.01M5 2h.01M8 2h.01M3.5 4.5h.01M6.5 4.5h.01M2 7h.01M5 7h.01M8 7h.01"
            stroke="#fff"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </svg>
      )}
    </span>
  );
}
