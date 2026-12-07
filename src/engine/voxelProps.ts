import * as THREE from 'three';
import { COMMANDER_MAP } from '../data/gameData';
import { CommanderId, TileKind, TurretKind } from '../types/game';
import { HEX_RADIUS } from './hexMath';
import { VoxelTexturePack } from './proceduralTextures';

export interface TurretVisualRig {
  root: THREE.Group;
  headPivot: THREE.Group;
  muzzleOffset: THREE.Vector3;
  crystalSpin?: THREE.Mesh;
}

function createSkinPixelTexture(skinHex: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext('2d')!;
  const base = new THREE.Color(skinHex);
  const hi = base.clone().offsetHSL(0, -0.02, 0.055);
  const lo = base.clone().multiplyScalar(0.92);
  const blush = base.clone().lerp(new THREE.Color(0xe87a70), 0.18);

  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const h = (x * 73 + y * 151) % 13;
      let col = base;
      if (x === 0 || x === 15 || y === 15) col = lo;
      else if (h < 3) col = hi;
      else if (h === 12) col = lo;
      if ((y === 9 || y === 10) && (x === 3 || x === 4 || x === 11 || x === 12)) {
        col = blush;
      }
      ctx.fillStyle = `#${col.getHexString()}`;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class CommanderRig {
  public readonly root = new THREE.Group();
  private armorMat: THREE.MeshLambertMaterial;
  private trimMat: THREE.MeshLambertMaterial;
  private capeMat: THREE.MeshLambertMaterial;
  private visorMat: THREE.MeshBasicMaterial;
  private skinMat: THREE.MeshLambertMaterial;
  private skinTex: THREE.CanvasTexture;
  private shadowDisc!: THREE.Mesh;
  private capePivot = new THREE.Group();
  private staffOrBladePivot = new THREE.Group();

  constructor(initialCommander: CommanderId = 'iron_warden') {
    const def = COMMANDER_MAP[initialCommander] ?? COMMANDER_MAP.iron_warden;
    this.armorMat = new THREE.MeshLambertMaterial({ color: def.armorHex });
    this.trimMat = new THREE.MeshLambertMaterial({ color: def.trimHex });
    this.capeMat = new THREE.MeshLambertMaterial({ color: def.capeHex });
    this.visorMat = new THREE.MeshBasicMaterial({ color: def.visorHex });
    this.skinTex = createSkinPixelTexture(def.skinHex);
    this.skinMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: this.skinTex });

    this.buildModel();
  }

  private buildModel() {
    const aoGeo = new THREE.CircleGeometry(0.58, 24);
    aoGeo.rotateX(-Math.PI / 2);
    this.shadowDisc = new THREE.Mesh(
      aoGeo,
      new THREE.MeshBasicMaterial({
        color: 0x060b14,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
      }),
    );
    this.shadowDisc.position.y = 0.04;
    this.root.add(this.shadowDisc);

    // Voxel boots & legs
    for (const lx of [-0.14, 0.14]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.54, 0.22), this.armorMat);
      leg.position.set(lx, 0.27, 0);
      leg.castShadow = true;
      const bootTrim = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.25), this.trimMat);
      bootTrim.position.set(lx, 0.06, 0);
      this.root.add(leg, bootTrim);
    }

    // Armored Torso + Trim Chestplate
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.62, 0.32), this.armorMat);
    torso.position.set(0, 0.85, 0);
    torso.castShadow = true;
    const chestCore = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.35), this.trimMat);
    chestCore.position.set(0, 0.9, 0);
    this.root.add(torso, chestCore);

    // Shoulder Pauldrons
    for (const sx of [-0.36, 0.36]) {
      const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.34), this.trimMat);
      pauldron.position.set(sx, 1.08, 0);
      pauldron.castShadow = true;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.48, 0.2), this.armorMat);
      arm.position.set(sx, 0.78, 0);
      arm.castShadow = true;
      this.root.add(pauldron, arm);
    }

    // Glowing Scepter / Broadsword on right arm
    this.staffOrBladePivot.position.set(0.38, 0.64, -0.16);
    const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.68, 0.08), this.trimMat);
    hilt.position.set(0, 0.28, -0.1);
    hilt.rotation.x = -0.35;
    const gem = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), this.visorMat);
    gem.position.set(0, 0.62, -0.22);
    this.staffOrBladePivot.add(hilt, gem);
    this.root.add(this.staffOrBladePivot);

    // Head + Glowing Visor + Crown Crest
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), this.skinMat);
    head.position.set(0, 1.38, 0);
    head.castShadow = true;
    const helm = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.28, 0.47), this.armorMat);
    helm.position.set(0, 1.48, 0);
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.44), this.trimMat);
    crest.position.set(0, 1.65, 0.02);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.06), this.visorMat);
    visor.position.set(0, 1.4, -0.22);
    this.root.add(head, helm, crest, visor);

    // Flowing Heroic Cape
    this.capePivot.position.set(0, 1.12, 0.18);
    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.82, 0.06), this.capeMat);
    cape.position.set(0, -0.4, 0.04);
    cape.rotation.x = 0.14;
    cape.castShadow = true;
    this.capePivot.add(cape);
    this.root.add(this.capePivot);
  }

  public setCommander(id: CommanderId) {
    const def = COMMANDER_MAP[id] ?? COMMANDER_MAP.iron_warden;
    this.armorMat.color.setHex(def.armorHex);
    this.trimMat.color.setHex(def.trimHex);
    this.capeMat.color.setHex(def.capeHex);
    this.visorMat.color.setHex(def.visorHex);
    this.skinTex.dispose();
    this.skinTex = createSkinPixelTexture(def.skinHex);
    this.skinMat.map = this.skinTex;
    this.skinMat.color.setHex(0xffffff);
    this.skinMat.needsUpdate = true;
  }

  public animate(elapsed: number) {
    this.capePivot.rotation.x = 0.12 + Math.sin(elapsed * 3.1) * 0.12;
    this.staffOrBladePivot.rotation.x = Math.sin(elapsed * 2.1) * 0.08;
    this.root.position.y = Math.sin(elapsed * 2.4) * 0.03;
  }
}

