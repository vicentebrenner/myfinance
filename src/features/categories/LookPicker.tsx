import { Icon } from '../../components/Icon';
import { tr } from '../../lib/i18n';
import { CATEGORY_ICONS, colorLook, COLORS } from './look';

export interface Look {
  color: string;
  icon: string;
}

const option =
  'flex size-11 items-center justify-center rounded-full transition aria-pressed:outline-2 aria-pressed:outline-offset-2 aria-pressed:outline-primary';

/** Escolha de cor e ícone da categoria. */
export function LookPicker({ look, onChange }: { look: Look; onChange: (look: Look) => void }) {
  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label={tr('Cor', 'Color')} className="flex flex-wrap gap-2">
        {COLORS.map((color) => (
          <button
            key={color}
            type="button"
            aria-label={colorLook(color).label}
            title={colorLook(color).label}
            aria-pressed={look.color === color}
            onClick={() => onChange({ ...look, color })}
            className={`${option} text-white dark:text-[#0b110e] ${colorLook(color).bg}`}
          >
            {look.color === color && <Icon name="check" />}
          </button>
        ))}
      </div>
      <div role="group" aria-label={tr('Ícone', 'Icon')} className="flex flex-wrap gap-2">
        {CATEGORY_ICONS.map(({ icon, label }) => (
          <button
            key={icon}
            type="button"
            aria-label={label}
            title={label}
            aria-pressed={look.icon === icon}
            onClick={() => onChange({ ...look, icon })}
            className={`${option} bg-fill`}
          >
            <Icon name={icon} />
          </button>
        ))}
      </div>
    </div>
  );
}
