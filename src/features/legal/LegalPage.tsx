import { NavLink } from 'react-router';
import type { ReactNode } from 'react';
import { LangToggle } from '../profile/LangToggle';
import { lang, tr } from '../../lib/i18n';

const CONTACT = 'contato@vicentebrenner.com';

export interface LegalSection {
  id: string;
  title: string;
  content: ReactNode;
}

const TABS = [
  { to: '/privacidade', label: tr('Privacidade', 'Privacy') },
  { to: '/termos', label: tr('Termos', 'Terms') },
];

export function LegalPage({
  title,
  date,
  intro,
  sections,
}: {
  title: string;
  date: string;
  intro: ReactNode;
  sections: LegalSection[];
}) {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <nav
          aria-label={tr('Documentos', 'Documents')}
          className="inline-flex rounded-full bg-fill p-1"
        >
          {TABS.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              className={({ isActive }) =>
                `flex min-h-10 items-center rounded-full px-5 font-medium ${isActive ? 'bg-surface shadow-card' : 'text-muted'}`
              }
            >
              {t.label}
            </NavLink>
          ))}
        </nav>
        <LangToggle />
      </div>
      <div className="grid items-start gap-8 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <nav
          aria-label={tr('Nesta página', 'On this page')}
          className="sticky top-24 hidden flex-col gap-1 lg:flex"
        >
          {sections.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              className="rounded-xl px-3 py-2 text-sm font-medium text-muted hover:bg-fill hover:text-text"
            >
              {s.title}
            </a>
          ))}
        </nav>
        <article className="rounded-card bg-surface p-6 leading-relaxed shadow-card sm:p-10">
          <header className="mb-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
            <h1 className="text-3xl font-bold">{title}</h1>
            <p className="text-sm text-muted">{date}</p>
          </header>
          <div className="flex max-w-[68ch] flex-col gap-4 [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-1.5 [&_ul]:pl-5">
            {intro}
            {sections.map((s) => (
              <section key={s.id} id={s.id} className="flex scroll-mt-24 flex-col gap-2 pt-2">
                <h2 className="text-xl font-semibold">{s.title}</h2>
                {s.content}
              </section>
            ))}
            {lang === 'en' && (
              <p className="text-sm text-muted">
                If the two versions differ, the Portuguese one applies.
              </p>
            )}
          </div>
        </article>
      </div>
    </main>
  );
}

export function ContactLink() {
  return (
    <a href={`mailto:${CONTACT}`} className="font-medium text-primary underline">
      {CONTACT}
    </a>
  );
}