export function buildHexPrismTile(
  kind: TileKind,
  texPack: VoxelTexturePack,
): THREE.Group {
  const group = new THREE.Group();
  const radius = HEX_RADIUS * 0.965;
  const height = kind === 'citadel' ? 0.92 : kind.startsWith('road') ? 0.56 : 0.72;

  const sideMat = new THREE.MeshLambertMaterial({ map: texPack.cliffSide });
  let topTex = texPack.grassTop;
  if (kind === 'forest') topTex = texPack.forestTop;
  else if (kind === 'quarry') topTex = texPack.quarryTop;
  else if (kind === 'spring') topTex = texPack.springTop;
  else if (kind === 'road_cobble') topTex = texPack.roadCobble;
  else if (kind === 'road_tar') topTex = texPack.roadTar;
  else if (kind === 'road_gold') topTex = texPack.roadGold;
  else if (kind === 'citadel') topTex = texPack.roadCobble;

  const topMat = new THREE.MeshLambertMaterial({ map: topTex });

  // Stepped Minecraft hex-cylinder base (flat-top rotation = PI / 6)
  const hexGeo = new THREE.CylinderGeometry(radius, radius * 0.92, height, 6);
  hexGeo.rotateY(Math.PI / 6);
  const body = new THREE.Mesh(hexGeo, [sideMat, topMat, sideMat]);
  body.position.y = height * 0.5 - 0.18;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Biome Props & Surface Storytelling
  const topY = height - 0.18;

  if (kind === 'forest') {
    const trunkMat = new THREE.MeshLambertMaterial({ map: texPack.wood });
    const leafDark = new THREE.MeshLambertMaterial({ color: 0x15803d });
    const leafBright = new THREE.MeshLambertMaterial({ color: 0x22c55e });
    const spots: [number, number, number][] = [
      [-0.65, -0.45, 0.9],
      [0.68, -0.32, 0.78],
      [0.12, 0.72, 0.85],
    ];
    for (const [px, pz, sc] of spots) {
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.55, 0.24), trunkMat);
      trunk.position.y = 0.27;
      const tier1 = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.42, 0.72), leafDark);
      tier1.position.y = 0.65;
      const tier2 = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.46), leafBright);
      tier2.position.y = 1.0;
      trunk.castShadow = true;
      tier1.castShadow = true;
      tier2.castShadow = true;
      tree.add(trunk, tier1, tier2);
      tree.position.set(px, topY, pz);
      tree.scale.setScalar(sc);
      group.add(tree);
    }
  } else if (kind === 'quarry') {
    const rockMat = new THREE.MeshLambertMaterial({ color: 0x475569 });
    const goldOreMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    const rocks: [number, number, number][] = [
      [-0.62, 0.42, 0.44],
      [0.64, -0.46, 0.5],
      [-0.55, -0.58, 0.34],
    ];
    for (const [rx, rz, h] of rocks) {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(0.44, h, 0.44), rockMat);
      slab.position.set(rx, topY + h * 0.5, rz);
      slab.castShadow = true;
      const nugget = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), goldOreMat);
      nugget.position.set(rx + 0.1, topY + h + 0.05, rz);
      group.add(slab, nugget);
    }
  } else if (kind === 'spring') {
    const poolMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.78,
    });
    const poolGeo = new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, 0.08, 6);
    poolGeo.rotateY(Math.PI / 6);
    const pool = new THREE.Mesh(poolGeo, poolMat);
    pool.position.y = topY + 0.03;
    group.add(pool);

    const crystalMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
    for (const [cx, cz, ch] of [
      [-0.65, -0.45, 0.56],
      [0.62, 0.42, 0.48],
    ]) {
      const shard = new THREE.Mesh(new THREE.BoxGeometry(0.2, ch, 0.2), crystalMat);
      shard.position.set(cx, topY + ch * 0.5, cz);
      shard.rotation.z = cx > 0 ? -0.2 : 0.22;
      group.add(shard);
    }
  } else if (kind === 'road_gold') {
    const coinTrim = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    for (const sx of [-0.72, 0.72]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.14), coinTrim);
      pillar.position.set(sx, topY + 0.12, 0);
      group.add(pillar);
    }
  } else if (kind === 'road_tar') {
    const bubbleMat = new THREE.MeshBasicMaterial({ color: 0xc084fc });
    for (const [bx, bz] of [
      [-0.4, 0.35],
      [0.45, -0.28],
    ]) {
      const bubble = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.22), bubbleMat);
      bubble.position.set(bx, topY + 0.04, bz);
      group.add(bubble);
    }
  }

  return group;
}

