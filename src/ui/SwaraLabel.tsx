import { getSwaraAccessibleName, getSwaraMeta } from '../music/swaras';
import type { SwaraSymbol } from '../music/types';

interface SwaraLabelProps {
  swara: SwaraSymbol;
  octave?: number;
  devanagari: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_MAP = {
  xs: 'text-xs leading-none',
  sm: 'text-sm leading-none',
  md: 'text-base leading-none',
  lg: 'text-xl leading-none',
  xl: 'text-2xl leading-none',
};

/**
 * Renders a swara with authentic Hindustani typographic marks:
 * - komal (r g d n): underline below
 * - tivra (M): vertical mark above
 * - mandra (.): dot below
 * - taar ('): dot above
 * Or Devanagari script when toggled.
 */
export function SwaraLabel({
  swara,
  octave = 0,
  devanagari,
  size = 'md',
  className = '',
}: SwaraLabelProps) {
  const meta = getSwaraMeta(swara);
  const label = devanagari ? meta.devanagari : meta.baseName;
  const showLatinKomal = !devanagari && meta.quality === 'komal';
  const showLatinTivra = !devanagari && meta.quality === 'tivra';

  return (
    <span
      className={`relative inline-flex flex-col items-center justify-center font-bold select-none ${
        devanagari ? 'font-devanagari' : ''
      } ${SIZE_MAP[size]} ${className}`}
      aria-label={getSwaraAccessibleName(swara, octave)}
    >
      {/* Taar dot or Tivra mark above */}
      <span className="flex h-[0.42em] items-end justify-center gap-[1px] leading-none">
        {octave > 0 && (
          <span className="inline-block h-[0.22em] w-[0.22em] rounded-full bg-current" />
        )}
        {showLatinTivra && (
          <span className="inline-block h-[0.38em] w-[0.11em] rounded-full bg-current" />
        )}
      </span>

      <span className={showLatinKomal ? 'border-b-[1.8px] border-current pb-[0.06em]' : ''}>
        {label}
      </span>

      {/* Mandra dot below */}
      <span className="flex h-[0.34em] items-start justify-center pt-[0.08em] leading-none">
        {octave < 0 && (
          <span className="inline-block h-[0.22em] w-[0.22em] rounded-full bg-current" />
        )}
      </span>
    </span>
  );
}
