import React, { useEffect, useState } from 'react';
import { COMMANDER_MAP, DRAFT_CARDS, TURRETS } from '../data/gameData';
import { GameStatsSnapshot, TurretKind } from '../types/game';
import {
  ArrowUpCircle,
  Coins,
  Crown,
  Flame,
  Heart,
  HelpCircle,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
  User,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';

interface HUDProps {
  stats: GameStatsSnapshot;
  muted: boolean;
  onStartGame: () => void;
  onNextWave: () => void;
  onSelectDraft: (idx: number) => void;
  onRerollDraft: () => void;
  onBuildTurret: (kind: TurretKind) => void;
  onUpgradeTurret: () => void;
  onSellTurret: () => void;
  onArmOverdrive: () => void;
  onToggleSpeed: () => void;
  onCycleCommander: () => void;
  onOpenArmory: () => void;
  onToggleMute: () => void;
  onSetCameraPreset: (p: 1 | 2 | 3) => void;
  onRestartRun: () => void;
}

export const HUD: React.FC<HUDProps> = ({
  stats,
  muted,
  onStartGame,
  onNextWave,
  onSelectDraft,
  onRerollDraft,
  onBuildTurret,
  onUpgradeTurret,
  onSellTurret,
  onArmOverdrive,
  onToggleSpeed,
  onCycleCommander,
  onOpenArmory,
  onToggleMute,
  onSetCameraPreset,
  onRestartRun,
}) => {
  const cmd = COMMANDER_MAP[stats.commanderId];
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyH') {
        setHelpOpen((v) => !v);
      } else if (e.code === 'Escape' && helpOpen) {
        setHelpOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [helpOpen]);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
      {/* Top Bar */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        {/* Left Stats Strip */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-2xl border border-slate-700/70 bg-slate-950/80 px-3.5 py-2 shadow-xl backdrop-blur-md">
          <div className="flex items-center gap-1.5 border-r border-slate-800 pr-2.5">
            <span className="text-[11px] font-bold tracking-wider text-emerald-400 uppercase">
              Wave {stats.wave}
            </span>
          </div>

          <div className="flex items-center gap-1.5 border-r border-slate-800 pr-2.5">
            <Heart className="h-4 w-4 text-rose-400" />
            <span className="text-xs font-extrabold text-white">
              {stats.bastionHp}/{stats.bastionMaxHp}
            </span>
          </div>

          <div className="flex items-center gap-1.5 border-r border-slate-800 pr-2.5">
            <Coins className="h-4 w-4 text-amber-400" />
            <span className="text-xs font-extrabold text-amber-200">{stats.gold}g</span>
          </div>

          <div className="flex items-center gap-1.5 border-r border-slate-800 pr-2.5">
            <Crown className="h-4 w-4 text-sky-400" />
            <span className="text-xs font-bold text-sky-200">{stats.shards} Shards</span>
          </div>

          <div className="hidden items-center gap-1.5 text-[11px] font-semibold text-slate-300 sm:flex">
            <span>Road: {stats.pathLength}</span>
            {stats.pathBonusPct > 0 && (
              <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                +{stats.pathBonusPct}% Gold
              </span>
            )}
          </div>

          {stats.feverMult > 1 && (
            <div className="flex items-center gap-1 rounded-full border border-orange-500/40 bg-orange-500/20 px-2 py-0.5 text-[11px] font-black text-orange-300">
              <Flame className="h-3.5 w-3.5" />
              Fever {stats.feverMult}x
            </div>
          )}
        </div>

        {/* Right Controls Strip */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          <div className="hidden items-center rounded-xl border border-slate-700/70 bg-slate-950/80 p-1 backdrop-blur-md md:flex">
            {([1, 2, 3] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => onSetCameraPreset(p)}
                title={`Camera Preset ${p}`}
                className="rounded-lg px-2 py-1 text-[11px] font-bold text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                Cam {p}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onCycleCommander}
            title={`Switch Commander: ${cmd.name} (C)`}
            className="flex items-center gap-1.5 rounded-xl border border-slate-700/70 bg-slate-950/80 px-3 py-2 text-xs font-bold text-slate-100 backdrop-blur-md hover:border-sky-400/60"
          >
            <User className="h-3.5 w-3.5 text-sky-400" />
            <span className="hidden sm:inline">{cmd.name}</span>
            <span className="text-[10px] text-slate-400">[C]</span>
          </button>

          <button
            type="button"
            onClick={onToggleSpeed}
            className={`rounded-xl border px-3 py-2 text-xs font-extrabold backdrop-blur-md transition ${
              stats.gameSpeed === 2
                ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                : 'border-slate-700/70 bg-slate-950/80 text-slate-200 hover:border-slate-500'
            }`}
          >
            {stats.gameSpeed}x Speed
          </button>

          <button
            type="button"
            onClick={onOpenArmory}
            className="flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-slate-950/85 px-3 py-2 text-xs font-bold text-amber-300 backdrop-blur-md hover:bg-amber-500/15"
          >
            <Crown className="h-3.5 w-3.5" />
            Armory
          </button>

          <button
            type="button"
            onClick={() => setHelpOpen((v) => !v)}
            title="Controls & How to Play [H]"
            className="flex items-center gap-1 rounded-xl border border-emerald-500/40 bg-slate-950/80 px-2.5 py-2 text-xs font-bold text-emerald-300 backdrop-blur-md hover:border-emerald-400"
          >
            <HelpCircle className="h-4 w-4" />
            <span className="hidden sm:inline">Controls</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="rounded-xl border border-slate-700/70 bg-slate-950/80 p-2 text-slate-300 backdrop-blur-md hover:text-white"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Boss & Contract Alerts */}
      <div className="pointer-events-none flex flex-col items-center gap-2">
        {stats.bossActive && (
          <div className="w-full max-w-md rounded-xl border border-rose-500/50 bg-slate-950/90 px-4 py-2 shadow-xl backdrop-blur-md">
            <div className="flex items-center justify-between text-xs font-extrabold text-rose-300">
              <span className="flex items-center gap-1.5">
                <ShieldAlert className="h-4 w-4" />
                {stats.bossActive.name}
              </span>
              <span>
                {Math.max(0, Math.ceil(stats.bossActive.hp))}/{Math.ceil(stats.bossActive.maxHp)}
              </span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all"
                style={{
                  width: `${Math.max(0, Math.min(100, (stats.bossActive.hp / stats.bossActive.maxHp) * 100))}%`,
                }}
              />
            </div>
          </div>
        )}

        {stats.phase === 'wave' && stats.waveContract && (
          <div className="rounded-full border border-emerald-500/35 bg-slate-950/80 px-3.5 py-1 text-[11px] font-semibold text-emerald-200 backdrop-blur-md">
            Contract: {stats.waveContract.title} ({stats.waveContract.progress}/{stats.waveContract.target}) • +
            {stats.waveContract.rewardShards} Shards
          </div>
        )}
      </div>

      {/* Title Screen */}
      {stats.phase === 'title' && (
        <div className="pointer-events-auto mx-auto my-auto max-w-lg rounded-3xl border border-emerald-500/35 bg-slate-950/90 p-7 text-center shadow-2xl backdrop-blur-xl">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-3 py-1 text-[11px] font-bold tracking-widest text-emerald-300 uppercase">
            <Sparkles className="h-3.5 w-3.5" />
            Roguelite Voxel-Hex Tower Defense
          </div>
          <h1 className="mt-3 text-4xl font-black tracking-tight text-white">
            HEXABASTION
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
            Expand your voxel island tile-by-tile, <strong>place enemy road tiles</strong>{' '}
            to snake invaders into long kill-boxes, draft relics after every wave, and
            defend the Citadel Keep.
          </p>
          <div className="mt-4 grid grid-cols-3 gap-2 text-left text-[11px] text-slate-300">
            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-2.5">
              <div className="font-bold text-amber-300">1. Draft Tiles</div>
              Click a Tile Card below, then click a glowing slot to place Road or Land.
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-2.5">
              <div className="font-bold text-emerald-300">2. Build Towers</div>
              Click any Grass/Forest hex tile on the island to build &amp; upgrade Towers.
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-2.5">
              <div className="font-bold text-sky-300">3. Send Wave</div>
              Press Space when ready, earn Gold + Shards &amp; draft Relics!
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-left text-[11px] text-stone-300">
            <div className="rounded-lg bg-slate-900/90 px-2.5 py-1.5">
              <span className="font-bold text-amber-300">WASD / Arrows</span> — Move Camera
            </div>
            <div className="rounded-lg bg-slate-900/90 px-2.5 py-1.5">
              <span className="font-bold text-amber-300">Drag Mouse / Wheel</span> — Orbit &amp; Zoom
            </div>
            <div className="rounded-lg bg-slate-900/90 px-2.5 py-1.5">
              <span className="font-bold text-emerald-300">Left Click Hex</span> — Place Tile / Tower
            </div>
            <div className="rounded-lg bg-slate-900/90 px-2.5 py-1.5">
              <span className="font-bold text-sky-300">Space / Q / C</span> — Wave / Meteor / Hero
            </div>
          </div>
          <button
            type="button"
            onClick={onStartGame}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-400 px-6 py-3.5 text-sm font-black tracking-wider text-slate-950 uppercase shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-300"
          >
            <Play className="h-4 w-4 fill-current" />
            Enter the Bastion
          </button>
        </div>
      )}

      {/* Crop-Harvester-style Controls Modal Overlay */}
      {helpOpen && (
        <div
          className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setHelpOpen(false);
          }}
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-950 p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-extrabold text-white">
                How to Play &amp; Controls — HexaBastion
              </h3>
              <button
                type="button"
                aria-label="Close Controls"
                onClick={() => setHelpOpen(false)}
                className="rounded-lg bg-slate-800 p-1.5 text-slate-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 space-y-2 text-xs text-slate-300">
              <p>
                <strong className="text-amber-300">Step 1:</strong> Pick a Draft Card at the
                bottom, then click a glowing Gold/Green slot to expand your island or snake
                the enemy road!
              </p>
              <p>
                <strong className="text-emerald-300">Step 2:</strong> Click any Meadow, Pine, or
                Quarry hex to build <strong>4 Voxel Towers</strong>.
              </p>
              <p>
                <strong className="text-sky-300">Step 3:</strong> Press <strong>Space</strong> to
                launch the enemy wave. Longer roads pay more Bonus Gold!
              </p>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 text-left text-[11px] text-slate-300">
              <div className="rounded-lg bg-slate-900/90 px-2.5 py-1.5">
                <span className="font-bold text-amber-300">WASD / Arrows</span> — Pan Camera
              </div>
              <div className="rounded-lg bg-slate-900/90 px-2.5 py-1.5">
                <span className="font-bold text-amber-300">Drag Mouse / Wheel</span> — Orbit / Zoom
              </div>
              <div className="rounded-lg bg-slate-900/90 px-2.5 py-1.5">
                <span className="font-bold text-emerald-300">Click Glow Slot</span> — Place Tile
              </div>
              <div className="rounded-lg bg-slate-900/90 px-2.5 py-1.5">
                <span className="font-bold text-emerald-300">Click Land Hex</span> — Build Tower
              </div>
              <div className="rounded-lg bg-slate-900/90 px-2.5 py-1.5">
                <span className="font-bold text-cyan-300">Space / Q</span> — Send Wave / Meteor
              </div>
              <div className="rounded-lg bg-slate-900/90 px-2.5 py-1.5">
                <span className="font-bold text-cyan-300">1 / 2 / 3 / C</span> — Views / Switch Hero
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Game Over Modal */}
      {stats.phase === 'gameover' && (
        <div className="pointer-events-auto mx-auto my-auto max-w-md rounded-3xl border border-rose-500/45 bg-slate-950/95 p-7 text-center shadow-2xl backdrop-blur-xl">
          <h2 className="text-3xl font-black text-white">Citadel Fallen</h2>
          <p className="mt-2 text-sm text-slate-300">
            Survived until <strong className="text-emerald-300">Wave {stats.wave}</strong> •{' '}
            Slain: <strong className="text-amber-300">{stats.totalKills}</strong> •{' '}
            Best Wave: <strong className="text-sky-300">{stats.bestWave}</strong>
          </p>
          <div className="mt-6 flex gap-3">
            <button
              type="button"
              onClick={onOpenArmory}
              className="flex-1 rounded-xl border border-amber-400/50 bg-amber-500/15 px-4 py-3 text-xs font-extrabold text-amber-200 uppercase hover:bg-amber-500/25"
            >
              Open Armory ({stats.shards} Shards)
            </button>
            <button
              type="button"
              onClick={onRestartRun}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-400 px-4 py-3 text-xs font-black text-slate-950 uppercase hover:bg-emerald-300"
            >
              <RotateCcw className="h-4 w-4" />
              New Run
            </button>
          </div>
        </div>
      )}

      {/* Bottom Interactive Dock (Guide + Tile Inspector + Draft Cards + Send Wave) */}
      {stats.phase !== 'title' && stats.phase !== 'gameover' && stats.phase !== 'relic_pick' && (
        <div className="flex flex-col gap-2">
          <div className="pointer-events-none mx-auto rounded-full border border-slate-700/70 bg-slate-950/80 px-4 py-1 text-[11px] font-semibold text-slate-300 backdrop-blur-md">
            {stats.phase === 'build'
              ? stats.selectedDraftIndex !== null
                ? 'Click a glowing Gold (Road) or Green (Land) slot • Or click any Grass hex for Towers'
                : 'Click any Grass/Forest hex to build Towers • Drag to Orbit • Scroll Zoom • [Space] Send Wave'
              : 'Towers fire automatically • [Q] + Click Road for Meteor Strike • Click Tower to Upgrade'}
          </div>
          {/* Selected Tile Build / Upgrade Panel */}
          {stats.selectedTile && (
            <div className="pointer-events-auto mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-700/80 bg-slate-950/90 px-4 py-3 shadow-2xl backdrop-blur-md">
              <div>
                <div className="text-xs font-extrabold text-white">
                  {stats.selectedTile.label}{' '}
                  <span className="text-[11px] font-normal text-slate-400">
                    ({stats.selectedTile.q}, {stats.selectedTile.r})
                  </span>
                </div>
                {stats.selectedTile.turret ? (
                  <div className="text-[11px] text-sky-300">
                    {stats.selectedTile.turret.name} Tier {stats.selectedTile.turret.tier} •{' '}
                    {stats.selectedTile.turret.kills} kills •{' '}
                    {stats.selectedTile.turret.buffSummary}
                  </div>
                ) : (
                  <div className="text-[11px] text-slate-400">
                    {stats.selectedTile.canBuildTurret
                      ? 'Select a Voxel Tower to build here:'
                      : 'Enemy path / Citadel Keep — towers build on grass & biome tiles.'}
                  </div>
                )}
              </div>

              {stats.selectedTile.canBuildTurret && (
                <div className="flex flex-wrap gap-1.5">
                  {TURRETS.map((t) => {
                    const canAfford = stats.gold >= t.cost;
                    return (
                      <button
                        key={t.kind}
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onBuildTurret(t.kind)}
                        title={t.tagline}
                        className={`rounded-xl border px-3 py-1.5 text-left text-[11px] font-bold transition ${
                          canAfford
                            ? 'border-slate-700 bg-slate-900 text-white hover:border-emerald-400'
                            : 'cursor-not-allowed border-slate-800 bg-slate-950 text-slate-500'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span>{t.name}</span>
                          <span className="text-[10px] text-amber-300">{t.cost}g</span>
                        </div>
                        <div className="mt-0.5 text-[9px] font-medium text-slate-400">
                          {t.damage}dmg • {t.range.toFixed(1)}rng
                          {t.slowFactor > 0
                            ? ` • -${Math.round(t.slowFactor * 100)}% slow`
                            : t.splashRadius > 0
                              ? ' • AoE'
                              : t.chainCount > 0
                                ? ` • ${t.chainCount}x chain`
                                : ''}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {stats.selectedTile.turret && (
                <div className="flex items-center gap-2">
                  {stats.selectedTile.turret.upgradeCost !== null ? (
                    <button
                      type="button"
                      disabled={stats.gold < stats.selectedTile.turret.upgradeCost}
                      onClick={onUpgradeTurret}
                      className={`inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-extrabold ${
                        stats.gold >= stats.selectedTile.turret.upgradeCost
                          ? 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
                          : 'cursor-not-allowed bg-slate-800 text-slate-500'
                      }`}
                    >
                      <ArrowUpCircle className="h-3.5 w-3.5" />
                      Upgrade ({stats.selectedTile.turret.upgradeCost}g)
                    </button>
                  ) : (
                    <span className="rounded-xl bg-amber-500/20 px-3 py-2 text-xs font-bold text-amber-300">
                      MAX TIER III
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={onSellTurret}
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-300 hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" />+{stats.selectedTile.turret.sellRefund}g
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Draft Cards + Action Row */}
          <div className="pointer-events-auto mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-400/35 bg-slate-950/90 p-2.5 shadow-2xl backdrop-blur-md">
            {/* Tile Draft Hand */}
            {stats.phase === 'build' ? (
              <div className="flex flex-1 flex-wrap items-center gap-2">
                {stats.draftHand.map((cardKind, idx) => {
                  const card = DRAFT_CARDS[cardKind];
                  const active = stats.selectedDraftIndex === idx;
                  return (
                    <button
                      key={`${cardKind}-${idx}`}
                      type="button"
                      onClick={() => onSelectDraft(idx)}
                      className={`min-w-[125px] flex-1 rounded-xl border px-2.5 py-2 text-left transition ${
                        active
                          ? 'border-amber-400 bg-amber-500/15 shadow'
                          : 'border-slate-800 bg-slate-900/85 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className="text-[9px] font-black tracking-wider uppercase"
                          style={{ color: card.badgeColor }}
                        >
                          {card.category}
                        </span>
                        {active && (
                          <span className="text-[9px] font-bold text-amber-300">
                            CLICK SLOT
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs font-extrabold text-white">
                        {card.name}
                      </div>
                      <div className="mt-0.5 line-clamp-1 text-[10px] text-slate-400">
                        {card.kind === 'road_cobble'
                          ? '+6% Path Gold bonus'
                          : card.kind === 'road_tar'
                            ? '-35% Invader Speed'
                            : card.kind === 'road_gold'
                              ? '+45% Kill Gold on tile'
                              : card.kind === 'forest'
                                ? '+20% Adj. Tower Rate'
                                : card.kind === 'quarry'
                                  ? '+20% Adj. Dmg & +14g/w'
                                  : card.kind === 'spring'
                                    ? '+2 HP/w & +1.2 Range'
                                    : 'Buildable Tower land'}
                      </div>
                    </button>
                  );
                })}

                {stats.draftHand.length === 0 && (
                  <span className="px-2 text-xs text-slate-400">
                    All drafted tiles placed — build towers or send Wave {stats.wave}!
                  </span>
                )}

                <button
                  type="button"
                  disabled={stats.draftHand.length === 0 || stats.gold < stats.rerollCost}
                  onClick={onRerollDraft}
                  className={`inline-flex items-center gap-1 rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                    stats.draftHand.length === 0 || stats.gold < stats.rerollCost
                      ? 'cursor-not-allowed border-slate-800 bg-slate-950 text-slate-600'
                      : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-amber-400'
                  }`}
                >
                  <RefreshCw className="h-3.5 w-3.5 text-amber-300" />
                  Reroll ({stats.rerollCost}g)
                </button>
              </div>
            ) : (
              <div className="px-3 text-xs font-bold text-sky-300">
                Wave {stats.wave} Active • {stats.enemiesRemaining} invaders remaining
              </div>
            )}

            {/* Overdrive & Send Wave */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onArmOverdrive}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-extrabold uppercase transition ${
                  stats.overdriveReady
                    ? 'border-orange-400 bg-orange-500/20 text-orange-200 hover:bg-orange-400 hover:text-slate-950'
                    : 'border-slate-800 bg-slate-900 text-slate-500'
                }`}
              >
                <Zap className="h-3.5 w-3.5" />
                {stats.overdriveReady
                  ? 'Meteor [Q]'
                  : `${Math.ceil(stats.overdriveCooldown)}s`}
              </button>

              {stats.phase === 'build' && (
                <button
                  type="button"
                  onClick={onNextWave}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400 px-4 py-2.5 text-xs font-black tracking-wider text-slate-950 uppercase shadow-lg shadow-emerald-500/20 hover:bg-emerald-300"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Send Wave [Space]
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
