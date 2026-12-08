import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { ArmoryModal } from './components/ArmoryModal';
import { HUD } from './components/HUD';
import { RelicPickModal } from './components/RelicPickModal';
import { ToastFeed } from './components/ToastFeed';
import { HexaBastionScene } from './engine/HexaBastionScene';
import {
  CommanderId,
  GameStatsSnapshot,
  MetaUpgradeId,
  ToastItem,
  TurretKind,
} from './types/game';

const INITIAL_STATS: GameStatsSnapshot = {
  phase: 'title',
  commanderId: 'iron_warden',
  wave: 1,
  bestWave: 0,
  gold: 145,
  shards: 10,
  bastionHp: 20,
  bastionMaxHp: 20,
  pathLength: 4,
  pathBonusPct: 0,
  tileCount: 12,
  turretCount: 0,
  enemiesRemaining: 0,
  feverMult: 1,
  feverProgress: 0,
  overdriveCooldown: 0,
  overdriveMaxCooldown: 18,
  overdriveReady: true,
  gameSpeed: 1,
  draftHand: [],
  selectedDraftIndex: 0,
  rerollCost: 15,
  selectedTile: null,
  relicChoices: [],
  activeRelics: [],
  waveContract: null,
  metaUpgrades: {
    starting_gold: 0,
    bastion_hull: 0,
    turret_power: 0,
    path_greed: 0,
    overdrive_cd: 0,
  },
  bossActive: null,
  totalKills: 0,
};

export function App() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<HexaBastionScene | null>(null);

  const [stats, setStats] = useState<GameStatsSnapshot>(INITIAL_STATS);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [muted, setMuted] = useState(false);
  const [armoryOpen, setArmoryOpen] = useState(false);

  const pushToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-2), { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3400);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const engine = new HexaBastionScene(el, setStats, pushToast);
    sceneRef.current = engine;
    return () => {
      engine.dispose();
      sceneRef.current = null;
    };
  }, [pushToast]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'KeyM') setMuted(soundEngine.toggleMute());
      else if (e.code === 'KeyB') setArmoryOpen((v) => !v);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-slate-950">
      <div ref={containerRef} className="h-full w-full" />

      <HUD
        stats={stats}
        muted={muted}
        onStartGame={() => sceneRef.current?.enterGameFromTitle()}
        onNextWave={() => sceneRef.current?.startNextWave()}
        onSelectDraft={(idx) => sceneRef.current?.selectDraftCard(idx)}
        onRerollDraft={() => sceneRef.current?.rerollDraftHand()}
        onBuildTurret={(kind: TurretKind) => sceneRef.current?.buildTurretOnSelected(kind)}
        onUpgradeTurret={() => sceneRef.current?.upgradeSelectedTurret()}
        onSellTurret={() => sceneRef.current?.sellSelectedTurret()}
        onArmOverdrive={() => sceneRef.current?.armOverdrive()}
        onToggleSpeed={() => sceneRef.current?.toggleSpeed()}
        onCycleCommander={() => sceneRef.current?.cycleCommander()}
        onOpenArmory={() => setArmoryOpen(true)}
        onToggleMute={() => setMuted(soundEngine.toggleMute())}
        onSetCameraPreset={(p) => sceneRef.current?.setCameraPreset(p)}
        onRestartRun={() => sceneRef.current?.startNewRun(false)}
      />

      <ToastFeed toasts={toasts} />

      {stats.phase === 'relic_pick' && (
        <RelicPickModal
          wave={stats.wave}
          choices={stats.relicChoices}
          onPick={(id) => sceneRef.current?.pickRelic(id)}
        />
      )}

      <ArmoryModal
        open={armoryOpen}
        stats={stats}
        onClose={() => setArmoryOpen(false)}
        onSelectCommander={(id: CommanderId) => sceneRef.current?.setCommander(id)}
        onBuyMeta={(id: MetaUpgradeId) => sceneRef.current?.buyMetaUpgrade(id)}
      />
    </div>
  );
}

export default App;
