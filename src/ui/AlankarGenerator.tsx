import { useMemo, useState } from 'react';
import { Play, Plus, Sparkles } from 'lucide-react';
import { RAAGS } from '../data/pieces';
import { ALANKAR_PRESETS, generateAlankar, type AlankarPresetId } from '../music/alankar';
import { parseNotation } from '../music/parser';
import type { Piece } from '../music/types';

interface AlankarGeneratorProps {
  onPlayPiece: (piece: Piece) => void;
  onSavePiece: (piece: Piece) => void;
}

export function AlankarGenerator({ onPlayPiece, onSavePiece }: AlankarGeneratorProps) {
  const [raagId, setRaagId] = useState('bilawal');
  const [presetId, setPresetId] = useState<AlankarPresetId>('pairs');
  const [customPattern, setCustomPattern] = useState('1213');
  const [bpm, setBpm] = useState(72);

  const selectedRaag = RAAGS.find((r) => r.id === raagId) ?? RAAGS[0];
  const activePattern =
    presetId === 'custom'
      ? customPattern
      : ALANKAR_PRESETS.find((p) => p.id === presetId)?.pattern ?? '1';

  const result = useMemo(
    () => generateAlankar(selectedRaag.aroha, selectedRaag.avaroha, activePattern),
    [selectedRaag, activePattern]
  );

  const parsed = useMemo(() => parseNotation(result.notation), [result.notation]);

  const buildPiece = (): Piece => {
    const presetLabel =
      presetId === 'custom'
        ? `Pattern ${customPattern.trim()}`
        : ALANKAR_PRESETS.find((p) => p.id === presetId)?.label ?? 'Alankar';
    const now = Date.now();
    return {
      id: `alankar-${selectedRaag.id}-${presetId}-${now.toString(36)}`,
      title: `${selectedRaag.name} Alankar — ${presetLabel}`,
      type: 'alankar',
      raag: selectedRaag.name,
      difficulty: activePattern.length >= 3 ? 'intermediate' : 'beginner',
      bpm,
      sa: 'Medium G',
      beatsPerBar: Math.max(2, Math.min(8, activePattern.replace(/\D/g, '').length || 4)),
      notation: result.notation,
      tags: ['alankar', selectedRaag.name.toLowerCase()],
      builtIn: false,
      createdAt: now,
      updatedAt: now,
    };
  };

  return (
    <div className="rounded-2xl border border-[#263142] bg-[#131923] p-3.5">
      <div className="flex items-center gap-2 text-sm font-semibold text-[#f0ede6]">
        <Sparkles className="h-4 w-4 text-[#e6b86a]" />
        <span>Alankar Generator</span>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <label>
          <span className="text-[11px] font-medium text-[#9aa4b2]">Scale / Raag</span>
          <select
            value={raagId}
            onChange={(e) => setRaagId(e.target.value)}
            className="mt-1 h-10 w-full rounded-xl border border-[#2b374b] bg-[#0f1520] px-2.5 text-sm text-[#f0ede6] focus:border-[#e6b86a] focus:outline-none"
          >
            {RAAGS.map((r) => (
              <option key={r.id} value={r.id} className="bg-[#131923]">
                {r.name} ({r.thaat})
              </option>
            ))}
          </select>
        </label>

        <label>
          <span className="text-[11px] font-medium text-[#9aa4b2]">Pattern</span>
          <select
            value={presetId}
            onChange={(e) => setPresetId(e.target.value as AlankarPresetId)}
            className="mt-1 h-10 w-full rounded-xl border border-[#2b374b] bg-[#0f1520] px-2.5 text-sm text-[#f0ede6] focus:border-[#e6b86a] focus:outline-none"
          >
            {ALANKAR_PRESETS.map((p) => (
              <option key={p.id} value={p.id} className="bg-[#131923]">
                {p.label}
              </option>
            ))}
            <option value="custom" className="bg-[#131923]">
              Custom degree pattern…
            </option>
          </select>
        </label>

        <label>
          <span className="text-[11px] font-medium text-[#9aa4b2]">Tempo (BPM)</span>
          <input
            type="number"
            min={30}
            max={200}
            value={bpm}
            onChange={(e) =>
              setBpm(Math.max(30, Math.min(200, Math.round(Number(e.target.value) || 72))))
            }
            className="mt-1 h-10 w-full rounded-xl border border-[#2b374b] bg-[#0f1520] px-3 font-mono text-sm text-[#f0ede6] focus:border-[#e6b86a] focus:outline-none"
          />
        </label>
      </div>

      {presetId === 'custom' && (
        <label className="mt-2.5 block">
          <span className="text-[11px] font-medium text-[#9aa4b2]">
            Custom degree pattern (digits 1–8, e.g. <code>1213</code> or <code>1 3 2</code>)
          </span>
          <input
            type="text"
            value={customPattern}
            onChange={(e) => setCustomPattern(e.target.value)}
            className="mt-1 h-10 w-full rounded-xl border border-[#2b374b] bg-[#0f1520] px-3 font-mono text-sm text-[#f0ede6] focus:border-[#e6b86a] focus:outline-none"
            placeholder="1213"
          />
        </label>
      )}

      <div className="mt-3 rounded-xl border border-[#232e40] bg-[#0a0e15] p-2.5">
        {result.error ? (
          <p className="text-xs text-rose-300">{result.error}</p>
        ) : (
          <>
            <div className="mb-1 flex justify-between text-[11px] text-[#9aa4b2]">
              <span>Generated ascending &amp; descending ({parsed.notes.length} notes)</span>
              <span>{selectedRaag.verifiedByTeacher ? 'Verified' : 'Unverified raag'}</span>
            </div>
            <pre className="max-h-24 overflow-y-auto whitespace-pre-wrap break-words font-mono text-xs text-[#e6e0d4]">
              {result.notation}
            </pre>
          </>
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={Boolean(result.error)}
          onClick={() => onPlayPiece(buildPiece())}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#e6b86a] px-3.5 text-xs font-bold text-[#0c1017] hover:bg-[#f0c87d] disabled:opacity-40"
        >
          <Play className="h-3.5 w-3.5" />
          Practice Now
        </button>
        <button
          type="button"
          disabled={Boolean(result.error)}
          onClick={() => onSavePiece(buildPiece())}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#2b374b] bg-[#1a2232] px-3.5 text-xs font-semibold text-[#f0ede6] hover:border-[#e6b86a]/50 disabled:opacity-40"
        >
          <Plus className="h-3.5 w-3.5" />
          Save to Library
        </button>
      </div>
    </div>
  );
}