export function buildCitadelKeep(commanderRig: CommanderRig): {
  group: THREE.Group;
  beacon: THREE.Mesh;
} {
  const group = new THREE.Group();
  const stone = new THREE.MeshLambertMaterial({ color: 0x334155 });
  const slate = new THREE.MeshLambertMaterial({ color: 0x1e293b });
  const gold = new THREE.MeshLambertMaterial({ color: 0xfbbf24 });
  const glow = new THREE.MeshBasicMaterial({ color: 0x34d399 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.78, 1.78), slate);
  base.position.y = 0.39;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // Corner Battlement Merlons
  for (const cx of [-0.74, 0.74]) {
    for (const cz of [-0.74, 0.74]) {
      const turret = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.28, 0.42), stone);
      turret.position.set(cx, 0.64, cz);
      turret.castShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.16, 0.48), gold);
      cap.position.set(cx, 1.32, cz);
      group.add(turret, cap);
    }
  }

  // Central Keep Pedestal
  const keepCore = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.15, 1.06), stone);
  keepCore.position.y = 0.85;
  keepCore.castShadow = true;
  group.add(keepCore);

  // Glowing Floating Crystal Beacon above Keep
  const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), glow);
  beacon.position.y = 3.55;
  group.add(beacon);

  // Commander standing proudly atop the Citadel parapet
  commanderRig.root.position.set(0, 1.44, 0);
  commanderRig.root.scale.setScalar(0.86);
  group.add(commanderRig.root);

  return { group, beacon };
}

export function buildSpawnPortal(): { group: THREE.Group; core: THREE.Mesh } {
  const group = new THREE.Group();
  const obsidian = new THREE.MeshLambertMaterial({ color: 0x1e1b4b });
  const frameGlow = new THREE.MeshBasicMaterial({ color: 0xa855f7 });
  const portalCoreMat = new THREE.MeshBasicMaterial({
    color: 0xe879f9,
    transparent: true,
    opacity: 0.72,
  });

  for (const px of [-0.75, 0.75]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.85, 0.32), obsidian);
    pillar.position.set(px, 0.92, 0);
    pillar.castShadow = true;
    group.add(pillar);
  }
  const arch = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.34, 0.36), obsidian);
  arch.position.y = 1.9;
  arch.castShadow = true;
  const runeTop = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.42), frameGlow);
  runeTop.position.y = 2.1;

  const core = new THREE.Mesh(new THREE.BoxGeometry(1.16, 1.56, 0.12), portalCoreMat);
  core.position.y = 0.96;

  group.add(arch, runeTop, core);
  return { group, core };
}

