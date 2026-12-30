import { AlertCircle } from 'lucide-react';
import { RAAGS } from '../data/pieces';

export function RaagReferenceGrid() {
  return (
    <div className="grid grid-cols-1 gap-2 rounded-2xl border border-[#263142] bg-[#131923] p-3 sm:grid-cols-2">
      {RAAGS.map((r) => (
        <div key={r.id} className="rounded-xl border border-[#232e40] bg-[#0f1520] p-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-[#f0ede6]">{r.name}</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-300">
              <AlertCircle className="h-2.5 w-2.5" />
              {r.verifiedByTeacher ? 'Verified' : 'Unverified by teacher'}
            </span>
          </div>
          <div className="mt-1 font-mono text-[11px] text-[#d6dce6]">
            <div>↑ {r.aroha}</div>
            <div>↓ {r.avaroha}</div>
          </div>
          <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-[#9aa4b2]">
            <span>
              Pakad: <span className="font-mono text-[#cbd3df]">{r.pakad}</span>
            </span>
            <span>
              Vadi: {r.vadi} · Samvadi: {r.samvadi}
            </span>
            <span>{r.timeOfDay}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
