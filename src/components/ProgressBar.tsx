const TONES = {
  green: '[&::-webkit-progress-value]:bg-cat-green [&::-moz-progress-bar]:bg-cat-green',
  teal: '[&::-webkit-progress-value]:bg-cat-teal [&::-moz-progress-bar]:bg-cat-teal',
  blue: '[&::-webkit-progress-value]:bg-cat-blue [&::-moz-progress-bar]:bg-cat-blue',
  indigo: '[&::-webkit-progress-value]:bg-cat-indigo [&::-moz-progress-bar]:bg-cat-indigo',
  purple: '[&::-webkit-progress-value]:bg-cat-purple [&::-moz-progress-bar]:bg-cat-purple',
  pink: '[&::-webkit-progress-value]:bg-cat-pink [&::-moz-progress-bar]:bg-cat-pink',
  red: '[&::-webkit-progress-value]:bg-cat-red [&::-moz-progress-bar]:bg-cat-red',
  orange: '[&::-webkit-progress-value]:bg-cat-orange [&::-moz-progress-bar]:bg-cat-orange',
  yellow: '[&::-webkit-progress-value]:bg-cat-yellow [&::-moz-progress-bar]:bg-cat-yellow',
  lime: '[&::-webkit-progress-value]:bg-cat-lime [&::-moz-progress-bar]:bg-cat-lime',
  brown: '[&::-webkit-progress-value]:bg-cat-brown [&::-moz-progress-bar]:bg-cat-brown',
  gray: '[&::-webkit-progress-value]:bg-cat-gray [&::-moz-progress-bar]:bg-cat-gray',
  primary: '[&::-webkit-progress-value]:bg-primary [&::-moz-progress-bar]:bg-primary',
  danger: '[&::-webkit-progress-value]:bg-danger [&::-moz-progress-bar]:bg-danger',
};

export function ProgressBar({
  label,
  value,
  max,
  tone = 'primary',
}: {
  label: string;
  value: number;
  max: number;
  tone?: string | undefined;
}) {
  return (
    <progress
      aria-label={label}
      max={max}
      value={Math.max(0, Math.min(value, max))}
      className={`block h-2.5 w-full appearance-none overflow-hidden rounded-full bg-track [&::-webkit-progress-bar]:bg-track [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:transition-all ${TONES[tone as keyof typeof TONES] ?? TONES.gray}`}
    />
  );
}
