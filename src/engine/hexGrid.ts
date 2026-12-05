import {
  DraftCardKind,
  HexTileData,
  TileKind,
  TurretKind,
} from '../types/game';
import { AxialCoord, hexDistance, hexKey, hexNeighbors } from './hexMath';

export interface TurretModifiers {
  fireRateMult: number;
  damageMult: number;
  rangeBonus: number;
  buffSummary: string;
}

export const MAX_ISLAND_RADIUS = 7;

export function isRoadKind(kind: TileKind): boolean {
  return kind === 'road_cobble' || kind === 'road_tar' || kind === 'road_gold';
}

export class HexIslandGrid {
  public tiles: Map<string, HexTileData> = new Map();
  // Ordered from Citadel (0,0) -> outward to Spawn Portal tip (roadPath[last])
  public roadPath: AxialCoord[] = [];

  constructor() {
    this.resetStarterIsland();
  }

  public resetStarterIsland() {
    this.tiles.clear();
    this.roadPath = [
      { q: 0, r: 0 },
      { q: 1, r: 0 },
      { q: 2, r: 0 },
      { q: 3, r: 0 },
    ];

    this.setTile(0, 0, 'citadel', 0);
    this.setTile(1, 0, 'road_cobble', 1);
    this.setTile(2, 0, 'road_cobble', 2);
    this.setTile(3, 0, 'road_cobble', 3);

    // Starter flanking biomes so players can immediately build towers & strategize
    const starterLand: [number, number, TileKind][] = [
      [0, -1, 'meadow'],
      [1, -1, 'forest'],
      [0, 1, 'meadow'],
      [1, 1, 'quarry'],
      [-1, 0, 'meadow'],
      [-1, 1, 'meadow'],
      [2, -1, 'meadow'],
      [2, 1, 'meadow'],
    ];

    for (const [q, r, kind] of starterLand) {
      this.setTile(q, r, kind, -1);
    }
  }

  private setTile(q: number, r: number, kind: TileKind, pathIndex: number) {
    const key = hexKey(q, r);
    this.tiles.set(key, {
      q,
      r,
      key,
      kind,
      turret: null,
      pathIndex,
    });
  }

  public getSpawnTip(): AxialCoord {
    return this.roadPath[this.roadPath.length - 1];
  }

  public getValidRoadSlots(): AxialCoord[] {
    const tip = this.getSpawnTip();
    const candidates = hexNeighbors(tip.q, tip.r);
    const valid: AxialCoord[] = [];

    for (const cand of candidates) {
      if (hexDistance(0, 0, cand.q, cand.r) > MAX_ISLAND_RADIUS) continue;
      const existing = this.tiles.get(hexKey(cand.q, cand.r));
      // Allow snapping into empty water OR converting an empty meadow tile (never overwrite turrets/roads/citadel)
      if (existing) {
        if (existing.kind !== 'meadow' || existing.turret !== null) continue;
      }

      // Prevent road from touching any existing road/citadel tile other than the current tip
      const roadNeighbors = hexNeighbors(cand.q, cand.r).filter((nb) => {
        const nbTile = this.tiles.get(hexKey(nb.q, nb.r));
        return nbTile ? isRoadKind(nbTile.kind) || nbTile.kind === 'citadel' : false;
      });
      if (roadNeighbors.length === 1 && roadNeighbors[0].q === tip.q && roadNeighbors[0].r === tip.r) {
        valid.push(cand);
      }
    }

    return valid;
  }

  public getValidLandSlots(): AxialCoord[] {
    const seen = new Set<string>();
    const valid: AxialCoord[] = [];

    for (const tile of this.tiles.values()) {
      for (const nb of hexNeighbors(tile.q, tile.r)) {
        const key = hexKey(nb.q, nb.r);
        if (seen.has(key)) continue;
        seen.add(key);

        if (this.tiles.has(key)) continue;
        if (hexDistance(0, 0, nb.q, nb.r) > MAX_ISLAND_RADIUS) continue;
        valid.push(nb);
      }
    }
    return valid;
  }

  public getValidSlotsForCard(card: DraftCardKind): AxialCoord[] {
    return isRoadKind(card) ? this.getValidRoadSlots() : this.getValidLandSlots();
  }

  public placeDraftCard(card: DraftCardKind, q: number, r: number): boolean {
    const valid = this.getValidSlotsForCard(card);
    if (!valid.some((c) => c.q === q && c.r === r)) return false;

    if (isRoadKind(card)) {
      const nextIdx = this.roadPath.length;
      this.roadPath.push({ q, r });
      this.setTile(q, r, card, nextIdx);
      return true;
    }

    this.setTile(q, r, card, -1);
    return true;
  }

  public canBuildTurretAt(q: number, r: number): boolean {
    const tile = this.tiles.get(hexKey(q, r));
    if (!tile) return false;
    if (tile.kind === 'citadel' || isRoadKind(tile.kind)) return false;
    return tile.turret === null;
  }

  public buildTurretAt(q: number, r: number, kind: TurretKind): boolean {
    if (!this.canBuildTurretAt(q, r)) return false;
    const tile = this.tiles.get(hexKey(q, r));
    if (!tile) return false;
    tile.turret = {
      kind,
      tier: 1,
      cooldown: 0,
      totalDamage: 0,
      kills: 0,
      aimYaw: 0,
      recoil: 0,
    };
    return true;
  }

  public getTurretModifiers(q: number, r: number): TurretModifiers {
    let fireRateMult = 1;
    let damageMult = 1;
    let rangeBonus = 0;
    const buffs: string[] = [];

    const selfTile = this.tiles.get(hexKey(q, r));
    const checkCoords = selfTile
      ? [{ q, r }, ...hexNeighbors(q, r)]
      : hexNeighbors(q, r);

    let forests = 0;
    let quarries = 0;
    let springs = 0;

    for (const c of checkCoords) {
      const t = this.tiles.get(hexKey(c.q, c.r));
      if (!t) continue;
      if (t.kind === 'forest') forests++;
      else if (t.kind === 'quarry') quarries++;
      else if (t.kind === 'spring') springs++;
    }

    if (forests > 0) {
      fireRateMult += forests * 0.2;
      buffs.push(`+${forests * 20}% Rate (Forest)`);
    }
    if (quarries > 0) {
      damageMult += quarries * 0.2;
      buffs.push(`+${quarries * 20}% Dmg (Quarry)`);
    }
    if (springs > 0) {
      rangeBonus += springs * 1.2;
      buffs.push(`+${(springs * 1.2).toFixed(1)} Range (Spring)`);
    }

    return {
      fireRateMult,
      damageMult,
      rangeBonus,
      buffSummary: buffs.length > 0 ? buffs.join(' • ') : 'Standard tile ground',
    };
  }

  public countBiomeTiles(kind: TileKind): number {
    let count = 0;
    for (const tile of this.tiles.values()) {
      if (tile.kind === kind) count++;
    }
    return count;
  }
}
