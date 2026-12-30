import { useState } from 'react';
import {
  BookOpen,
  Download,
  Edit3,
  Languages,
  Music2,
  SlidersHorizontal,
  Volume2,
} from 'lucide-react';
import { FLUTE_NOTE_NAMES, formatHz } from '../music/pitch';
import type { FluteNoteName, FluteScaleConfig, FluteSize, ResolvedSa } from '../music/types';
import { FluteScalePopover } from './FluteScalePopover';

export type AppTab = 'practice' | 'library' | 'editor' | 'io';

interface HeaderBarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  fluteScale: FluteScaleConfig;
  resolvedSa: ResolvedSa;
  overridePieceSa: boolean;
  pieceSaTag?: string;
  devanagari: boolean;
  onChangeScale: (next: FluteScaleConfig) => void;
  onChangeOverride: (override: boolean) => void;
  onToggleDevanagari: () => void;
  onPlaySa: () => void;
}

export function HeaderBar({
  activeTab,
  onSelectTab,
  fluteScale,
  resolvedSa,
  overridePieceSa,
  pieceSaTag,
  devanagari,
  onChangeScale,
  onChangeOverride,
  onToggleDevanagari,
  onPlaySa,
}: HeaderBarProps) {
  const [tuningOpen, setTuningOpen] = useState(false);

  const navItems: Array<{ id: AppTab; label: string; icon: typeof Music2 }> = [
    { id: 'practice', label: 'Play', icon: Music2 },
    { id: 'library', label: 'Library', icon: BookOpen },
    { id: 'editor', label: 'Edit', icon: Edit3 },
    { id: 'io', label: 'Import', icon: Download },
  ];

  return (
    <header className="no-print sticky top-0 z-40 border-b border-[#f1d8c2] bg-white/95 shadow-xs backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 pr-1">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#ea580c] text-white shadow-xs">
              <Music2 className="h-4 w-4" />
            </span>
            <span className="hidden text-sm font-bold tracking-tight text-[#2b1d12] sm:inline">
              Sargam Rain
            </span>
          </div>

          <div
            className="relative flex items-center gap-1 rounded-xl border border-[#f1d8c2] bg-[#fff5ec] px-1.5 py-1"
            aria-label="FLUTE SCALE selector"
          >
            <select
              value={fluteScale.size}
              onChange={(e) =>
                onChangeScale({ ...fluteScale, size: e.target.value as FluteSize })
              }
              className="h-8 rounded-lg bg-transparent px-1.5 text-xs font-semibold text-[#2b1d12] focus:outline-none focus:ring-1 focus:ring-[#ea580c]"
              aria-label="Flute size"
            >
              <option value="Medium" className="bg-white">Medium</option>
              <option value="Bass" className="bg-white">Bass</option>
            </select>
            <select
              value={fluteScale.note}
              onChange={(e) =>
                onChangeScale({ ...fluteScale, note: e.target.value as FluteNoteName })
              }
              className="h-8 rounded-lg bg-transparent px-1.5 text-xs font-bold text-[#c2410c] focus:outline-none focus:ring-1 focus:ring-[#ea580c]"
              aria-label="Flute scale note"
            >
              {FLUTE_NOTE_NAMES.map((note) => (
                <option key={note} value={note} className="bg-white text-[#2b1d12]">
                  {note}
                </option>
              ))}
            </select>

            <span className="hidden border-l border-[#efd0b5] pl-2 pr-1 text-[11px] font-medium text-[#6b4d38] tabular-nums md:inline">
              Sa {resolvedSa.label} · {formatHz(resolvedSa.hz)}
            </span>

            <button
              type="button"
              onClick={() => setTuningOpen((v) => !v)}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                tuningOpen || fluteScale.labelledByPa || fluteScale.fineTuneCents !== 0
                  ? 'bg-[#ea580c]/15 text-[#c2410c]'
                  : 'text-[#84654f] hover:bg-[#ffedd5] hover:text-[#2b1d12]'
              }`}
              title="Tuning, Pa-label & override options"
              aria-label="Flute tuning options"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </button>

            {tuningOpen && (
              <FluteScalePopover
                fluteScale={fluteScale}
                resolvedSa={resolvedSa}
                overridePieceSa={overridePieceSa}
                pieceSaTag={pieceSaTag}
                onChangeScale={onChangeScale}
                onChangeOverride={onChangeOverride}
                onClose={() => setTuningOpen(false)}
              />
            )}
          </div>

          <button
            type="button"
            onClick={onPlaySa}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#fdba74] bg-[#ffedd5] px-2.5 text-xs font-semibold text-[#9a3412] transition-colors hover:bg-[#fed7aa] active:scale-[0.98]"
            aria-label={`Play Sa (${resolvedSa.label}, ${formatHz(resolvedSa.hz)})`}
          >
            <Volume2 className="h-3.5 w-3.5" />
            <span>Play Sa</span>
          </button>

          <span className="text-[11px] font-medium text-[#84654f] tabular-nums md:hidden">
            {resolvedSa.label} · {formatHz(resolvedSa.hz)}
          </span>
        </div>

        <div className="flex w-full items-center justify-between gap-1.5 sm:w-auto sm:justify-end">
          <nav className="flex flex-1 items-center gap-1 rounded-xl border border-[#f1d8c2] bg-[#fff5ec] p-1 sm:flex-none">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`inline-flex h-9 flex-1 items-center justify-center gap-1 rounded-lg px-1.5 text-[11px] font-semibold transition-colors sm:flex-none sm:gap-1.5 sm:px-2.5 sm:text-xs ${
                    active
                      ? 'bg-[#ea580c] text-white shadow-xs'
                      : 'text-[#6b4d38] hover:bg-[#ffedd5] hover:text-[#2b1d12]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={onToggleDevanagari}
            className={`inline-flex h-10 shrink-0 items-center gap-1 rounded-xl border px-2.5 text-xs font-semibold transition-colors ${
              devanagari
                ? 'border-[#ea580c] bg-[#ffedd5] text-[#9a3412]'
                : 'border-[#f1d8c2] bg-white text-[#6b4d38] hover:border-[#e4ba96] hover:text-[#2b1d12]'
            }`}
            title="Toggle Devanagari / Latin sargam labels"
            aria-label="Toggle Devanagari labels"
          >
            <Languages className="h-3.5 w-3.5" />
            <span className="font-devanagari">{devanagari ? 'सा' : 'Sa'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
