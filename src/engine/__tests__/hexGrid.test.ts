import { describe, expect, it } from 'vitest';
import { HexIslandGrid } from '../hexGrid';
import { hexDistance, hexKey, hexToWorld, worldToHex } from '../hexMath';

describe('HexMath & HexIslandGrid', () => {
  it('round-trips hexToWorld and worldToHex accurately', () => {
    const coords = [
      { q: 0, r: 0 },
      { q: 3, r: -1 },
      { q: -2, r: 4 },
    ];
    for (const c of coords) {
      const world = hexToWorld(c.q, c.r);
      const back = worldToHex(world.x, world.z);
      expect(back).toEqual(c);
    }
    expect(hexDistance(0, 0, 3, 0)).toBe(3);
  });

  it('extends road path exclusively from spawn tip without creating road shortcuts', () => {
    const grid = new HexIslandGrid();
    const initialLen = grid.roadPath.length;
    expect(initialLen).toBe(4);
    expect(grid.getSpawnTip()).toEqual({ q: 3, r: 0 });

    const slots = grid.getValidRoadSlots();
    expect(slots.length).toBeGreaterThan(0);

    const nextSlot = slots.find((s) => s.q === 4 && s.r === 0) ?? slots[0];
    expect(grid.placeDraftCard('road_tar', nextSlot.q, nextSlot.r)).toBe(true);
    expect(grid.roadPath.length).toBe(initialLen + 1);
    expect(grid.getSpawnTip()).toEqual(nextSlot);
    expect(grid.tiles.get(hexKey(nextSlot.q, nextSlot.r))?.kind).toBe('road_tar');

    // Cannot place road on citadel or already-built road
    expect(grid.placeDraftCard('road_cobble', 1, 0)).toBe(false);
  });

  it('computes Forest, Quarry, and Spring adjacency buffs cleanly', () => {
    const grid = new HexIslandGrid();
    // Starter tile (1, 1) is quarry, (0, 1) is meadow adjacent to quarry (1, 1)
    expect(grid.buildTurretAt(0, 1, 'ballista')).toBe(true);
    const mods = grid.getTurretModifiers(0, 1);
    expect(mods.damageMult).toBeCloseTo(1.2, 4);
    expect(mods.buffSummary).toContain('Quarry');
  });
});
