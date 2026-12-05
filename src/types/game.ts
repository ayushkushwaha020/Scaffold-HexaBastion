export type CommanderId =
  | 'iron_warden'
  | 'crimson_pyro'
  | 'arcane_frost'
  | 'emerald_ranger';

export interface CommanderDef {
  id: CommanderId;
  name: string;
  title: string;
  tagline: string;
  armorHex: number;
  trimHex: number;
  capeHex: number;
  visorHex: number;
  skinHex: number;
  swatchHex: string;
  perkLabel: string;
}

export type TileKind =
  | 'citadel'
  | 'meadow'
  | 'forest'
  | 'quarry'
  | 'spring'
  | 'road_cobble'
  | 'road_tar'
  | 'road_gold';

export type TurretKind = 'ballista' | 'mortar' | 'frost' | 'tesla';

export type EnemyKind = 'scout' | 'golem' | 'splitter' | 'shard' | 'sentinel' | 'boss';

export type DraftCardKind =
  | 'road_cobble'
  | 'road_tar'
  | 'road_gold'
  | 'meadow'
  | 'forest'
  | 'quarry'
  | 'spring';

export interface DraftCardDef {
  kind: DraftCardKind;
  name: string;
  category: 'ROAD' | 'BIOME';
  description: string;
  badgeColor: string;
  isRoad: boolean;
}

export interface TurretDef {
  kind: TurretKind;
  name: string;
  cost: number;
  range: number;
  damage: number;
  fireRate: number; // shots per second
  splashRadius: number;
  slowFactor: number;
  chainCount: number;
  color: string;
  tagline: string;
}

export interface RelicDef {
  id: string;
  name: string;
  rarity: 'Common' | 'Rare' | 'Mythic';
  description: string;
  accentHex: string;
}

export type MetaUpgradeId =
  | 'starting_gold'
  | 'bastion_hull'
  | 'turret_power'
  | 'path_greed'
  | 'overdrive_cd';

export interface MetaUpgradeDef {
  id: MetaUpgradeId;
  name: string;
  description: string;
  baseCost: number;
  costScale: number;
  maxLevel: number;
}

export interface TurretInstance {
  kind: TurretKind;
  tier: 1 | 2 | 3;
  cooldown: number;
  totalDamage: number;
  kills: number;
  aimYaw: number;
  recoil: number;
}

export interface HexTileData {
  q: number;
  r: number;
  key: string;
  kind: TileKind;
  turret: TurretInstance | null;
  pathIndex: number; // -1 if not a road
}

export interface SelectedTileSnapshot {
  key: string;
  q: number;
  r: number;
  kind: TileKind;
  label: string;
  turret: {
    kind: TurretKind;
    name: string;
    tier: 1 | 2 | 3;
    upgradeCost: number | null;
    sellRefund: number;
    totalDamage: number;
    kills: number;
    buffSummary: string;
  } | null;
  canBuildTurret: boolean;
}

export interface GameStatsSnapshot {
  phase: 'title' | 'build' | 'wave' | 'relic_pick' | 'gameover';
  commanderId: CommanderId;
  wave: number;
  bestWave: number;
  gold: number;
  shards: number;
  bastionHp: number;
  bastionMaxHp: number;
  pathLength: number;
  pathBonusPct: number;
  tileCount: number;
  turretCount: number;
  enemiesRemaining: number;
  feverMult: number;
  feverProgress: number;
  overdriveCooldown: number;
  overdriveMaxCooldown: number;
  overdriveReady: boolean;
  gameSpeed: 1 | 2;
  draftHand: DraftCardKind[];
  selectedDraftIndex: number | null;
  rerollCost: number;
  selectedTile: SelectedTileSnapshot | null;
  relicChoices: RelicDef[];
  activeRelics: { id: string; count: number }[];
  waveContract: {
    title: string;
    progress: number;
    target: number;
    rewardShards: number;
    completed: boolean;
  } | null;
  metaUpgrades: Record<MetaUpgradeId, number>;
  bossActive: { name: string; hp: number; maxHp: number } | null;
  totalKills: number;
}

export interface ToastItem {
  id: number;
  title: string;
  subtitle?: string;
  tone: 'emerald' | 'amber' | 'sky' | 'rose';
}
