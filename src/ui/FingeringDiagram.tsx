import { useId } from 'react';
import { AlertTriangle, Wind } from 'lucide-react';
import { getBreathDescription, getBreathHint, getFingering } from '../data/fingerings';
import { getSwaraMeta } from '../music/swaras';
import type { HoleState, NoteEvent } from '../music/types';
import { SwaraLabel } from './SwaraLabel';

interface FingeringDiagramProps {
  note: NoteEvent | null;
  label: string;
  size: 'large' | 'small';
  devanagari: boolean;
}

function HoleCircle({
  state,
  cx,
  cy,
  r,
  index,
  accent,
  prefix,
}: {
  state: HoleState;
  cx: number;
  cy: number;
  r: number;
  index: number;
  accent: string;
  prefix: string;
}) {
  const clipId = `${prefix}-half-${index}`;
  return (
    <g>
      {state === 'X' && (
        <circle cx={cx} cy={cy} r={r} fill={accent} stroke="#f0ede6" strokeWidth={1.6} />
      )}
      {state === 'O' && (
        <circle cx={cx} cy={cy} r={r} fill="#0c1017" stroke="#9aa4b2" strokeWidth={1.8} />
      )}
      {state === 'H' && (
        <>
          <defs>
            <clipPath id={clipId}>
              <rect x={cx - r - 1} y={cy - r - 1} width={r + 1} height={r * 2 + 2} />
            </clipPath>
          </defs>
          <circle cx={cx} cy={cy} r={r} fill="#0c1017" stroke="#e6b86a" strokeWidth={1.8} />
          <circle cx={cx} cy={cy} r={r - 0.5} fill={accent} clipPath={`url(#${clipId})`} />
          <line
            x1={cx}
            y1={cy - r}
            x2={cx}
            y2={cy + r}
            stroke="#e6b86a"
            strokeWidth={1.4}
          />
        </>
      )}
    </g>
  );
}

export function FingeringDiagram({
  note,
  label,
  size,
  devanagari,
}: FingeringDiagramProps) {
  const isLarge = size === 'large';
  const uid = useId();

  if (!note || !note.swara || note.octave === undefined) {
    return (
      <div
        className={`flex flex-col justify-center rounded-xl border border-[#263142] bg-[#131923] ${
          isLarge ? 'min-h-[104px] flex-1 px-3 py-2.5' : 'min-h-[104px] w-[132px] shrink-0 px-2.5 py-2 sm:w-[168px]'
        }`}
      >
        <div className="text-[11px] font-medium tracking-wide text-[#9aa4b2] uppercase">{label}</div>
        <div className="mt-2 text-sm text-[#6b778a]">Rest / waiting</div>
      </div>
    );
  }

  const meta = getSwaraMeta(note.swara);
  const fingering = getFingering(note.swara);
  const breath = getBreathHint(note.octave);
  const holesLabel = fingering.holes
    .map((h) => (h === 'X' ? 'closed' : h === 'H' ? 'half' : 'open'))
    .join(', ');

  const svgW = isLarge ? 268 : 148;
  const svgH = isLarge ? 56 : 38;
  const tubeY = isLarge ? 12 : 8;
  const tubeH = isLarge ? 28 : 20;
  const holeR = isLarge ? 9.5 : 6.2;
  const blowX = isLarge ? 22 : 14;
  const startX = isLarge ? 64 : 36;
  const spacing = isLarge ? 34 : 18.5;

  const breathColor =
    breath === 'gentle'
      ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
      : breath === 'strong'
        ? 'border-amber-400/35 bg-amber-400/10 text-amber-300'
        : 'border-sky-400/35 bg-sky-400/10 text-sky-300';

  return (
    <div
      className={`rounded-xl border border-[#263142] bg-[#131923] ${
        isLarge ? 'min-w-0 flex-1 px-3 py-2' : 'w-[128px] shrink-0 px-2 py-2 sm:w-[180px]'
      }`}
      aria-label={`${label}: ${meta.symbol}, fingering ${holesLabel}, ${breath} breath`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-semibold tracking-wider text-[#9aa4b2] uppercase">
            {label}
          </span>
          <span
            className="inline-flex min-w-[28px] items-center justify-center rounded-md px-1.5 py-0.5 text-[#0c1017]"
            style={{ backgroundColor: meta.color }}
          >
            <SwaraLabel
              swara={note.swara}
              octave={note.octave}
              devanagari={devanagari}
              size={isLarge ? 'md' : 'sm'}
            />
          </span>
          {note.isOutOfRange && (
            <span
              className="inline-flex items-center gap-1 rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-rose-300"
              title="Outside typical 6-hole bansuri playable range (.P to P')"
            >
              <AlertTriangle className="h-3 w-3" />
              {isLarge ? 'Range' : '!'}
            </span>
          )}
        </div>

        <span
          className={`inline-flex shrink-0 items-center gap-0.5 rounded-full border font-semibold capitalize ${
            isLarge ? 'gap-1 px-2 py-0.5 text-[10px]' : 'px-1.5 py-0.5 text-[9px] sm:gap-1 sm:px-2 sm:text-[10px]'
          } ${breathColor}`}
          title={getBreathDescription(breath)}
        >
          <Wind className={isLarge ? 'h-2.5 w-2.5' : 'hidden h-2.5 w-2.5 sm:inline'} />
          {breath}
        </span>
      </div>

      <div className="mt-1.5 flex items-center justify-between gap-2">
        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          className={isLarge ? 'h-[52px] w-full max-w-[300px]' : 'h-[36px] w-full'}
          role="img"
          aria-label={`Bansuri holes 1 to 6: ${fingering.pattern}`}
        >
          {/* Warm bamboo body */}
          <rect
            x={4}
            y={tubeY}
            width={svgW - 8}
            height={tubeH}
            rx={tubeH / 2}
            fill="#2b2419"
            stroke="#6e5736"
            strokeWidth={1.3}
          />
          {/* Subtle cork band near blowing hole */}
          <line
            x1={blowX + (isLarge ? 18 : 9)}
            y1={tubeY}
            x2={blowX + (isLarge ? 18 : 9)}
            y2={tubeY + tubeH}
            stroke="#8a6c41"
            strokeWidth={1.2}
          />
          {/* Blowing hole */}
          <ellipse
            cx={blowX}
            cy={tubeY + tubeH / 2}
            rx={isLarge ? 6.5 : 4}
            ry={isLarge ? 4.8 : 3}
            fill="#0c1017"
            stroke="#b59460"
            strokeWidth={1.2}
          />
          {/* Six finger holes, 1 (blowing end) to 6 (far end) */}
          {fingering.holes.map((state, idx) => {
            const cx = startX + idx * spacing;
            const cy = tubeY + tubeH / 2;
            return (
              <g key={idx}>
                <HoleCircle
                  state={state}
                  cx={cx}
                  cy={cy}
                  r={holeR}
                  index={idx}
                  accent={meta.color}
                  prefix={uid}
                />
                {isLarge && (
                  <text
                    x={cx}
                    y={tubeY + tubeH + 12}
                    textAnchor="middle"
                    fontSize="9"
                    fill="#9aa4b2"
                    fontWeight="600"
                  >
                    {idx + 1}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {isLarge && (
          <div className="hidden shrink-0 flex-col items-end text-right text-[10px] text-[#9aa4b2] sm:flex">
            <span className="font-mono text-xs font-semibold tracking-widest text-[#f0ede6]">
              {fingering.pattern}
            </span>
            <span>X closed · H half · O open</span>
          </div>
        )}
      </div>
    </div>
  );
}
