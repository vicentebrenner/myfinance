import type { ReactNode } from 'react';

export interface Slice {
  key: string;
  value: number;
  /** Classe `stroke-*` da fatia. */
  className: string;
  /** Atalho de mouse e toque; o caminho acessível fica na lista ao lado. */
  onClick?: (() => void) | undefined;
}

const R = 42;
const GAP = 1.5;

/** Rosca: cada fatia é um arco; o texto do meio vem em `children`. Decorativa: os números ficam na lista ao lado. */
export function Donut({ slices, children }: { slices: Slice[]; children?: ReactNode }) {
  const total = slices.reduce((sum, s) => sum + s.value, 0);
  const visible = slices.filter((s) => s.value > 0);
  return (
    <div className="relative mx-auto aspect-square w-full max-w-56">
      <svg viewBox="0 0 100 100" aria-hidden="true" className="-rotate-90">
        <circle cx="50" cy="50" r={R} fill="none" strokeWidth="12" className="stroke-track" />
        {visible.map((s, i) => {
          const start = (visible.slice(0, i).reduce((sum, v) => sum + v.value, 0) / total) * 100;
          const size = (s.value / total) * 100;
          const gap = visible.length > 1 ? Math.min(GAP, size / 2) : 0;
          return (
            <circle
              key={s.key}
              cx="50"
              cy="50"
              r={R}
              fill="none"
              strokeWidth="12"
              pathLength="100"
              strokeDasharray={`${size - gap} ${100 - size + gap}`}
              strokeDashoffset={-start}
              onClick={s.onClick}
              className={`transition-all duration-500 ${s.className} ${s.onClick ? 'cursor-pointer hover:opacity-80' : ''}`}
            />
          );
        })}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-8 text-center">
        {children}
      </div>
    </div>
  );
}

/** Anel de progresso de 0 a 100. */
export function Ring({
  percent,
  label,
  className = 'stroke-primary',
  size = 'size-20',
  children,
}: {
  percent: number;
  label: string;
  className?: string;
  size?: string;
  children?: ReactNode;
}) {
  const value = Math.max(0, Math.min(100, percent));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={`relative shrink-0 ${size}`}
    >
      <svg viewBox="0 0 100 100" aria-hidden="true" className="-rotate-90">
        <circle cx="50" cy="50" r={R} fill="none" strokeWidth="10" className="stroke-track" />
        {value > 0 && (
          <circle
            cx="50"
            cy="50"
            r={R}
            fill="none"
            strokeWidth="10"
            strokeLinecap="round"
            pathLength="100"
            strokeDasharray={`${value} 100`}
            className={`transition-all duration-500 ${className}`}
          />
        )}
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  );
}

export interface Column {
  key: string;
  label: string;
  /** Uma barra por valor, na ordem das séries. */
  values: number[];
  /** Nome do botão da coluna, quando dá para escolher. */
  name?: string;
}

const H = 100;

/** Colunas por mês. Valor negativo desce da linha do zero. */
export function Columns({
  data,
  series,
  summary,
  selected,
  onSelect,
}: {
  data: Column[];
  series: { label: string; className: string }[];
  /** O gráfico em palavras, para leitores de tela. */
  summary: string;
  selected?: string | undefined;
  onSelect?: (key: string) => void;
}) {
  const all = data.flatMap((d) => d.values);
  const max = Math.max(0, ...all);
  const min = Math.min(0, ...all);
  const span = max - min || 1;
  const zero = (max / span) * H;
  const slot = 100 / Math.max(data.length, 1);
  const bar = Math.min(7, (slot * 0.7) / series.length);
  return (
    <figure className="flex flex-col gap-2">
      <div className="relative flex flex-col gap-2">
        {/* Os botões ficam atrás do desenho, que deixa o toque passar. */}
        {onSelect && (
          <div className="absolute inset-x-0 -inset-y-1 flex">
            {data.map((d) => (
              <button
                key={d.key}
                type="button"
                aria-label={d.name ?? d.label}
                aria-pressed={d.key === selected}
                onClick={() => onSelect(d.key)}
                className="flex-1 rounded-xl transition hover:bg-muted/10 aria-pressed:bg-muted/15"
              />
            ))}
          </div>
        )}
        <svg
          viewBox={`0 0 100 ${H}`}
          preserveAspectRatio="none"
          role="img"
          aria-label={summary}
          className="pointer-events-none relative h-40 w-full"
        >
          {data.map((d, i) =>
            d.values.map((v, j) => {
              const height = Math.max((Math.abs(v) / span) * H, v === 0 ? 0 : 1);
              const x = slot * i + slot / 2 - (bar * series.length) / 2 + bar * j;
              return (
                <rect
                  key={`${d.key}-${j}`}
                  x={x + 0.4}
                  y={v >= 0 ? zero - height : zero}
                  width={bar - 0.8}
                  height={height}
                  rx="1"
                  className={`transition-all duration-500 ${series[j]!.className}`}
                />
              );
            }),
          )}
          <line
            x1="0"
            x2="100"
            y1={zero}
            y2={zero}
            vectorEffect="non-scaling-stroke"
            className="stroke-border"
          />
        </svg>
        <div
          aria-hidden="true"
          className="pointer-events-none relative flex text-center text-xs text-muted"
        >
          {data.map((d) => (
            <span key={d.key} className="flex-1">
              {d.label}
            </span>
          ))}
        </div>
      </div>
      {series.length > 1 && (
        <figcaption className="flex flex-wrap justify-center gap-4 text-xs text-muted">
          {series.map((s) => (
            <span key={s.label} className="flex items-center gap-1.5">
              <svg viewBox="0 0 10 10" aria-hidden="true" className="size-2.5">
                <circle cx="5" cy="5" r="5" className={s.className} />
              </svg>
              {s.label}
            </span>
          ))}
        </figcaption>
      )}
    </figure>
  );
}
