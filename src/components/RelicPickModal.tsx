import React from 'react';
import { RelicDef } from '../types/game';
import { Sparkles } from 'lucide-react';

interface RelicPickModalProps {
  wave: number;
  choices: RelicDef[];
  onPick: (id: string) => void;
}

export const RelicPickModal: React.FC<RelicPickModalProps> = ({
  wave,
  choices,
  onPick,
}) => {
  if (choices.length === 0) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Draft a Bastion Relic"
    >
      <div className="w-full max-w-3xl rounded-2xl border border-emerald-500/35 bg-slate-900/95 p-6 shadow-2xl">
        <div className="text-center">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-[11px] font-bold tracking-wider text-emerald-300 uppercase">
            <Sparkles className="h-3.5 w-3.5" />
            Wave {wave} Cleared — Draft 1 Relic
          </div>
          <h2 className="mt-2.5 text-2xl font-black text-white">
            Forge Your Next Advantage
          </h2>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {choices.map((relic) => (
            <button
              key={relic.id}
              type="button"
              onClick={() => onPick(relic.id)}
              className="group flex flex-col justify-between rounded-2xl border border-slate-700/80 bg-slate-950/90 p-4 text-left transition hover:-translate-y-1 hover:border-emerald-400 hover:bg-slate-900"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: relic.accentHex }}
                  />
                  <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-bold tracking-wider text-slate-300 uppercase">
                    {relic.rarity}
                  </span>
                </div>
                <h3 className="mt-3 text-base font-extrabold text-white group-hover:text-emerald-300">
                  {relic.name}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">
                  {relic.description}
                </p>
              </div>

              <div className="mt-5 rounded-xl bg-emerald-400/15 py-2 text-center text-xs font-extrabold tracking-wider text-emerald-300 uppercase transition group-hover:bg-emerald-400 group-hover:text-slate-950">
                Select Relic
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
