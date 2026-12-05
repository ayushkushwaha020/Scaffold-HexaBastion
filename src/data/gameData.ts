import {
  CommanderDef,
  CommanderId,
  DraftCardDef,
  DraftCardKind,
  MetaUpgradeDef,
  RelicDef,
  TurretDef,
  TurretKind,
} from '../types/game';

export const SAVE_KEY = 'hexabastion_save_v1';

export const COMMANDERS: CommanderDef[] = [
  {
    id: 'iron_warden',
    name: 'Vaelen Ironclad',
    title: 'Citadel Architect',
    tagline: 'Cobalt steel knight armor, gilded crest helm & crimson banner cape.',
    armorHex: 0x334155,
    trimHex: 0xfbbf24,
    capeHex: 0xdc2626,
    visorHex: 0x38bdf8,
    skinHex: 0xf1c27d,
    swatchHex: '#38bdf8',
    perkLabel: 'Balanced Bastion Lead',
  },
  {
    id: 'crimson_pyro',
    name: 'Ignis Emberforge',
    title: 'Siege Cannoneer',
    tagline: 'Obsidian-crimson plate, blazing visor helm & forged ember mantle.',
    armorHex: 0x7f1d1d,
    trimHex: 0xf97316,
    capeHex: 0x18181b,
    visorHex: 0xfacc15,
    skinHex: 0xe5b28a,
    swatchHex: '#f97316',
    perkLabel: 'Artillery Specialist',
  },
  {
    id: 'arcane_frost',
    name: 'Lyra Frostspire',
    title: 'Prism Runecaster',
    tagline: 'Glacier-indigo tunic, frost crystal crown & shimmering teal cloak.',
    armorHex: 0x1e3a8a,
    trimHex: 0x67e8f9,
    capeHex: 0x0e7490,
    visorHex: 0xe0f2fe,
    skinHex: 0xf6d5be,
    swatchHex: '#22d3ee',
    perkLabel: 'Arcane & Frost Tactician',
  },
  {
    id: 'emerald_ranger',
    name: 'Rowan Timberguard',
    title: 'Highland Warden',
    tagline: 'Moss-emerald brigandine, gilded leaf crest & frontier ranger cloak.',
    armorHex: 0x14532d,
    trimHex: 0xa3e635,
    capeHex: 0x713f12,
    visorHex: 0xfef08a,
    skinHex: 0xebb796,
    swatchHex: '#34d399',
    perkLabel: 'Ballista & Grove Master',
  },
];

export const COMMANDER_MAP: Record<CommanderId, CommanderDef> = Object.fromEntries(
  COMMANDERS.map((c) => [c.id, c]),
) as Record<CommanderId, CommanderDef>;

export const DRAFT_CARDS: Record<DraftCardKind, DraftCardDef> = {
  road_cobble: {
    kind: 'road_cobble',
    name: 'Cobble Causeway',
    category: 'ROAD',
    description: 'Extends the enemy march (+6% Path Gold bonus). Snake paths for kill-boxes!',
    badgeColor: '#94a3b8',
    isRoad: true,
  },
  road_tar: {
    kind: 'road_tar',
    name: 'Pitch Mire Road',
    category: 'ROAD',
    description: 'Sticky voxel tar slows invaders by 35% while extending the enemy path.',
    badgeColor: '#a855f7',
    isRoad: true,
  },
  road_gold: {
    kind: 'road_gold',
    name: 'Gilded Toll Road',
    category: 'ROAD',
    description: 'Golden runes grant +45% Gold on enemies slain while crossing this tile.',
    badgeColor: '#fbbf24',
    isRoad: true,
  },
  meadow: {
    kind: 'meadow',
    name: 'Sunlit Meadow',
    category: 'BIOME',
    description: 'Expands buildable island ground cleanly for flanking turrets.',
    badgeColor: '#4ade80',
    isRoad: false,
  },
  forest: {
    kind: 'forest',
    name: 'Ancient Pine Grove',
    category: 'BIOME',
    description: 'Adjacent turrets gain +20% Attack Speed from timber wind channeling.',
    badgeColor: '#10b981',
    isRoad: false,
  },
  quarry: {
    kind: 'quarry',
    name: 'Basalt Quarry',
    category: 'BIOME',
    description: 'Generates +14 bonus Gold per wave & buffs adjacent turret damage +20%.',
    badgeColor: '#f59e0b',
    isRoad: false,
  },
  spring: {
    kind: 'spring',
    name: 'Crystal Spring',
    category: 'BIOME',
    description: 'Heals +2 Bastion HP per wave & grants adjacent towers +1.2 hex Range.',
    badgeColor: '#38bdf8',
    isRoad: false,
  },
};

