import logoDark from '../assets/logo-dark.svg';
import logoLight from '../assets/logo-light.svg';

/** Wordmark nos dois temas. O nome acessível fica no elemento que envolve (link ou título). */
export function Logo() {
  return (
    <>
      <img src={logoLight} alt="" className="h-8 max-[350px]:h-6 md:h-10 dark:hidden" />
      <img src={logoDark} alt="" className="hidden h-8 max-[350px]:h-6 md:h-10 dark:block" />
    </>
  );
}