export function buildTurretRig(
  kind: TurretKind,
  tier: 1 | 2 | 3,
  texPack: VoxelTexturePack,
): TurretVisualRig {
  const root = new THREE.Group();
  const headPivot = new THREE.Group();
  const scaleBoost = tier === 1 ? 1 : tier === 2 ? 1.12 : 1.24;

  const baseStone = new THREE.MeshLambertMaterial({ color: 0x334155 });
  const tierTrim = new THREE.MeshLambertMaterial({
    color: tier === 3 ? 0xfacc15 : tier === 2 ? 0x38bdf8 : 0x94a3b8,
  });

  const ped = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.38, 0.92), baseStone);
  ped.position.y = 0.19;
  ped.castShadow = true;
  ped.receiveShadow = true;
  const trimRing = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.1, 0.98), tierTrim);
  trimRing.position.y = 0.38;
  root.add(ped, trimRing);

  headPivot.position.y = 0.56;
  headPivot.scale.setScalar(scaleBoost);
  root.add(headPivot);

  let crystalSpin: THREE.Mesh | undefined;
  let muzzleOffset = new THREE.Vector3(0, 0.85, 0.55);

  if (kind === 'ballista') {
    const woodMat = new THREE.MeshLambertMaterial({ map: texPack.wood });
    const ironMat = new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.95), woodMat);
    rail.position.y = 0.14;
    rail.castShadow = true;
    const bowLeft = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.12, 0.14), woodMat);
    bowLeft.position.set(-0.34, 0.16, 0.25);
    bowLeft.rotation.y = -0.38;
    const bowRight = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.12, 0.14), woodMat);
    bowRight.position.set(0.34, 0.16, 0.25);
    bowRight.rotation.y = 0.38;
    const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.65), ironMat);
    bolt.position.set(0, 0.28, 0.16);
    headPivot.add(rail, bowLeft, bowRight, bolt);
    if (tier >= 2) {
      const twinWing = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.08, 0.12), tierTrim);
      twinWing.position.set(0, 0.28, 0.24);
      headPivot.add(twinWing);
    }
    muzzleOffset = new THREE.Vector3(0, 0.78, 0.6);
  } else if (kind === 'mortar') {
    const ironDark = new THREE.MeshLambertMaterial({ color: 0x1f2937 });
    const magmaGlow = new THREE.MeshBasicMaterial({ color: 0xf97316 });
    const mount = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.34, 0.62), ironDark);
    mount.position.y = 0.16;
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.74), ironDark);
    barrel.position.set(0, 0.44, 0.12);
    barrel.rotation.x = -0.52;
    barrel.castShadow = true;
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.08), magmaGlow);
    mouth.position.set(0, 0.62, 0.42);
    mouth.rotation.x = -0.52;
    headPivot.add(mount, barrel, mouth);
    muzzleOffset = new THREE.Vector3(0, 1.25, 0.45);
  } else if (kind === 'frost') {
    const iceMat = new THREE.MeshLambertMaterial({ color: 0x0ea5e9 });
    const coreGlow = new THREE.MeshBasicMaterial({ color: 0x67e8f9 });
    const spire = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.96, 0.42), iceMat);
    spire.position.y = 0.48;
    spire.castShadow = true;
    crystalSpin = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), coreGlow);
    crystalSpin.position.y = 1.22;
    headPivot.add(spire, crystalSpin);
    muzzleOffset = new THREE.Vector3(0, 1.35, 0);
  } else {
    const coilMat = new THREE.MeshLambertMaterial({ color: 0x4338ca });
    const zapGlow = new THREE.MeshBasicMaterial({ color: 0xe879f9 });
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.05, 0.32), coilMat);
    pylon.position.y = 0.52;
    pylon.castShadow = true;
    for (const ry of [0.35, 0.68, 0.96]) {
      const ring = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.1, 0.56), tierTrim);
      ring.position.y = ry;
      headPivot.add(ring);
    }
    crystalSpin = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.34), zapGlow);
    crystalSpin.position.y = 1.28;
    headPivot.add(pylon, crystalSpin);
    muzzleOffset = new THREE.Vector3(0, 1.5, 0);
  }

  return { root, headPivot, muzzleOffset, crystalSpin };
}
