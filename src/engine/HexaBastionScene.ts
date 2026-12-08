import * as THREE from 'three';
import { soundEngine } from '../audio/soundEngine';
import { publishRiftTelemetry } from './riftTelemetry';
import {
  COMMANDERS,
  COMMANDER_MAP,
  DRAFT_CARDS,
  getMetaUpgradeCost,
  getTurretUpgradeCost,
  META_UPGRADES,
  RELIC_MAP,
  RELICS,
  SAVE_KEY,
  TURRET_MAP,
} from '../data/gameData';
import {
  CommanderId,
  DraftCardKind,
  EnemyKind,
  GameStatsSnapshot,
  MetaUpgradeId,
  RelicDef,
  ToastItem,
  TurretKind,
} from '../types/game';
import { HexIslandGrid, isRoadKind } from './hexGrid';
import { HEX_RADIUS, hexKey, hexToWorld } from './hexMath';
import { createVoxelTexturePack, VoxelTexturePack } from './proceduralTextures';
import {
  buildCitadelKeep,
  buildHexPrismTile,
  buildSpawnPortal,
  buildTurretRig,
  CommanderRig,
  TurretVisualRig,
} from './voxelProps';

interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  mesh: THREE.Group;
  hpBarFill: THREE.Mesh;
  waypointIdx: number; // moving from roadPath.length-1 down towards 0
  segmentT: number;
  pos: THREE.Vector3;
  hp: number;
  maxHp: number;
  speed: number;
  bounty: number;
  slowTimer: number;
  shield: number;
  isBoss: boolean;
}

interface ProjectileEntity {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  startPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  targetEnemyId: number | null;
  kind: TurretKind;
  damage: number;
  splashRadius: number;
  slowFactor: number;
  isCrit: boolean;
  progress: number;
  duration: number;
  sourceTileKey: string;
}

interface BeamEffect {
  line: THREE.Line;
  life: number;
  maxLife: number;
}

interface RingEffect {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface ParticleState {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  colorHex: number;
}

interface PersistedMeta {
  commanderId: CommanderId;
  shards: number;
  bestWave: number;
  totalKills: number;
  metaUpgrades: Record<MetaUpgradeId, number>;
}

const DEFAULT_META: PersistedMeta = {
  commanderId: 'iron_warden',
  shards: 10,
  bestWave: 0,
  totalKills: 0,
  metaUpgrades: {
    starting_gold: 0,
    bastion_hull: 0,
    turret_power: 0,
    path_greed: 0,
    overdrive_cd: 0,
  },
};

export class HexaBastionScene {
  private container: HTMLElement;
  private onStats: (stats: GameStatsSnapshot) => void;
  private onToast: (toast: Omit<ToastItem, 'id'>) => void;

  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private texPack: VoxelTexturePack;

  private grid = new HexIslandGrid();
  private tileGroups = new Map<string, THREE.Group>();
  private turretRigs = new Map<string, TurretVisualRig>();
  private validSlotMarkers: { mesh: THREE.Mesh; q: number; r: number }[] = [];

  private boardGroup = new THREE.Group();
  private entityGroup = new THREE.Group();
  private fxGroup = new THREE.Group();
  private cloudGroup = new THREE.Group();

  private commanderRig: CommanderRig;
  private citadelBeacon: THREE.Mesh | null = null;
  private portalGroup: THREE.Group;
  private portalCore: THREE.Mesh;

  private hoverRing: THREE.Mesh;
  private selectionRing: THREE.Mesh;
  private rangeCircle: THREE.Mesh;

  private oceanUniforms = { uTime: { value: 0 } };
  private skyMesh: THREE.Mesh | null = null;
  private skyMat!: THREE.ShaderMaterial;
  private bestRunSec: number | null = null;

  // Instanced particles
  private readonly MAX_PARTICLES = 240;
  private particles: ParticleState[] = [];
  private particleMesh: THREE.InstancedMesh;
  private dummyObj = new THREE.Object3D();

  // Simulation state
  private phase: GameStatsSnapshot['phase'] = 'title';
  private meta: PersistedMeta;
  private wave = 1;
  private gold = 140;
  private bastionHp = 20;
  private bastionMaxHp = 20;
  private totalKills = 0;

  private draftHand: DraftCardKind[] = [];
  private selectedDraftIndex: number | null = 0;
  private rerollCost = 15;
  private selectedTileKey: string | null = null;

  private relicChoices: RelicDef[] = [];
  private activeRelicCounts = new Map<string, number>();

  private feverMult = 1;
  private feverProgress = 0;
  private feverTimer = 0;

  private overdriveCooldown = 0;
  private armedOverdrive = false;
  private gameSpeed: 1 | 2 = 1;
  private sessionPlaySeconds = 0;

  // Wave spawner
  private spawnQueue: { kind: EnemyKind; delay: number }[] = [];
  private spawnTimer = 0;
  private nextEnemyId = 1;
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private beams: BeamEffect[] = [];
  private rings: RingEffect[] = [];

  // Wave Contract
  private waveContract: GameStatsSnapshot['waveContract'] = null;
  private waveDamageTaken = 0;

  // Camera & input
  private camTarget = new THREE.Vector3(2.2, 0.2, 0);
  private camYaw = 0.65;
  private camPitch = 0.68;
  private camDist = 20;
  private keysPressed = new Set<string>();
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.5);
  private draggingOrbit = false;
  private pointerDownPos = { x: 0, y: 0 };
  private lastDragPos = { x: 0, y: 0 };
  private didDragMove = false;
  private hoveredCoord: { q: number; r: number } | null = null;

  private rafId = 0;
  private lastTime = performance.now();
  private elapsed = 0;
  private disposed = false;

