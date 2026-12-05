import React, { useEffect } from 'react';
import {
  COMMANDERS,
  getMetaUpgradeCost,
  META_UPGRADES,
} from '../data/gameData';
import {
  CommanderId,
  GameStatsSnapshot,
  MetaUpgradeId,
} from '../types/game';
import { Check, Crown, Shield, User, X } from 'lucide-react';

interface ArmoryModalProps {
  open: boolean;
  stats: GameStatsSnapshot;
  onClose: () => void;
  onSelectCommander: (id: CommanderId) => void;
  onBuyMeta: (id: MetaUpgradeId) => void;
}

export const ArmoryModal: React.FC<ArmoryModalProps> = ({
  open,
  stats,
  onClose,
  onSelectCommander,
  onBuyMeta,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Bastion Armory & Commanders"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-400/35 bg-amber-500/15 text-amber-300">
              <Crown className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-white">
                Citadel Armory &amp; Commanders
              </h2>
              <p className="text-xs text-slate-400">
                Best Wave: <strong className="text-emerald-300">{stats.bestWave}</strong> •
                Crown Shards:{' '}
                <strong className="text-amber-300">{stats.shards}</strong>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Armory"
            className="rounded-lg border border-slate-700 bg-slate-800 p-2 text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid flex-1 grid-cols-1 gap-6 overflow-y-auto p-5 lg:grid-cols-2">
          {/* Commanders */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-sky-400 uppercase">
                <User className="h-4 w-4" />
                Citadel Commander
              </div>
              <span className="text-[11px] text-slate-400">Free switch • Press [C]</span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {COMMANDERS.map((cmd) => {
                const active = stats.commanderId === cmd.id;
                return (
                  <button
                    key={cmd.id}
                    type="button"
                    onClick={() => onSelectCommander(cmd.id)}
                    className={`rounded-xl border p-3 text-left transition ${
                      active
                        ? 'border-sky-400 bg-sky-500/15 shadow'
                        : 'border-slate-800 bg-slate-950/70 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/40"
                          style={{ backgroundColor: cmd.swatchHex }}
                        />
                        <span className="text-xs font-bold text-white">{cmd.name}</span>
                      </div>
                      {active && <Check className="h-3.5 w-3.5 text-sky-300" />}
                    </div>
                    <div className="mt-1 text-[10px] font-semibold text-amber-300">
                      {cmd.title}
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-slate-400">
                      {cmd.tagline}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Permanent Shard Upgrades */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-emerald-400 uppercase">
                <Shield className="h-4 w-4" />
                Permanent Meta Upgrades
              </div>
              <span className="text-xs font-bold text-amber-300">
                {stats.shards} Shards
              </span>
            </div>

            <div className="space-y-2.5">
              {META_UPGRADES.map((up) => {
                const lvl = stats.metaUpgrades[up.id] ?? 0;
                const isMax = lvl >= up.maxLevel;
                const cost = getMetaUpgradeCost(up, lvl);
                const canAfford = stats.shards >= cost;
                return (
                  <div
                    key={up.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-white">{up.name}</span>
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300">
                          Lv {lvl}/{up.maxLevel}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-400">{up.description}</p>
                    </div>

                    <button
                      type="button"
                      disabled={isMax || !canAfford}
                      onClick={() => onBuyMeta(up.id)}
                      className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                        isMax
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : canAfford
                            ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                            : 'cursor-not-allowed bg-slate-800 text-slate-500'
                      }`}
                    >
                      {isMax ? 'MAX' : `${cost} Shards`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
