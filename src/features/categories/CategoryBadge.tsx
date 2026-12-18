import { Icon, type IconName } from '../../components/Icon';
import { categoryIcon, colorLook } from './look';

/** Ícone branco na cor da categoria, igual no app todo. */
export function CategoryBadge({
  color,
  icon,
  size = 'md',
}: {
  color: string | undefined;
  icon: string | IconName | undefined;
  size?: 'sm' | 'md';
}) {
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center text-white dark:text-[#0b110e] ${colorLook(color).bg} ${size === 'sm' ? 'size-6 rounded-lg' : 'size-10 rounded-xl'}`}
    >
      <Icon name={categoryIcon(icon)} className={size === 'sm' ? 'size-4' : 'size-5.5'} />
    </span>
  );
}