  constructor(
    container: HTMLElement,
    onStats: (stats: GameStatsSnapshot) => void,
    onToast: (toast: Omit<ToastItem, 'id'>) => void,
  ) {
    this.container = container;
    this.onStats = onStats;
    this.onToast = onToast;

    this.meta = this.loadMeta();

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(
      48,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.2,
      260,
    );

    this.texPack = createVoxelTexturePack();
    this.commanderRig = new CommanderRig(this.meta.commanderId);

    const portalBuilt = buildSpawnPortal();
    this.portalGroup = portalBuilt.group;
    this.portalCore = portalBuilt.core;

    // Hover / Selection / Range indicators
    const ringGeo = new THREE.RingGeometry(HEX_RADIUS * 0.72, HEX_RADIUS * 0.88, 6);
    ringGeo.rotateX(-Math.PI / 2);
    ringGeo.rotateY(Math.PI / 6);

    this.hoverRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.75 }),
    );
    this.hoverRing.position.y = 0.62;
    this.hoverRing.visible = false;

    this.selectionRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide }),
    );
    this.selectionRing.position.y = 0.63;
    this.selectionRing.visible = false;

    const rangeGeo = new THREE.RingGeometry(0.96, 1.0, 48);
    rangeGeo.rotateX(-Math.PI / 2);
    this.rangeCircle = new THREE.Mesh(
      rangeGeo,
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.48,
      }),
    );
    this.rangeCircle.position.y = 0.6;
    this.rangeCircle.visible = false;

    // Instanced particle mesh
    for (let i = 0; i < this.MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        colorHex: 0xffffff,
      });
    }
    this.particleMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.22, 0.22, 0.22),
      new THREE.MeshBasicMaterial(),
      this.MAX_PARTICLES,
    );
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    this.scene.add(
      this.boardGroup,
      this.entityGroup,
      this.fxGroup,
      this.cloudGroup,
      this.hoverRing,
      this.selectionRing,
      this.rangeCircle,
      this.portalGroup,
      this.particleMesh,
    );

    this.buildEnvironment();
    this.startNewRun(true);

    this.bindEvents();
    this.emitStats();
    this.loop();
  }

  private loadMeta(): PersistedMeta {
    try {
      const raw = window.localStorage.getItem(SAVE_KEY);
      if (!raw) return structuredClone(DEFAULT_META);
      const parsed = JSON.parse(raw) as Partial<PersistedMeta>;
      const cmdId: CommanderId =
        parsed.commanderId && Object.prototype.hasOwnProperty.call(COMMANDER_MAP, parsed.commanderId)
          ? parsed.commanderId
          : 'iron_warden';

      const metaUpgrades = { ...DEFAULT_META.metaUpgrades };
      if (parsed.metaUpgrades && typeof parsed.metaUpgrades === 'object') {
        for (const def of META_UPGRADES) {
          const val = Number((parsed.metaUpgrades as Record<string, unknown>)[def.id]);
          if (Number.isFinite(val)) {
            metaUpgrades[def.id] = Math.max(0, Math.min(def.maxLevel, Math.floor(val)));
          }
        }
      }

      return {
        commanderId: cmdId,
        shards: Number.isFinite(parsed.shards) ? Math.max(0, Math.floor(Number(parsed.shards))) : 10,
        bestWave: Number.isFinite(parsed.bestWave) ? Math.max(0, Math.floor(Number(parsed.bestWave))) : 0,
        totalKills: Number.isFinite(parsed.totalKills) ? Math.max(0, Math.floor(Number(parsed.totalKills))) : 0,
        metaUpgrades,
      };
    } catch {
      return structuredClone(DEFAULT_META);
    }
  }

  private saveMeta() {
    try {
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(this.meta));
    } catch {
      // Ignore quota failures.
    }
  }

  private buildEnvironment() {
    this.scene.fog = new THREE.FogExp2(0x7cc4e8, 0.0046);

    const sunDir = new THREE.Vector3(22, 34, 18).normalize();
    // GLSL Heavenly Sky Dome Shader with Solar Corona
    const skyGeo = new THREE.SphereGeometry(140, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        sunDir: { value: sunDir },
        uCycle: { value: 0 },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 sunDir;
        uniform float uCycle;
        varying vec3 vWorldPos;
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 dayH = vec3(0.76, 0.91, 0.98);
          vec3 dayZ = vec3(0.14, 0.44, 0.78);
          vec3 goldH = vec3(0.98, 0.74, 0.48);
          vec3 goldZ = vec3(0.24, 0.30, 0.58);
          vec3 horizon = mix(dayH, goldH, uCycle);
          vec3 zenith = mix(dayZ, goldZ, uCycle);
          vec3 col = mix(horizon, zenith, smoothstep(0.0, 0.72, h));
          // Volumetric-look layered voxel clouds
          vec2 cUv = dir.xz / max(0.14, dir.y + 0.16);
          float cl1 = sin(cUv.x * 1.25 + uCycle * 1.1) * cos(cUv.y * 1.15 - uCycle * 0.7);
          float cl2 = sin(cUv.x * 2.8 - cUv.y * 2.3) * 0.45;
          float cMask = smoothstep(0.28, 0.80, cl1 * 0.65 + cl2 * 0.35) * smoothstep(0.03, 0.24, h) * (1.0 - smoothstep(0.55, 0.9, h));
          col = mix(col, mix(vec3(0.98, 0.99, 1.0), vec3(1.0, 0.86, 0.72), uCycle), cMask * 0.56);
          float sun = max(dot(dir, sunDir), 0.0);
          col += mix(vec3(1.0, 0.9, 0.68), vec3(1.0, 0.66, 0.36), uCycle) * pow(sun, 9.0) * (0.5 + 0.16 * uCycle);
          col += vec3(1.0, 0.98, 0.90) * smoothstep(0.996, 0.9992, sun) * 1.55;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    } as THREE.ShaderMaterialParameters);
    this.skyMat = skyMat;
    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.skyMesh);

    // Lighting
    this.scene.add(new THREE.HemisphereLight(0xf0f9ff, 0x166534, 1.45));

    const sun = new THREE.DirectionalLight(0xfffbeb, 2.35);
    sun.position.set(22, 34, 18);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 4;
    sun.shadow.camera.far = 90;
    const d = 24;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);

    const coolFill = new THREE.DirectionalLight(0x93c5fd, 0.72);
    coolFill.position.set(-20, 14, -18);
    this.scene.add(coolFill);

    // GLSL Ocean Surface seamlessly blending into sky horizon
    const oceanGeo = new THREE.PlaneGeometry(360, 360, 1, 1);
    oceanGeo.rotateX(-Math.PI / 2);
    const oceanMat = new THREE.ShaderMaterial({
      uniforms: this.oceanUniforms,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vec2 p = floor(vUv * 260.0) * 0.15;
          float w1 = sin(p.x * 1.4 + uTime * 1.4) * cos(p.y * 1.3 - uTime * 1.1);
          float w2 = sin((p.x + p.y) * 2.3 - uTime * 1.8);
          float swell = (w1 + w2) * 0.5;
          vec3 deep = vec3(0.04, 0.22, 0.38);
          vec3 mid = vec3(0.07, 0.42, 0.60);
          vec3 foam = vec3(0.56, 0.92, 0.98);
          vec3 horizonSky = vec3(0.68, 0.86, 0.96);
          vec3 col = mix(deep, mid, smoothstep(-0.6, 0.6, swell));
          col = mix(col, foam, smoothstep(0.76, 0.96, swell) * 0.42);
          float edgeMix = smoothstep(0.14, 0.48, length(vUv - 0.5));
          col = mix(col, horizonSky, edgeMix * 0.88);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const ocean = new THREE.Mesh(oceanGeo, oceanMat);
    ocean.position.y = -0.22;
    ocean.receiveShadow = true;
    this.scene.add(ocean);

    // GLSL Citadel Rune Halo Shader
    const haloGeo = new THREE.RingGeometry(1.45, 2.25, 36);
    haloGeo.rotateX(-Math.PI / 2);
    const haloMat = new THREE.ShaderMaterial({
      uniforms: this.oceanUniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
        varying vec2 vPos;
        void main() {
          vPos = position.xz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vPos;
        void main() {
          float ang = atan(vPos.y, vPos.x);
          float pulse = 0.5 + 0.5 * sin(ang * 6.0 - uTime * 3.2);
          vec3 col = mix(vec3(0.06, 0.72, 0.5), vec3(0.22, 0.74, 0.97), pulse);
          gl_FragColor = vec4(col, 0.25 + pulse * 0.35);
        }
      `,
    });
    const citadelHalo = new THREE.Mesh(haloGeo, haloMat);
    citadelHalo.position.set(0, 0.76, 0);
    this.scene.add(citadelHalo);

    // Voxel Clouds floating overhead
    const cloudMat = new THREE.MeshLambertMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.72,
    });
    for (let i = 0; i < 12; i++) {
      const puff = new THREE.Group();
      const ang = (i / 12) * Math.PI * 2;
      const rad = 28 + (i % 3) * 11;
      for (let b = 0; b < 3; b++) {
        const block = new THREE.Mesh(
          new THREE.BoxGeometry(3.5 + (b % 2) * 2.2, 1.1, 2.4 + b * 0.6),
          cloudMat,
        );
        block.position.set((b - 1) * 2.1, (b % 2) * 0.45, (b % 2) * 0.5);
        puff.add(block);
      }
      puff.position.set(Math.cos(ang) * rad, 17 + (i % 3) * 2.2, Math.sin(ang) * rad);
      this.cloudGroup.add(puff);
    }
  }

  public startNewRun(stayTitle = false) {
    // Clear live enemies & projectiles
    for (const e of this.enemies) this.entityGroup.remove(e.mesh);
    this.enemies = [];
    for (const p of this.projectiles) this.fxGroup.remove(p.mesh);
    this.projectiles = [];
    for (const b of this.beams) this.fxGroup.remove(b.line);
    this.beams = [];
    for (const r of this.rings) this.fxGroup.remove(r.mesh);
    this.rings = [];
    this.spawnQueue = [];

    this.grid.resetStarterIsland();
    this.wave = 1;
    this.gold = 145 + this.meta.metaUpgrades.starting_gold * 35;
    this.bastionMaxHp = 20 + this.meta.metaUpgrades.bastion_hull * 3;
    this.bastionHp = this.bastionMaxHp;
    this.totalKills = 0;
    this.feverMult = 1;
    this.feverProgress = 0;
    this.feverTimer = 0;
    this.overdriveCooldown = 0;
    this.armedOverdrive = false;
    this.rerollCost = 15;
    this.selectedTileKey = null;
    this.activeRelicCounts.clear();
    this.relicChoices = [];
    this.waveContract = null;
    this.phase = stayTitle ? 'title' : 'build';

    this.rebuildBoardMeshes();
    this.rollDraftHand();
    this.refreshValidMarkers();
    this.emitStats();
  }

  public enterGameFromTitle() {
    soundEngine.unlock();
    soundEngine.playWaveHorn();
    this.phase = 'build';
    this.onToast({
      title: 'Welcome to HexaBastion',
      subtitle: 'Place Road tiles to lengthen the enemy path, or build towers along the flank!',
      tone: 'emerald',
    });
    this.emitStats();
  }

  private rebuildBoardMeshes() {
    for (const grp of this.tileGroups.values()) {
      this.boardGroup.remove(grp);
    }
    this.tileGroups.clear();
    this.turretRigs.clear();

    for (const tile of this.grid.tiles.values()) {
      const grp = buildHexPrismTile(tile.kind, this.texPack);
      const wp = hexToWorld(tile.q, tile.r);
      grp.position.set(wp.x, 0, wp.z);

      if (tile.kind === 'citadel') {
        const built = buildCitadelKeep(this.commanderRig);
        built.group.position.y = 0.72;
        this.citadelBeacon = built.beacon;
        grp.add(built.group);
      }

      if (tile.turret) {
        const rig = buildTurretRig(tile.turret.kind, tile.turret.tier, this.texPack);
        rig.root.position.y = 0.54;
        grp.add(rig.root);
        this.turretRigs.set(tile.key, rig);
      }

      this.boardGroup.add(grp);
      this.tileGroups.set(tile.key, grp);
    }

    const tip = this.grid.getSpawnTip();
    const tipW = hexToWorld(tip.q, tip.r);
    this.portalGroup.position.set(tipW.x, 0.38, tipW.z);
  }

  private rebuildSingleTileMesh(key: string) {
    const tile = this.grid.tiles.get(key);
    if (!tile) return;

    const old = this.tileGroups.get(key);
    if (old) this.boardGroup.remove(old);

    const grp = buildHexPrismTile(tile.kind, this.texPack);
    const wp = hexToWorld(tile.q, tile.r);
    grp.position.set(wp.x, 0, wp.z);

    if (tile.kind === 'citadel') {
      const built = buildCitadelKeep(this.commanderRig);
      built.group.position.y = 0.72;
      this.citadelBeacon = built.beacon;
      grp.add(built.group);
    }

    if (tile.turret) {
      const rig = buildTurretRig(tile.turret.kind, tile.turret.tier, this.texPack);
      rig.root.position.y = 0.54;
      grp.add(rig.root);
      this.turretRigs.set(tile.key, rig);
    }

    this.boardGroup.add(grp);
    this.tileGroups.set(tile.key, grp);
  }

  private rollDraftHand() {
    const roadPool: DraftCardKind[] = ['road_cobble', 'road_tar', 'road_gold'];
    const biomePool: DraftCardKind[] = ['meadow', 'forest', 'quarry', 'spring'];
    const next: DraftCardKind[] = [];

    // Always include at least one Road extension card, and avoid duplicate cards in one draw
    next.push(roadPool[Math.floor(Math.random() * roadPool.length)]);
    let guard = 0;
    while (next.length < 3 && guard < 24) {
      guard++;
      const combined = Math.random() < 0.42 ? roadPool : biomePool;
      const pick = combined[Math.floor(Math.random() * combined.length)];
      if (!next.includes(pick) || guard > 16) {
        next.push(pick);
      }
    }
    this.draftHand = next;
    this.selectedDraftIndex = 0;
  }

  public selectDraftCard(idx: number | null) {
    this.armedOverdrive = false;
    this.selectedDraftIndex = idx === this.selectedDraftIndex ? null : idx;
    this.refreshValidMarkers();
    this.emitStats();
  }

  public rerollDraftHand() {
    if (this.phase !== 'build' || this.draftHand.length === 0) return;
    if (this.gold < this.rerollCost) {
      this.onToast({
        title: 'Not enough Gold',
        subtitle: `Need ${this.rerollCost} Gold to reroll tile draft.`,
        tone: 'amber',
      });
      return;
    }
    this.gold -= this.rerollCost;
    this.rerollCost += 8;
    this.rollDraftHand();
    this.refreshValidMarkers();
    soundEngine.playBuild();
    this.emitStats();
  }

  private refreshValidMarkers() {
    for (const m of this.validSlotMarkers) this.boardGroup.remove(m.mesh);
    this.validSlotMarkers = [];

    if (this.phase !== 'build' || this.selectedDraftIndex === null) return;
    const card = this.draftHand[this.selectedDraftIndex];
    if (!card) return;

    const coords = this.grid.getValidSlotsForCard(card);
    const isRoad = isRoadKind(card);
    const color = isRoad ? 0xfbbf24 : 0x34d399;

    const geo = new THREE.CylinderGeometry(HEX_RADIUS * 0.88, HEX_RADIUS * 0.88, 0.14, 6);
    geo.rotateY(Math.PI / 6);

    for (const c of coords) {
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.46,
      });
      const mesh = new THREE.Mesh(geo, mat);
      const wp = hexToWorld(c.q, c.r);
      mesh.position.set(wp.x, 0.12, wp.z);
      this.boardGroup.add(mesh);
      this.validSlotMarkers.push({ mesh, q: c.q, r: c.r });
    }
  }

  public startNextWave() {
    soundEngine.unlock();
    if (this.phase !== 'build') return;

    this.phase = 'wave';
    this.selectedDraftIndex = null;
    this.refreshValidMarkers();
    this.waveDamageTaken = 0;

    const count = 7 + this.wave * 3 + Math.floor(this.grid.roadPath.length * 0.35);
    const queue: { kind: EnemyKind; delay: number }[] = [];
    for (let i = 0; i < count; i++) {
      let kind: EnemyKind = 'scout';
      const roll = Math.random();
      if (this.wave >= 2 && roll > 0.72) kind = 'golem';
      if (this.wave >= 3 && roll > 0.84) kind = 'splitter';
      if (this.wave >= 4 && roll < 0.22) kind = 'sentinel';
      queue.push({ kind, delay: i === 0 ? 0.25 : Math.max(0.32, 0.92 - this.wave * 0.03) });
    }

    if (this.wave % 5 === 0) {
      queue.push({ kind: 'boss', delay: 1.4 });
      this.onToast({
        title: `Wave ${this.wave} — Dread Monolith Incoming!`,
        subtitle: 'Boss carries massive armor — ready Orbital Strike [Q]!',
        tone: 'rose',
      });
    } else {
      this.onToast({
        title: `Wave ${this.wave} Started`,
        subtitle: `${queue.length} invaders emerging from the Spawn Portal.`,
        tone: 'sky',
      });
    }

    // Generate wave bonus contract
    const contractRoll = this.wave % 3;
    if (contractRoll === 1) {
      this.waveContract = {
        title: 'Hold the Gate (Zero Bastion Leaks)',
        progress: 1,
        target: 1,
        rewardShards: 4 + Math.floor(this.wave * 0.5),
        completed: false,
      };
    } else if (contractRoll === 2) {
      this.waveContract = {
        title: `Winding Kill-Box (Road ≥ ${Math.min(18, 6 + this.wave)} Tiles)`,
        progress: this.grid.roadPath.length,
        target: Math.min(18, 6 + this.wave),
        rewardShards: 5 + Math.floor(this.wave * 0.5),
        completed: this.grid.roadPath.length >= Math.min(18, 6 + this.wave),
      };
    } else {
      this.waveContract = {
        title: `Fever Frenzy (${Math.min(18, 6 + this.wave)} High-Fever Kills)`,
        progress: 0,
        target: Math.min(18, 6 + this.wave),
        rewardShards: 5 + Math.floor(this.wave * 0.5),
        completed: false,
      };
    }

    this.spawnQueue = queue;
    this.spawnTimer = 0.2;
    soundEngine.playWaveHorn();
    this.emitStats();
  }

  public buildTurretOnSelected(kind: TurretKind) {
    if (!this.selectedTileKey) return;
    const tile = this.grid.tiles.get(this.selectedTileKey);
    if (!tile) return;

    const def = TURRET_MAP[kind];
    if (this.gold < def.cost) {
      this.onToast({
        title: 'Insufficient Gold',
        subtitle: `${def.name} costs ${def.cost} Gold.`,
        tone: 'amber',
      });
      return;
    }

    if (this.grid.buildTurretAt(tile.q, tile.r, kind)) {
      this.gold -= def.cost;
      this.rebuildSingleTileMesh(tile.key);
      this.spawnBurst(hexToWorld(tile.q, tile.r).x, 1.0, hexToWorld(tile.q, tile.r).z, 12, 0xfacc15);
      soundEngine.playBuild();
      this.updateSelectionVisuals();
      this.emitStats();
    }
  }

  public upgradeSelectedTurret() {
    if (!this.selectedTileKey) return;
    const tile = this.grid.tiles.get(this.selectedTileKey);
    if (!tile || !tile.turret) return;

    const cost = getTurretUpgradeCost(tile.turret.kind, tile.turret.tier);
    if (cost === null) return;
    if (this.gold < cost) {
      this.onToast({
        title: 'Insufficient Gold',
        subtitle: `Upgrade requires ${cost} Gold.`,
        tone: 'amber',
      });
      return;
    }

    this.gold -= cost;
    tile.turret.tier = (tile.turret.tier + 1) as 2 | 3;
    this.rebuildSingleTileMesh(tile.key);
    const wp = hexToWorld(tile.q, tile.r);
    this.spawnBurst(wp.x, 1.3, wp.z, 18, 0x38bdf8);
    soundEngine.playRelic();
    this.onToast({
      title: `${TURRET_MAP[tile.turret.kind].name} Upgraded to Tier ${tile.turret.tier}`,
      subtitle: '+55% Damage & faster targeting!',
      tone: 'emerald',
    });
    this.updateSelectionVisuals();
    this.emitStats();
  }

  public sellSelectedTurret() {
    if (!this.selectedTileKey) return;
    const tile = this.grid.tiles.get(this.selectedTileKey);
    if (!tile || !tile.turret) return;

    const refund = this.computeSellRefund(tile.turret.kind, tile.turret.tier);
    tile.turret = null;
    this.gold += refund;
    this.rebuildSingleTileMesh(tile.key);
    soundEngine.playTilePlace(false);
    this.onToast({
      title: 'Tower Salvaged',
      subtitle: `Refunded +${refund} Gold.`,
      tone: 'amber',
    });
    this.updateSelectionVisuals();
    this.emitStats();
  }

  private computeSellRefund(kind: TurretKind, tier: 1 | 2 | 3): number {
    const base = TURRET_MAP[kind].cost;
    let total = base;
    if (tier >= 2) total += Math.round(base * 1.45);
    if (tier >= 3) total += Math.round(base * 2.35);
    return Math.round(total * 0.7);
  }

  public pickRelic(relicId: string) {
    if (this.phase !== 'relic_pick') return;
    const relic = RELIC_MAP[relicId];
    if (!relic) return;

    this.activeRelicCounts.set(relicId, (this.activeRelicCounts.get(relicId) ?? 0) + 1);
    if (relicId === 'timber_tithe') {
      this.gold += 95;
    } else if (relicId === 'stone_repair') {
      this.bastionMaxHp += 4;
      this.bastionHp = Math.min(this.bastionMaxHp, this.bastionHp + 6);
    }

    soundEngine.playRelic();
    this.onToast({
      title: `Relic Claimed: ${relic.name}`,
      subtitle: relic.description,
      tone: 'emerald',
    });

    this.wave++;
    this.phase = 'build';
    this.rerollCost = Math.max(12, 15);
    this.rollDraftHand();
    this.refreshValidMarkers();
    this.emitStats();
  }

  public setCommander(id: CommanderId) {
    if (!Object.prototype.hasOwnProperty.call(COMMANDER_MAP, id)) return;
    if (this.meta.commanderId === id) return;
    this.meta.commanderId = id;
    this.commanderRig.setCommander(id);
    this.saveMeta();
    const def = COMMANDER_MAP[id];
    this.onToast({
      title: `Commander: ${def.name}`,
      subtitle: def.tagline,
      tone: 'sky',
    });
    this.emitStats();
  }

  public cycleCommander() {
    const idx = COMMANDERS.findIndex((c) => c.id === this.meta.commanderId);
    const next = COMMANDERS[(idx + 1) % COMMANDERS.length];
    this.setCommander(next.id);
  }

  public buyMetaUpgrade(id: MetaUpgradeId) {
    const def = META_UPGRADES.find((u) => u.id === id);
    if (!def) return;
    const current = this.meta.metaUpgrades[id] ?? 0;
    if (current >= def.maxLevel) return;
    const cost = getMetaUpgradeCost(def, current);
    if (this.meta.shards < cost) {
      this.onToast({
        title: 'Need More Crown Shards',
        subtitle: `Requires ${cost} Shards (clear waves & contracts!).`,
        tone: 'amber',
      });
      return;
    }
    this.meta.shards -= cost;
    this.meta.metaUpgrades[id] = current + 1;
    this.saveMeta();
    soundEngine.playRelic();
    this.emitStats();
  }

  public toggleSpeed() {
    this.gameSpeed = this.gameSpeed === 1 ? 2 : 1;
    this.emitStats();
  }

  public armOverdrive() {
    if (this.overdriveCooldown > 0) {
      this.onToast({
        title: 'Orbital Strike Recharging',
        subtitle: `${Math.ceil(this.overdriveCooldown)}s remaining.`,
        tone: 'sky',
      });
      return;
    }
    if (this.enemies.length === 0) {
      this.triggerOverdriveAt(hexToWorld(this.grid.getSpawnTip().q, this.grid.getSpawnTip().r));
      return;
    }
    this.armedOverdrive = !this.armedOverdrive;
    this.onToast({
      title: this.armedOverdrive ? 'Orbital Strike Armed' : 'Orbital Strike Cancelled',
      subtitle: this.armedOverdrive ? 'Click anywhere on the road to drop Meteor Volley!' : undefined,
      tone: 'amber',
    });
    this.emitStats();
  }

  private triggerOverdriveAt(pos: { x: number; z: number }) {
    this.armedOverdrive = false;
    const cd = Math.max(8, 18 - this.meta.metaUpgrades.overdrive_cd * 1.5);
    this.overdriveCooldown = cd;
    const dmg = 115 + this.wave * 18 + this.meta.metaUpgrades.overdrive_cd * 35;

    this.spawnRing(pos.x, pos.z, 4.8, 0xf97316, 0.55);
    this.spawnBurst(pos.x, 1.1, pos.z, 36, 0xfbbf24);
    soundEngine.playOverdrive();

    for (const enemy of [...this.enemies]) {
      const d = Math.hypot(enemy.pos.x - pos.x, enemy.pos.z - pos.z);
      if (d <= 4.6) {
        enemy.slowTimer = Math.max(enemy.slowTimer, 2.5);
        this.damageEnemy(enemy, dmg, true, null);
      }
    }
    this.emitStats();
  }

  public setCameraPreset(preset: 1 | 2 | 3) {
    if (preset === 1) {
      this.camDist = 20;
      this.camPitch = 0.68;
      this.camYaw = 0.65;
    } else if (preset === 2) {
      this.camDist = 14.5;
      this.camPitch = 0.44;
      this.camYaw = 0.85;
    } else {
      this.camDist = 26;
      this.camPitch = 1.12;
      this.camYaw = 0.0;
    }
  }

  private bindEvents() {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointerleave', this.onPointerLeave);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('wheel', this.onWheel, { passive: false });
    dom.addEventListener('contextmenu', this.onContextMenu);
  }

  private onPointerLeave = () => {
    this.hoveredCoord = null;
    this.hoverRing.visible = false;
  };

  private onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private onResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    this.keysPressed.add(e.code);

    if (e.code === 'Space') {
      e.preventDefault();
      if (this.phase === 'build') this.startNextWave();
    } else if (e.code === 'KeyQ') {
      this.armOverdrive();
    } else if (e.code === 'KeyC') {
      this.cycleCommander();
    } else if (e.code === 'Digit1') {
      this.setCameraPreset(1);
    } else if (e.code === 'Digit2') {
      this.setCameraPreset(2);
    } else if (e.code === 'Digit3') {
      this.setCameraPreset(3);
    } else if (e.code === 'Escape') {
      this.selectedDraftIndex = null;
      this.armedOverdrive = false;
      this.refreshValidMarkers();
      this.emitStats();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keysPressed.delete(e.code);
  };

  private updatePointerHex(clientX: number, clientY: number) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    const hit = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.groundPlane, hit)) {
      this.hoveredCoord = null;
      this.hoverRing.visible = false;
      return;
    }

    // Approximate world -> axial hex
    const qf = ((2 / 3) * hit.x) / HEX_RADIUS;
    const rf = ((-1 / 3) * hit.x + (Math.sqrt(3) / 3) * hit.z) / HEX_RADIUS;
    const sf = -qf - rf;
    let q = Math.round(qf);
    let r = Math.round(rf);
    const s = Math.round(sf);
    const qd = Math.abs(q - qf);
    const rd = Math.abs(r - rf);
    const sd = Math.abs(s - sf);
    if (qd > rd && qd > sd) q = -r - s;
    else if (rd > sd) r = -q - s;

    this.hoveredCoord = { q, r };
    const wp = hexToWorld(q, r);
    this.hoverRing.position.set(wp.x, 0.62, wp.z);
    this.hoverRing.visible = this.phase === 'build' || this.phase === 'wave';
  }

  private onPointerDown = (e: PointerEvent) => {
    soundEngine.unlock();
    this.draggingOrbit = true;
    this.didDragMove = false;
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    this.lastDragPos = { x: e.clientX, y: e.clientY };
    this.updatePointerHex(e.clientX, e.clientY);
  };

  private onPointerMove = (e: PointerEvent) => {
    if (e.target !== this.renderer.domElement) {
      this.hoveredCoord = null;
      this.hoverRing.visible = false;
    } else {
      this.updatePointerHex(e.clientX, e.clientY);
    }
    if (!this.draggingOrbit) return;

    const dx = e.clientX - this.lastDragPos.x;
    const dy = e.clientY - this.lastDragPos.y;
    const totalMove = Math.hypot(
      e.clientX - this.pointerDownPos.x,
      e.clientY - this.pointerDownPos.y,
    );

    if (totalMove > 6) {
      this.didDragMove = true;
      this.camYaw -= dx * 0.007;
      this.camPitch = Math.max(0.28, Math.min(1.32, this.camPitch + dy * 0.006));
    }
    this.lastDragPos = { x: e.clientX, y: e.clientY };
  };

  private onPointerUp = (e: PointerEvent) => {
    if (!this.draggingOrbit) return;
    this.draggingOrbit = false;
    if (this.didDragMove || e.button === 2) return;
    if (e.target !== this.renderer.domElement) return;

    this.updatePointerHex(e.clientX, e.clientY);
    if (!this.hoveredCoord) return;
    const { q, r } = this.hoveredCoord;
    const wp = hexToWorld(q, r);

    if (this.armedOverdrive) {
      this.triggerOverdriveAt(wp);
      return;
    }

    // Try placing drafted tile if one is selected during build phase
    if (this.phase === 'build' && this.selectedDraftIndex !== null) {
      const card = this.draftHand[this.selectedDraftIndex];
      if (card && this.grid.placeDraftCard(card, q, r)) {
        const key = hexKey(q, r);
        this.rebuildSingleTileMesh(key);

        if (isRoadKind(card)) {
          const tip = this.grid.getSpawnTip();
          const tipW = hexToWorld(tip.q, tip.r);
          this.portalGroup.position.set(tipW.x, 0.38, tipW.z);
          this.spawnBurst(wp.x, 0.9, wp.z, 16, 0xfbbf24);
          soundEngine.playTilePlace(true);
        } else {
          this.spawnBurst(wp.x, 0.9, wp.z, 14, 0x34d399);
          soundEngine.playTilePlace(false);
        }

        // Consume card from hand
        this.draftHand = this.draftHand.filter((_, i) => i !== this.selectedDraftIndex);
        this.selectedDraftIndex = this.draftHand.length > 0 ? 0 : null;
        this.selectedTileKey = key;
        this.refreshValidMarkers();
        this.updateSelectionVisuals();
        this.emitStats();
        return;
      }
    }

    // Otherwise select an existing island tile to inspect / build turret
    const key = hexKey(q, r);
    if (this.grid.tiles.has(key)) {
      this.selectedTileKey = key;
      this.updateSelectionVisuals();
      this.emitStats();
    } else {
      this.selectedTileKey = null;
      this.updateSelectionVisuals();
      this.emitStats();
    }
  };

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    this.camDist = Math.max(9, Math.min(36, this.camDist + e.deltaY * 0.015));
  };

  private updateSelectionVisuals() {
    if (!this.selectedTileKey) {
      this.selectionRing.visible = false;
      this.rangeCircle.visible = false;
      return;
    }
    const tile = this.grid.tiles.get(this.selectedTileKey);
    if (!tile) {
      this.selectionRing.visible = false;
      this.rangeCircle.visible = false;
      return;
    }
    const wp = hexToWorld(tile.q, tile.r);
    this.selectionRing.position.set(wp.x, 0.64, wp.z);
    this.selectionRing.visible = true;

    if (tile.turret) {
      const def = TURRET_MAP[tile.turret.kind];
      const mods = this.grid.getTurretModifiers(tile.q, tile.r);
      const effectiveRange = (def.range + mods.rangeBonus) * HEX_RADIUS * 1.45;
      this.rangeCircle.position.set(wp.x, 0.6, wp.z);
      this.rangeCircle.scale.setScalar(effectiveRange);
      this.rangeCircle.visible = true;
    } else {
      this.rangeCircle.visible = false;
    }
  }

  private loop = () => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const now = performance.now();
    const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    const simDt = rawDt * (this.phase === 'wave' ? this.gameSpeed : 1);
    this.elapsed += rawDt;

    this.oceanUniforms.uTime.value = this.elapsed;
    if (this.skyMat) {
      this.skyMat.uniforms.uCycle.value =
        0.5 - 0.5 * Math.cos(((this.elapsed % 300) / 300) * Math.PI * 2);
    }
    this.commanderRig.animate(this.elapsed);

    if (this.citadelBeacon) {
      this.citadelBeacon.rotation.y += rawDt * 1.8;
      this.citadelBeacon.position.y = 3.55 + Math.sin(this.elapsed * 2.5) * 0.14;
    }
    this.portalCore.scale.setScalar(0.95 + Math.sin(this.elapsed * 4.5) * 0.05);

    // Drift voxel clouds
    for (let i = 0; i < this.cloudGroup.children.length; i++) {
      const c = this.cloudGroup.children[i];
      c.position.x += rawDt * 0.55;
      if (c.position.x > 46) c.position.x = -46;
    }

    // Pulse valid draft slots
    for (let i = 0; i < this.validSlotMarkers.length; i++) {
      const m = this.validSlotMarkers[i].mesh;
      const mat = m.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.24 + Math.sin(this.elapsed * 4.2 + i) * 0.12;
    }

    this.updateCameraControls(rawDt);

    if (this.phase === 'wave' || this.phase === 'build') {
      this.sessionPlaySeconds += rawDt;
    }

    if (this.phase === 'wave') {
      this.updateSpawner(simDt);
      this.updateEnemies(simDt);
      this.updateTurrets(simDt);
      this.updateProjectiles(simDt);
      this.checkWaveCompletion();
    } else {
      this.updateProjectiles(rawDt);
    }

    if (this.overdriveCooldown > 0) {
      this.overdriveCooldown = Math.max(0, this.overdriveCooldown - simDt);
    }
    if (this.feverTimer > 0) {
      this.feverTimer -= rawDt;
      if (this.feverTimer <= 0) {
        this.feverMult = 1;
        this.feverProgress = 0;
        this.emitStats();
      }
    }

    this.updateBeamsAndRings(rawDt);
    this.updateParticles(rawDt);
    this.renderer.render(this.scene, this.camera);
  };

  private updateCameraControls(dt: number) {
    const panSpeed = 14 * dt;
    const forward = new THREE.Vector3(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    const right = new THREE.Vector3(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));

    if (this.keysPressed.has('KeyW') || this.keysPressed.has('ArrowUp')) {
      this.camTarget.addScaledVector(forward, panSpeed);
    }
    if (this.keysPressed.has('KeyS') || this.keysPressed.has('ArrowDown')) {
      this.camTarget.addScaledVector(forward, -panSpeed);
    }
    if (this.keysPressed.has('KeyA') || this.keysPressed.has('ArrowLeft')) {
      this.camTarget.addScaledVector(right, -panSpeed);
    }
    if (this.keysPressed.has('KeyD') || this.keysPressed.has('ArrowRight')) {
      this.camTarget.addScaledVector(right, panSpeed);
    }

    this.camTarget.x = Math.max(-16, Math.min(16, this.camTarget.x));
    this.camTarget.z = Math.max(-16, Math.min(16, this.camTarget.z));

    const horizDist = Math.cos(this.camPitch) * this.camDist;
    const vertDist = Math.sin(this.camPitch) * this.camDist;

    this.camera.position.set(
      this.camTarget.x + Math.sin(this.camYaw) * horizDist,
      this.camTarget.y + vertDist,
      this.camTarget.z + Math.cos(this.camYaw) * horizDist,
    );
    this.camera.lookAt(this.camTarget.x, 0.5, this.camTarget.z);
  }

  private updateSpawner(dt: number) {
    if (this.spawnQueue.length === 0) return;
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      const next = this.spawnQueue.shift()!;
      this.spawnEnemy(next.kind);
      this.spawnTimer = this.spawnQueue[0]?.delay ?? 0;
      this.emitStats();
    }
  }

  private spawnEnemy(kind: EnemyKind, customPos?: THREE.Vector3, customWpIdx?: number) {
    const startIdx = customWpIdx ?? Math.max(1, this.grid.roadPath.length - 1);
    const coord = this.grid.roadPath[startIdx] ?? { q: 1, r: 0 };
    const wp = hexToWorld(coord.q, coord.r);

    const scaleWave = 1;
    let hp = 42 * scaleWave;
    let speed = 2.45;
    let bounty = 7;
    let shield = 0;
    let color = 0x38bdf8;
    let size = 0.56;
    let isBoss = false;

    if (kind === 'golem') {
      hp = 128 * scaleWave;
      speed = 1.48;
      bounty = 14;
      color = 0x78716c;
      size = 0.84;
    } else if (kind === 'splitter') {
      hp = 72 * scaleWave;
      speed = 2.05;
      bounty = 10;
      color = 0xf472b6;
      size = 0.68;
    } else if (kind === 'shard') {
      hp = 26 * scaleWave;
      speed = 3.2;
      bounty = 4;
      color = 0xf9a8d4;
      size = 0.38;
    } else if (kind === 'sentinel') {
      hp = 68 * scaleWave;
      speed = 2.1;
      bounty = 13;
      shield = 45 * scaleWave;
      color = 0x818cf8;
      size = 0.64;
    } else if (kind === 'boss') {
      hp = 540 * scaleWave;
      speed = 1.15;
      bounty = 75;
      color = 0xef4444;
      size = 1.18;
      isBoss = true;
    }

    const mesh = new THREE.Group();
    const coreMat = new THREE.MeshLambertMaterial({ color });
    const cube = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), coreMat);
    cube.position.y = size * 0.5;
    cube.castShadow = true;
    mesh.add(cube);

    if (isBoss) {
      const crown = new THREE.Mesh(
        new THREE.BoxGeometry(size * 0.6, 0.24, size * 0.6),
        new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
      );
      crown.position.y = size + 0.14;
      mesh.add(crown);
    } else if (shield > 0) {
      const ring = new THREE.Mesh(
        new THREE.BoxGeometry(size * 1.32, 0.12, size * 1.32),
        new THREE.MeshBasicMaterial({ color: 0x67e8f9 }),
      );
      ring.position.y = size * 0.55;
      mesh.add(ring);
    }

    const barBg = new THREE.Mesh(
      new THREE.BoxGeometry(size * 1.25, 0.08, 0.08),
      new THREE.MeshBasicMaterial({ color: 0x0f172a }),
    );
    barBg.position.y = size + 0.36;
    const hpBarFill = new THREE.Mesh(
      new THREE.BoxGeometry(size * 1.2, 0.09, 0.09),
      new THREE.MeshBasicMaterial({ color: isBoss ? 0xfacc15 : 0x34d399 }),
    );
    hpBarFill.position.y = size + 0.36;
    mesh.add(barBg, hpBarFill);

    const pos = customPos ? customPos.clone() : new THREE.Vector3(wp.x, 0.52, wp.z);
    mesh.position.copy(pos);
    this.entityGroup.add(mesh);

    this.enemies.push({
      id: this.nextEnemyId++,
      kind,
      mesh,
      hpBarFill,
      waypointIdx: startIdx,
      segmentT: 0,
      pos,
      hp,
      maxHp: hp,
      speed,
      bounty,
      slowTimer: 0,
      shield,
      isBoss,
    });
  }

  private updateEnemies(dt: number) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);

      const curCoord = this.grid.roadPath[e.waypointIdx];
      const nextIdx = e.waypointIdx - 1;
      const nextCoord = this.grid.roadPath[nextIdx];

      if (!curCoord || !nextCoord) {
        // Reached Citadel Keep!
        this.entityGroup.remove(e.mesh);
        this.enemies.splice(i, 1);
        const dmg = e.isBoss ? 6 : 1;
        this.bastionHp = Math.max(0, this.bastionHp - dmg);
        this.waveDamageTaken += dmg;
        soundEngine.playHitBastion();

        if (this.waveContract && this.waveContract.title.startsWith('Hold the Gate')) {
          this.waveContract.progress = 0;
        }

        if (this.bastionHp <= 0) {
          this.handleGameOver();
          return;
        }
        this.emitStats();
        continue;
      }

      const tile = this.grid.tiles.get(hexKey(curCoord.q, curCoord.r));
      const tarFactor = tile?.kind === 'road_tar' ? 0.65 : 1.0;
      const frostFactor = e.slowTimer > 0 ? 0.58 : 1.0;
      const effSpeed = e.speed * tarFactor * frostFactor;

      const pA = hexToWorld(curCoord.q, curCoord.r);
      const pB = hexToWorld(nextCoord.q, nextCoord.r);
      const segLen = Math.max(0.1, Math.hypot(pB.x - pA.x, pB.z - pA.z));

      e.segmentT += (effSpeed * dt) / segLen;
      while (e.segmentT >= 1 && e.waypointIdx > 1) {
        e.segmentT -= 1;
        e.waypointIdx--;
      }

      const cA = this.grid.roadPath[e.waypointIdx];
      const cB = this.grid.roadPath[Math.max(0, e.waypointIdx - 1)];
      const wA = hexToWorld(cA.q, cA.r);
      const wB = hexToWorld(cB.q, cB.r);

      e.pos.x = wA.x + (wB.x - wA.x) * Math.min(1, e.segmentT);
      e.pos.z = wA.z + (wB.z - wA.z) * Math.min(1, e.segmentT);
      e.pos.y = 0.5 + Math.abs(Math.sin(this.elapsed * 9 + e.id)) * 0.14;
      e.mesh.position.copy(e.pos);
      e.mesh.lookAt(wB.x, e.pos.y, wB.z);
    }
  }

  private updateTurrets(dt: number) {
    const relicRateBonus = 1 + (this.activeRelicCounts.get('overclocked_coils') ?? 0) * 0.22;
    const metaDmgBonus = 1 + this.meta.metaUpgrades.turret_power * 0.1;

    for (const tile of this.grid.tiles.values()) {
      if (!tile.turret) continue;
      const t = tile.turret;
      const def = TURRET_MAP[t.kind];
      const mods = this.grid.getTurretModifiers(tile.q, tile.r);

      const rig = this.turretRigs.get(tile.key);
      if (rig) {
        if (rig.crystalSpin) rig.crystalSpin.rotation.y += dt * 2.4;
        if (t.recoil > 0) {
          t.recoil = Math.max(0, t.recoil - dt * 4);
          rig.headPivot.position.y = 0.56 - t.recoil * 0.08;
        }
      }

      t.cooldown -= dt;
      if (t.cooldown > 0 || this.enemies.length === 0) continue;

      const tPos = hexToWorld(tile.q, tile.r);
      const rangeWorld = (def.range + mods.rangeBonus) * HEX_RADIUS * 1.45;

      // Pick enemy closest to Citadel within range
      let bestTarget: EnemyEntity | null = null;
      let bestScore = Infinity;
      for (const e of this.enemies) {
        const d = Math.hypot(e.pos.x - tPos.x, e.pos.z - tPos.z);
        if (d <= rangeWorld) {
          const progressScore = e.waypointIdx - e.segmentT;
          if (progressScore < bestScore) {
            bestScore = progressScore;
            bestTarget = e;
          }
        }
      }

      if (!bestTarget) continue;

      const tierDmgMult = t.tier === 1 ? 1 : t.tier === 2 ? 1.6 : 2.55;
      const feverRateMult = 1 + (this.feverMult - 1) * 0.14;
      const finalRate = def.fireRate * mods.fireRateMult * relicRateBonus * feverRateMult;
      t.cooldown = 1 / finalRate;
      t.recoil = 1;

      const critChance = (this.activeRelicCounts.get('overclocked_coils') ?? 0) * 0.1 + 0.08;
      const isCrit = Math.random() < critChance;
      const finalDmg =
        def.damage *
        tierDmgMult *
        mods.damageMult *
        metaDmgBonus *
        (isCrit ? 1.75 : 1.0);

      if (rig) {
        const yaw = Math.atan2(bestTarget.pos.x - tPos.x, bestTarget.pos.z - tPos.z);
        t.aimYaw = yaw;
        rig.headPivot.rotation.y = yaw;
      }

      soundEngine.playShot(t.kind);

      if (t.kind === 'frost') {
        this.spawnRing(tPos.x, tPos.z, rangeWorld * 0.9, 0x38bdf8, 0.36);
        for (const e of [...this.enemies]) {
          const d = Math.hypot(e.pos.x - tPos.x, e.pos.z - tPos.z);
          if (d <= rangeWorld) {
            e.slowTimer = Math.max(e.slowTimer, 2.4);
            this.damageEnemy(e, finalDmg, isCrit, tile.key);
          }
        }
      } else if (t.kind === 'tesla') {
        const chains = def.chainCount + (this.activeRelicCounts.get('arc_overload') ?? 0) * 2 + (t.tier - 1);
        const hitIds = new Set<number>();
        let prevPos = new THREE.Vector3(tPos.x, 1.85, tPos.z);
        let cur: EnemyEntity | null = bestTarget;

        for (let c = 0; c < chains && cur; c++) {
          hitIds.add(cur.id);
          this.spawnBeam(prevPos, new THREE.Vector3(cur.pos.x, cur.pos.y + 0.3, cur.pos.z), 0xd946ef);
          const nextPrev = cur.pos.clone();
          const dmgThis = finalDmg * (c === 0 ? 1 : 0.72) * (cur.shield > 0 ? 1.8 : 1);
          this.damageEnemy(cur, dmgThis, isCrit, tile.key);

          // Find nearest unhit neighbor
          let nextTarget: EnemyEntity | null = null;
          let minD = 4.2;
          for (const cand of this.enemies) {
            if (hitIds.has(cand.id)) continue;
            const d = Math.hypot(cand.pos.x - nextPrev.x, cand.pos.z - nextPrev.z);
            if (d < minD) {
              minD = d;
              nextTarget = cand;
            }
          }
          prevPos = nextPrev;
          cur = nextTarget;
        }
      } else {
        const shots =
          t.kind === 'ballista' && (this.activeRelicCounts.get('arc_overload') ?? 0) > 0 ? 2 : 1;
        for (let s = 0; s < shots; s++) {
          const startPos = new THREE.Vector3(
            tPos.x + (s === 1 ? 0.2 : 0),
            t.kind === 'mortar' ? 1.55 : 1.18,
            tPos.z,
          );
          const projMesh = new THREE.Mesh(
            new THREE.BoxGeometry(t.kind === 'mortar' ? 0.32 : 0.16, 0.16, t.kind === 'mortar' ? 0.32 : 0.36),
            new THREE.MeshBasicMaterial({ color: t.kind === 'mortar' ? 0xf97316 : 0xfef08a }),
          );
          projMesh.position.copy(startPos);
          this.fxGroup.add(projMesh);

          this.projectiles.push({
            mesh: projMesh,
            pos: startPos.clone(),
            startPos,
            targetPos: bestTarget.pos.clone(),
            targetEnemyId: bestTarget.id,
            kind: t.kind,
            damage: finalDmg,
            splashRadius: def.splashRadius * HEX_RADIUS,
            slowFactor: 0,
            isCrit,
            progress: 0,
            duration: t.kind === 'mortar' ? 0.48 : 0.18,
            sourceTileKey: tile.key,
          });
        }
      }
    }
  }

  private updateProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.progress += dt / p.duration;

      if (p.targetEnemyId !== null) {
        const tgt = this.enemies.find((e) => e.id === p.targetEnemyId);
        if (tgt) p.targetPos.copy(tgt.pos);
      }

      const t = Math.min(1, p.progress);
      p.pos.lerpVectors(p.startPos, p.targetPos, t);
      if (p.kind === 'mortar') {
        p.pos.y += Math.sin(t * Math.PI) * 2.6;
      }
      p.mesh.position.copy(p.pos);
      p.mesh.lookAt(p.targetPos);

      if (p.progress >= 1) {
        this.fxGroup.remove(p.mesh);
        this.projectiles.splice(i, 1);

        if (p.splashRadius > 0) {
          this.spawnRing(p.targetPos.x, p.targetPos.z, p.splashRadius, 0xf97316, 0.32);
          this.spawnBurst(p.targetPos.x, 0.8, p.targetPos.z, 12, 0xfb923c);
          for (const e of [...this.enemies]) {
            const d = Math.hypot(e.pos.x - p.targetPos.x, e.pos.z - p.targetPos.z);
            if (d <= p.splashRadius) {
              this.damageEnemy(e, p.damage * (1 - (d / p.splashRadius) * 0.35), p.isCrit, p.sourceTileKey);
            }
          }
        } else if (p.targetEnemyId !== null) {
          const tgt = this.enemies.find((e) => e.id === p.targetEnemyId);
          if (tgt) {
            this.damageEnemy(tgt, p.damage, p.isCrit, p.sourceTileKey);
          }
        }
      }
    }
  }

  private damageEnemy(
    enemy: EnemyEntity,
    rawDmg: number,
    isCrit: boolean,
    sourceTileKey: string | null,
  ) {
    if (enemy.hp <= 0) return;

    const shatterMult =
      enemy.slowTimer > 0 && (this.activeRelicCounts.get('shatter_ice') ?? 0) > 0
        ? 1 + (this.activeRelicCounts.get('shatter_ice') ?? 0) * 0.35
        : 1;
    let remainingDmg = rawDmg * shatterMult;

    if (enemy.shield > 0) {
      const absorbed = Math.min(enemy.shield, remainingDmg);
      enemy.shield -= absorbed;
      remainingDmg -= absorbed * 0.7;
    }

    enemy.hp -= remainingDmg;

    if (sourceTileKey) {
      const srcTile = this.grid.tiles.get(sourceTileKey);
      if (srcTile?.turret) {
        srcTile.turret.totalDamage += Math.round(remainingDmg);
      }
    }

    const ratio = Math.max(0.01, enemy.hp / enemy.maxHp);
    enemy.hpBarFill.scale.x = ratio;

    if (isCrit) {
      this.spawnBurst(enemy.pos.x, enemy.pos.y + 0.4, enemy.pos.z, 5, 0xfacc15);
    }

    if (enemy.hp <= 0) {
      const idx = this.enemies.indexOf(enemy);
      if (idx >= 0) this.enemies.splice(idx, 1);
      this.entityGroup.remove(enemy.mesh);

      this.totalKills++;
      this.meta.totalKills++;

      if (sourceTileKey) {
        const srcTile = this.grid.tiles.get(sourceTileKey);
        if (srcTile?.turret) srcTile.turret.kills++;
      }

      // Fever multiplier stack
      this.feverTimer = 4.2;
      this.feverProgress = Math.min(100, this.feverProgress + (enemy.isBoss ? 50 : 14));
      if (this.feverProgress >= 100 && this.feverMult < 3) {
        this.feverMult = Number(Math.min(3, this.feverMult + 0.5).toFixed(1));
        this.feverProgress = 25;
        soundEngine.playComboChime(this.feverMult);
      }

      if (
        this.waveContract &&
        this.waveContract.title.startsWith('Fever Frenzy') &&
        this.feverMult >= 2
      ) {
        this.waveContract.progress = Math.min(
          this.waveContract.target,
          this.waveContract.progress + 1,
        );
        if (this.waveContract.progress >= this.waveContract.target) {
          this.waveContract.completed = true;
        }
      }

      // Path bonus + Gilded Road + Relic multipliers
      const curCoord = this.grid.roadPath[enemy.waypointIdx];
      const standingTile = curCoord ? this.grid.tiles.get(hexKey(curCoord.q, curCoord.r)) : undefined;
      const goldRoadMult = standingTile?.kind === 'road_gold' ? 1.45 : 1.0;
      const pathGreedy =
        1 +
        Math.max(0, this.grid.roadPath.length - 4) *
          (0.06 +
            this.meta.metaUpgrades.path_greed * 0.02 +
            (this.activeRelicCounts.get('long_march') ?? 0) * 0.05);

      const goldEarned = Math.max(
        1,
        Math.round(enemy.bounty * pathGreedy * goldRoadMult * this.feverMult),
      );
      this.gold += goldEarned;

      this.spawnBurst(enemy.pos.x, 0.7, enemy.pos.z, enemy.isBoss ? 28 : 10, enemy.isBoss ? 0xfacc15 : 0x34d399);
      this.spawnTrailParticles(enemy.pos.x, 0.7, enemy.pos.z, 0, 0, 0xfacc15, 4);
      soundEngine.playKill(enemy.isBoss);

      // Volatile Shrapnel relic explosion
      const shrapnelStacks = this.activeRelicCounts.get('volatile_cores') ?? 0;
      if (shrapnelStacks > 0) {
        this.spawnRing(enemy.pos.x, enemy.pos.z, 2.2, 0xfb923c, 0.25);
        for (const other of [...this.enemies]) {
          if (Math.hypot(other.pos.x - enemy.pos.x, other.pos.z - enemy.pos.z) <= 2.3) {
            this.damageEnemy(other, 28 * shrapnelStacks, false, null);
          }
        }
      }

      // Splitter spawns 2 fast Mini-Shards
      if (enemy.kind === 'splitter') {
        this.spawnEnemy('shard', enemy.pos, enemy.waypointIdx);
        this.spawnEnemy(
          'shard',
          new THREE.Vector3(enemy.pos.x + 0.35, enemy.pos.y, enemy.pos.z - 0.3),
          enemy.waypointIdx,
        );
      }

      this.emitStats();
    }
  }

  private checkWaveCompletion() {
    if (this.phase !== 'wave') return;
    if (this.spawnQueue.length > 0 || this.enemies.length > 0) return;

    // Clear rewards
    const waveClearGold =
      35 +
      this.wave * 12 +
      this.grid.countBiomeTiles('quarry') * 14 +
      (this.activeRelicCounts.get('timber_tithe') ?? 0) * 25;
    this.gold += waveClearGold;

    const springHeal = this.grid.countBiomeTiles('spring') * 2;
    if (springHeal > 0) {
      this.bastionHp = Math.min(this.bastionMaxHp, this.bastionHp + springHeal);
    }

    let shardsEarned = 3 + Math.floor(this.wave / 2) + (this.wave % 5 === 0 ? 5 : 0);
    if (this.waveContract) {
      if (this.waveContract.title.startsWith('Hold the Gate') && this.waveDamageTaken === 0) {
        this.waveContract.completed = true;
      }
      if (this.waveContract.completed) {
        shardsEarned += this.waveContract.rewardShards;
      }
    }

    this.meta.shards += shardsEarned;
    if (this.wave > this.meta.bestWave) {
      this.meta.bestWave = this.wave;
    }
    if (this.wave >= 5) {
      const splitSec = Math.round(this.sessionPlaySeconds);
      if (this.bestRunSec === null || splitSec < this.bestRunSec) this.bestRunSec = splitSec;
    }
    this.saveMeta();
    this.syncRiftTelemetry();

    // Roll 3 Roguelite Relic choices
    const shuffled = [...RELICS].sort(() => Math.random() - 0.5);
    this.relicChoices = shuffled.slice(0, 3);
    this.phase = 'relic_pick';
    soundEngine.playRelic();

    this.onToast({
      title: `Wave ${this.wave} Cleared!`,
      subtitle: `+${waveClearGold} Gold • +${shardsEarned} Crown Shards`,
      tone: 'emerald',
    });
    this.emitStats();
  }

  private handleGameOver() {
    this.phase = 'gameover';
    for (const e of this.enemies) this.entityGroup.remove(e.mesh);
    this.enemies = [];
    this.spawnQueue = [];
    if (this.wave > this.meta.bestWave) {
      this.meta.bestWave = this.wave;
    }
    this.saveMeta();
    this.syncRiftTelemetry();
    this.onToast({
      title: 'Citadel Breached',
      subtitle: `Reached Wave ${this.wave} — Spend Crown Shards in the Armory!`,
      tone: 'rose',
    });
    this.emitStats();
  }

  private spawnBeam(a: THREE.Vector3, b: THREE.Vector3, colorHex: number) {
    const mid = new THREE.Vector3().lerpVectors(a, b, 0.5);
    mid.y += 0.45;
    const geo = new THREE.BufferGeometry().setFromPoints([a, mid, b]);
    const mat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95 });
    const line = new THREE.Line(geo, mat);
    this.fxGroup.add(line);
    this.beams.push({ line, life: 0, maxLife: 0.16 });
  }

  private spawnRing(x: number, z: number, maxScale: number, colorHex: number, maxLife: number) {
    const geo = new THREE.RingGeometry(0.75, 1.0, 28);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.8,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, 0.65, z);
    mesh.scale.setScalar(0.2);
    this.fxGroup.add(mesh);
    this.rings.push({ mesh, life: 0, maxLife, maxScale });
  }

  private spawnBurst(x: number, y: number, z: number, count: number, colorHex: number) {
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i];
      if (!p.active) {
        p.active = true;
        p.x = x;
        p.y = y;
        p.z = z;
        p.vx = (Math.random() - 0.5) * 6;
        p.vy = 2.5 + Math.random() * 4.5;
        p.vz = (Math.random() - 0.5) * 6;
        p.life = 0;
        p.maxLife = 0.38 + Math.random() * 0.25;
        p.colorHex = colorHex;
        spawned++;
      }
    }
  }

  private spawnTrailParticles(
    sx: number,
    sy: number,
    sz: number,
    tx: number,
    tz: number,
    colorHex: number,
    count: number,
  ) {
    const dx = tx - sx;
    const dz = tz - sz;
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i];
      if (!p.active) {
        const maxLife = 0.35 + spawned * 0.04;
        p.active = true;
        p.x = sx + (Math.random() - 0.5) * 0.25;
        p.y = sy;
        p.z = sz + (Math.random() - 0.5) * 0.25;
        p.vx = dx / maxLife + (Math.random() - 0.5) * 0.7;
        p.vy = 2.8 + Math.random() * 0.8;
        p.vz = dz / maxLife + (Math.random() - 0.5) * 0.7;
        p.life = 0;
        p.maxLife = maxLife;
        p.colorHex = colorHex;
        spawned++;
      }
    }
  }

  private syncRiftTelemetry() {
    const badges: string[] = [];
    if (this.totalKills >= 15) badges.push('First Defense');
    if (this.feverMult >= 2.0) badges.push('Fever x2');
    if (this.meta.bestWave >= 5) badges.push('Wave 5 Shield');
    if (this.meta.bestWave >= 10) badges.push('Bastion Master');
    publishRiftTelemetry({
      gameId: 'hexabastion',
      title: 'HexaBastion',
      scoreLabel: 'Enemies Slain',
      scoreValue: this.meta.totalKills,
      bestMilestone: this.meta.bestWave,
      bestRunSec: this.bestRunSec,
      badges,
      updatedAt: new Date().toISOString(),
    });
  }

  private updateBeamsAndRings(dt: number) {
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.life += dt;
      (b.line.material as THREE.LineBasicMaterial).opacity = Math.max(0, 1 - b.life / b.maxLife);
      if (b.life >= b.maxLife) {
        this.fxGroup.remove(b.line);
        b.line.geometry.dispose();
        this.beams.splice(i, 1);
      }
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life += dt;
      const pct = Math.min(1, r.life / r.maxLife);
      r.mesh.scale.setScalar(0.25 + r.maxScale * pct);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.85 * (1 - pct));
      if (r.life >= r.maxLife) {
        this.fxGroup.remove(r.mesh);
        r.mesh.geometry.dispose();
        this.rings.splice(i, 1);
      }
    }
  }

  private updateParticles(dt: number) {
    const color = new THREE.Color();
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) {
        this.dummyObj.position.set(0, -100, 0);
        this.dummyObj.scale.setScalar(0.001);
        this.dummyObj.updateMatrix();
        this.particleMesh.setMatrixAt(i, this.dummyObj.matrix);
        continue;
      }

      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }

      p.vy -= 11 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      const s = 1 - p.life / p.maxLife;
      this.dummyObj.position.set(p.x, p.y, p.z);
      this.dummyObj.scale.setScalar(s);
      this.dummyObj.updateMatrix();
      this.particleMesh.setMatrixAt(i, this.dummyObj.matrix);
      this.particleMesh.setColorAt(i, color.setHex(p.colorHex));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
  }

  private emitStats() {
    let turretCount = 0;
    for (const t of this.grid.tiles.values()) {
      if (t.turret) turretCount++;
    }

    let selectedSnapshot: GameStatsSnapshot['selectedTile'] = null;
    if (this.selectedTileKey) {
      const t = this.grid.tiles.get(this.selectedTileKey);
      if (t) {
        const label =
          t.kind === 'citadel'
            ? 'Citadel Keep'
            : DRAFT_CARDS[t.kind as DraftCardKind]?.name ?? t.kind;
        const mods = this.grid.getTurretModifiers(t.q, t.r);
        selectedSnapshot = {
          key: t.key,
          q: t.q,
          r: t.r,
          kind: t.kind,
          label,
          canBuildTurret: this.grid.canBuildTurretAt(t.q, t.r),
          turret: t.turret
            ? {
                kind: t.turret.kind,
                name: TURRET_MAP[t.turret.kind].name,
                tier: t.turret.tier,
                upgradeCost: getTurretUpgradeCost(t.turret.kind, t.turret.tier),
                sellRefund: this.computeSellRefund(t.turret.kind, t.turret.tier),
                totalDamage: t.turret.totalDamage,
                kills: t.turret.kills,
                buffSummary: mods.buffSummary,
              }
            : null,
        };
      }
    }

    const boss = this.enemies.find((e) => e.isBoss);
    const pathLen = this.grid.roadPath.length;
    const pathBonusPct = Math.round(
      Math.max(0, pathLen - 4) *
        (6 +
          this.meta.metaUpgrades.path_greed * 2 +
          (this.activeRelicCounts.get('long_march') ?? 0) * 5),
    );
    const maxCd = Math.max(8, 18 - this.meta.metaUpgrades.overdrive_cd * 1.5);

    this.onStats({
      phase: this.phase,
      commanderId: this.meta.commanderId,
      wave: this.wave,
      bestWave: this.meta.bestWave,
      gold: this.gold,
      shards: this.meta.shards,
      bastionHp: this.bastionHp,
      bastionMaxHp: this.bastionMaxHp,
      pathLength: pathLen,
      pathBonusPct,
      tileCount: this.grid.tiles.size,
      turretCount,
      enemiesRemaining: this.enemies.length + this.spawnQueue.length,
      feverMult: this.feverMult,
      feverProgress: this.feverProgress,
      overdriveCooldown: this.overdriveCooldown,
      overdriveMaxCooldown: maxCd,
      overdriveReady: this.overdriveCooldown <= 0,
      gameSpeed: this.gameSpeed,
      draftHand: [...this.draftHand],
      selectedDraftIndex: this.selectedDraftIndex,
      rerollCost: this.rerollCost,
      selectedTile: selectedSnapshot,
      relicChoices: [...this.relicChoices],
      activeRelics: Array.from(this.activeRelicCounts.entries()).map(([id, count]) => ({
        id,
        count,
      })),
      waveContract: this.waveContract ? { ...this.waveContract } : null,
      metaUpgrades: { ...this.meta.metaUpgrades },
      bossActive: boss
        ? { name: `Wave ${this.wave} Dread Monolith`, hp: boss.hp, maxHp: boss.maxHp }
        : null,
      totalKills: this.totalKills,
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('pointerleave', this.onPointerLeave);
    dom.removeEventListener('wheel', this.onWheel);
    dom.removeEventListener('contextmenu', this.onContextMenu);
    this.texPack.dispose();
    this.renderer.dispose();
    dom.remove();
  }
}
