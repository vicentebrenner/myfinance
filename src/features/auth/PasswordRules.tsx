import { Icon } from '../../components/Icon';
import { tr } from '../../lib/i18n';

const RULES: { label: string; test: (password: string) => boolean }[] = [
  { label: tr('8 caracteres', '8 characters'), test: (p) => p.length >= 8 },
  { label: tr('uma letra', 'one letter'), test: (p) => /[A-Za-z]/.test(p) },
  { label: tr('um número', 'one number'), test: (p) => /\d/.test(p) },
];

/** Regras da senha, que vão ficando verdes enquanto a pessoa digita. */
export function PasswordRules({ password }: { password: string }) {
  return (
    <ul
      aria-label={tr('A senha precisa ter', 'The password needs')}
      className="-mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm"
    >
      {RULES.map((rule) => {
        const ok = rule.test(password);
        return (
          <li
            key={rule.label}
            className={`flex items-center gap-1 ${ok ? 'font-medium text-primary' : 'text-muted'}`}
          >
            <Icon name="check" className={`size-4 ${ok ? '' : 'opacity-40'}`} />
            {rule.label}
            {ok && <span className="sr-only">{tr(': ok', ': done')}</span>}
          </li>
        );
      })}
    </ul>
  );
}
