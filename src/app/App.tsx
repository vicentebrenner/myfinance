import logoDark from '../assets/logo-dark.svg';
import logoLight from '../assets/logo-light.svg';
import { ThemeToggle } from './ThemeToggle';

export function App() {
  return (
    <div className="min-h-dvh bg-bg text-text">
      <header className="flex items-center justify-between border-b border-border bg-surface px-5 py-3">
        <h1 aria-label="MyFinance" className="m-0">
          <img src={logoLight} alt="" className="h-7 dark:hidden" />
          <img src={logoDark} alt="" className="hidden h-7 dark:block" />
        </h1>
        <ThemeToggle />
      </header>
      <main className="mx-auto max-w-3xl px-5 py-10">
        <p className="text-muted">Em construção.</p>
      </main>
    </div>
  );
}