export const TURRETS: TurretDef[] = [
  {
    kind: 'ballista',
    name: 'Oak Ballista',
    cost: 45,
    range: 2.85,
    damage: 24,
    fireRate: 1.55,
    splashRadius: 0,
    slowFactor: 0,
    chainCount: 0,
    color: '#4ade80',
    tagline: 'Rapid timber bolts with high crit chance against runners & bosses.',
  },
  {
    kind: 'mortar',
    name: 'Magma Mortar',
    cost: 75,
    range: 3.35,
    damage: 46,
    fireRate: 0.62,
    splashRadius: 1.45,
    slowFactor: 0,
    chainCount: 0,
    color: '#fb923c',
    tagline: 'Lobs arcing volcanic shells that blast clustered packs.',
  },
  {
    kind: 'frost',
    name: 'Frost Obelisk',
    cost: 65,
    range: 2.55,
    damage: 16,
    fireRate: 1.0,
    splashRadius: 1.35,
    slowFactor: 0.42,
    chainCount: 0,
    color: '#38bdf8',
    tagline: 'Pulses cryo shockwaves that chill groups by 42% for 2.4s.',
  },
  {
    kind: 'tesla',
    name: 'Prism Spire',
    cost: 95,
    range: 2.95,
    damage: 28,
    fireRate: 1.18,
    splashRadius: 0,
    slowFactor: 0,
    chainCount: 3,
    color: '#c084fc',
    tagline: 'Arcs chain lightning across 3 targets and shreds Sentinel shields.',
  },
];

export const TURRET_MAP: Record<TurretKind, TurretDef> = Object.fromEntries(
  TURRETS.map((t) => [t.kind, t]),
) as Record<TurretKind, TurretDef>;

export const RELICS: RelicDef[] = [
  {
    id: 'volatile_cores',
    name: 'Volatile Shrapnel',
    rarity: 'Rare',
    description: 'Slain enemies detonate for 28 AoE blast damage to nearby invaders.',
    accentHex: '#fb923c',
  },
  {
    id: 'long_march',
    name: 'Taxing Winding Road',
    rarity: 'Common',
    description: '+5% bonus Gold per enemy kill for every tile in your road path.',
    accentHex: '#fbbf24',
  },
  {
    id: 'shatter_ice',
    name: 'Brittle Permafrost',
    rarity: 'Rare',
    description: 'Slowed enemies take +35% bonus damage from all towers.',
    accentHex: '#38bdf8',
  },
  {
    id: 'overclocked_coils',
    name: 'Chrono Gears',
    rarity: 'Mythic',
    description: 'All towers fire 22% faster and gain +10% Critical Hit chance.',
    accentHex: '#c084fc',
  },
  {
    id: 'timber_tithe',
    name: 'Royal Treasury',
    rarity: 'Common',
    description: 'Immediately gain +95 Gold and earn +25 bonus Gold after every wave.',
    accentHex: '#facc15',
  },
  {
    id: 'stone_repair',
    name: 'Mason Reinforcement',
    rarity: 'Common',
    description: 'Restore +6 Bastion HP and gain +4 Max Bastion HP immediately.',
    accentHex: '#34d399',
  },
  {
    id: 'arc_overload',
    name: 'Twin Arc Conduits',
    rarity: 'Mythic',
    description: 'Prism Spires chain +2 extra targets and Ballistas fire twin bolts.',
    accentHex: '#818cf8',
  },
];

export const RELIC_MAP: Record<string, RelicDef> = Object.fromEntries(
  RELICS.map((r) => [r.id, r]),
);

export const META_UPGRADES: MetaUpgradeDef[] = [
  {
    id: 'starting_gold',
    name: 'War Chest Treasury',
    description: '+35 Starting Gold per run.',
    baseCost: 8,
    costScale: 1.55,
    maxLevel: 8,
  },
  {
    id: 'bastion_hull',
    name: 'Citadel Masonry',
    description: '+3 Max Bastion HP at run start.',
    baseCost: 10,
    costScale: 1.6,
    maxLevel: 6,
  },
  {
    id: 'turret_power',
    name: 'Forged Runestones',
    description: '+10% Base Damage for every tower.',
    baseCost: 12,
    costScale: 1.65,
    maxLevel: 8,
  },
  {
    id: 'path_greed',
    name: 'Tollmaster Charter',
    description: '+2% Extra Gold multiplier per road tile.',
    baseCost: 12,
    costScale: 1.65,
    maxLevel: 6,
  },
  {
    id: 'overdrive_cd',
    name: 'Starfall Capacitor',
    description: '-1.5s Orbital Strike cooldown & +35 blast damage.',
    baseCost: 11,
    costScale: 1.6,
    maxLevel: 6,
  },
];

export function getMetaUpgradeCost(def: MetaUpgradeDef, level: number): number {
  return Math.round(def.baseCost * Math.pow(def.costScale, level));
}

export function getTurretUpgradeCost(kind: TurretKind, currentTier: 1 | 2 | 3): number | null {
  if (currentTier >= 3) return null;
  const base = TURRET_MAP[kind].cost;
  return currentTier === 1 ? Math.round(base * 1.45) : Math.round(base * 2.35);
}
