import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundFX } from './audio';
import {
  findEarliestObstacleHit,
  getZombieCapsule,
  resolveEntityArenaCollisions,
  segmentHitsPlayerCylinder,
  testSegmentHitsZombie,
  type ObstacleBox,
} from './collision';
import { BIOMES, getCharacterLoadout, getWeaponElement, RELICS, SURVIVORS } from './data';
import { buildOpenWorldSector } from './openworld';
import { attachMutationGraft, createSurvivorRig, createZombieRig, type SurvivorRig, type ZombieRig } from './rigs';
import {
  buildBossIntroCutscene,
  buildOpeningCutscene,
  buildSectionClearCutscene,
  getBossNameForFloor,
} from './story';
import { createProceduralTexturePack, type ProceduralTexturePack } from './textures';
import type {
  BiomeDef,
  CharacterLoadout,
  CutsceneBeat,
  ElementKind,
  FloatingDamagePopup,
  GamePhase,
  HitPopupKind,
  HudSnapshot,
  InputScheme,
  RadarBlip,
  RelicDef,
  SquadSlotConfig,
  SurvivorDef,
  ZombieKind,
} from './types';

interface PlayerEntity {
  slotIndex: number;
  char: SurvivorDef;
  loadout: CharacterLoadout;
  rig: SurvivorRig;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  aimAngle: number;
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  staminaDelay: number;
  flasks: number;
  maxFlasks: number;
  activeSlot: 'primary' | 'sidearm';
  primaryAmmo: number;
  sidearmAmmo: number;
  reloadTimer: number;
  reloadTotal: number;
  fireCooldown: number;
  powerCooldown: number;
  dashCooldown: number;
  meleeCooldown: number;
  meleeSwingTimer: number;
  comboStep: number;
  iFrameTimer: number;
  invulnTimer: number;
  hitFlashTimer: number;
  evadePopupCooldown: number;
  modCharge: number;
  isGuarding: boolean;
  isAiming: boolean;
  isSprinting: boolean;
  isCrouching: boolean;
  flashlightOn: boolean;
  downed: boolean;
  reviveProgress: number;
  walkPhase: number;
  recoilOffset: number;
  kills: number;
  damageDealt: number;
  inputScheme: InputScheme;
  autoAim: boolean;
  passiveShotCount: number;
  passiveKillCount: number;
  passiveSustainedFire: number;
  passiveHasteTimer: number;
  passiveFireBuffTimer: number;
  passiveMeleeStacks: number;
  passiveMeleeStackTimer: number;
  passiveReloadBuffTimer: number;
  passiveOutOfCombatTimer: number;
  passiveOverkillReady: boolean;
  prevSwapPressed: boolean;
  prevReloadPressed: boolean;
  prevRelicPressed: boolean;
  prevMeleePressed: boolean;
  prevPowerPressed: boolean;
  prevModPressed: boolean;
  prevDodgePressed: boolean;
}

interface ZombieEntity {
  id: number;
  kind: ZombieKind;
  rig: ZombieRig;
  x: number;
  y: number;
  z: number;
  prevX: number;
  prevY: number;
  prevZ: number;
  vx: number;
  vz: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  radius: number;
  fusionCount: number;
  attackCooldown: number;
  slamCooldown: number;
  pounceCooldown: number;
  spitCooldown: number;
  aiState: 'chase' | 'windup' | 'recover';
  aiTimer: number;
  aiTotal: number;
  pendingAttack: 'melee' | 'slam' | 'lunge' | 'spit';
  hasDealtLungeHit: boolean;
  staggerTimer: number;
  hitFlashTimer: number;
  weakspotFlashTimer: number;
  slowTimer: number;
  burnTimer: number;
  burnDps: number;
  poisonTimer: number;
  poisonDps: number;
  bleedStacks: number;
  bleedTimer: number;
  corrosiveTimer: number;
  frostStacks: number;
  frostTimer: number;
  shockTimer: number;
  elemTick: number;
  walkPhase: number;
  pendingDeath: boolean;
  killerSlot: number;
  lastHitFromX: number;
  lastHitFromZ: number;
  wasLastHitWeakspot: boolean;
  scoreValue: number;
  coreDrop: number;
}

interface ProjectileEntity {
  mesh: THREE.Mesh;
  ownerSlot: number;
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  dz: number;
  speed: number;
  gravity: number;
  damage: number;
  rangeLeft: number;
  maxRange: number;
  pierceLeft: number;
  knockback: number;
  radius: number;
  explosionRadius: number;
  chainCount: number;
  burnDps: number;
  slowFactor: number;
  poisonDps: number;
  hitIds: Set<number>;
  isEnemy: boolean;
  element: ElementKind;
  wasCrit: boolean;
}

interface DestructibleProp {
  id: number;
  kind: 'barrel' | 'crate' | 'duck';
  x: number;
  z: number;
  radius: number;
  hp: number;
  alive: boolean;
  mesh: THREE.Object3D;
}

interface InteractableProp {
  id: number;
  kind: 'steam_valve' | 'electric_panel' | 'med_cabinet' | 'ammo_crate' | 'secret_shrine';
  label: string;
  x: number;
  z: number;
  dirX: number;
  dirZ: number;
  radius: number;
  cooldown: number;
  activeTimer: number;
  opened: boolean;
  secretId?: string;
  mesh: THREE.Group;
  ledMat?: THREE.MeshStandardMaterial;
}

interface TurretEntity {
  x: number;
  y: number;
  z: number;
  ownerSlot: number;
  life: number;
  cooldown: number;
  mesh: THREE.Group;
  head: THREE.Group;
}

interface HazardZone {
  x: number;
  z: number;
  radius: number;
  life: number;
  tickTimer: number;
  kind: 'enemy_acid' | 'player_fire' | 'player_stasis' | 'player_gravity';
  ownerSlot: number;
  dps: number;
  mesh: THREE.Mesh;
}

interface PickupEntity {
  kind: 'core' | 'medkit' | 'ammo';
  x: number;
  z: number;
  value: number;
  age: number;
  mesh: THREE.Mesh;
}

interface ParticleEntity {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  gravity: number;
}

interface RingVfx {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
  startScale: number;
  endScale: number;
}

interface WorldPopup {
  id: number;
  wx: number;
  wy: number;
  wz: number;
  amount: number;
  kind: HitPopupKind;
  element?: ElementKind;
  label?: string;
  age: number;
  maxAge: number;
}

interface RunModifiers {
  damageMult: number;
  fireRateMult: number;
  extraProjectile: number;
  pierceBonus: number;
  critBonus: number;
  explosionBonus: number;
  maxHpBonus: number;
  lifesteal: number;
  moveSpeedMult: number;
  cooldownMult: number;
  dashCooldownMult: number;
  pickupRadiusMult: number;
  grantedElements: ElementKind[];
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onUnlockCharacter: (charId: string) => void;
  onIncrementStat: (stat: 'kills' | 'barrels' | 'crates' | 'pyro', amount: number) => void;
  onRunEnd: (coresEarned: number, floorReached: number, totalKills: number) => void;
}

const _vec3 = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _ndcCenter = new THREE.Vector2(0, 0);
const _raycaster = new THREE.Raycaster();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

export class DeadsectorEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private envTex: THREE.Texture | null = null;
  private texPack!: ProceduralTexturePack;
  private isSoftwareGl = false;

  private hemiLight!: THREE.HemisphereLight;
  private keyLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private flashlight!: THREE.SpotLight;
  private flashlightTarget = new THREE.Object3D();
  private muzzleLight!: THREE.PointLight;
  private lanternLight!: THREE.PointLight;

  private arenaGroup = new THREE.Group();
  private showcaseGroup = new THREE.Group();
  private showcaseRig: SurvivorRig | null = null;
  private showcaseCharId = 'vance_warden';

  private arenaHalfSize = 76;
  private obstacles: ObstacleBox[] = [];
  private destructibles: DestructibleProp[] = [];
  private interactables: InteractableProp[] = [];
  private decals: THREE.Mesh[] = [];
  private portalMesh: THREE.Group | null = null;
  private gateBarrierMesh: THREE.Group | null = null;
  private radarLandmarks: Array<{ x: number; z: number; kind: 'shrine' | 'supply' }> = [];
  private portalPos = new THREE.Vector3(0, 0, -64);
  private worldStonePos = new THREE.Vector3(14, 0, 12);
  private worldStoneCooldown = 0;

  private phase: GamePhase = 'title';
  private floor = 1;
  private wave = 1;
  private totalWavesInFloor = 1;
  private currentBiome: BiomeDef = BIOMES[0];
  private waveSpawnRemaining = 0;
  private spawnTimer = 0;
  private sectorKills = 0;
  private sectorBossThreshold = 16;
  private bossSpawned = false;
  private bossDefeated = false;
  private extractionOpen = false;
  private runBioCores = 0;
  private totalKills = 0;
  private elapsedSeconds = 0;
  private runBarrelsDetonated = 0;
  private waveTookDamage = false;

  private cutsceneTitle = '';
  private cutsceneBeats: CutsceneBeat[] = [];
  private cutsceneBeatIndex = 0;
  private cutsceneElapsed = 0;
  private cutsceneOnComplete: (() => void) | null = null;

  private squadConfigs: SquadSlotConfig[] = [];
  private players: PlayerEntity[] = [];
  private zombies: ZombieEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private turrets: TurretEntity[] = [];
  private hazards: HazardZone[] = [];
  private pickups: PickupEntity[] = [];
  private particles: ParticleEntity[] = [];
  private rings: RingVfx[] = [];
  private worldPopups: WorldPopup[] = [];
  private draftOptions: RelicDef[] = [];
  private activeRelics: RelicDef[] = [];
  private mods: RunModifiers = this.createBaseMods();

  private nextZombieId = 1;
  private nextPropId = 1;
  private nextPopupId = 1;

  private keys = new Set<string>();
  private mouseDownLeft = false;
  private mouseDownRight = false;
  private mouseNdc = new THREE.Vector2(0, 0);
  private pointerLocked = false;
  private camYaw = 0;
  private camPitch = -0.18;
  private shoulderSide: 1 | -1 = 1;
  private camPos = new THREE.Vector3(0, 9, 14);
  private camTarget = new THREE.Vector3(0, 1, 0);
  private currentFov = 55;
  private cameraShake = 0;
  private hitStopTimer = 0;
  private hitMarker: 'none' | 'hit' | 'weakspot' | 'kill' = 'none';
  private hitMarkerTimer = 0;
  private crosshairSpread = 10;
  private horrorBloodFlash = 0;
  private horrorBlackout = 0;
  private bannerText: string | null = null;
  private bannerTimer = 0;
  private interactPrompt: string | null = null;
  private hudSyncTimer = 0;

  private sphereGeo = new THREE.SphereGeometry(1, 8, 8);
  private tracerGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.72, 6);
  private boxGeo = new THREE.BoxGeometry(1, 1, 1);
  private ringGeo = new THREE.RingGeometry(0.78, 1, 28);

  private frameId = 0;
  private lastTime = performance.now();
  private disposed = false;

  constructor(container: HTMLElement, callbacks: EngineCallbacks, initialSquad: SquadSlotConfig[]) {
    this.container = container;
    this.callbacks = callbacks;
    this.squadConfigs = initialSquad;
    this.tracerGeo.rotateX(Math.PI / 2);
    this.ringGeo.rotateX(-Math.PI / 2);
    this.initRendererAndScene();
    this.bindEvents();
    this.rebuildShowcase(initialSquad[0]?.characterId || 'vance_warden');
    this.emitHud();
    this.startLoop();
  }

  private createBaseMods(): RunModifiers {
    return {
      damageMult: 1,
      fireRateMult: 1,
      extraProjectile: 0,
      pierceBonus: 0,
      critBonus: 0,
      explosionBonus: 0,
      maxHpBonus: 0,
      lifesteal: 0,
      moveSpeedMult: 1,
      cooldownMult: 1,
      dashCooldownMult: 1,
      pickupRadiusMult: 1,
      grantedElements: [],
    };
  }

  private initRendererAndScene(): void {
    this.isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96; // Gritty calibrated exposure — prevents bright plastic blowout
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(this.currentBiome.fogColor);
    this.scene.fog = new THREE.FogExp2(this.currentBiome.fogColor, 0.0095);

    this.camera = new THREE.PerspectiveCamera(55, w / h, 0.2, 260);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);

    // Mandatory procedural RoomEnvironment IBL for realistic dark metal & matte PBR response
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envTex = pmrem.fromScene(roomEnv, 0.04).texture;
    roomEnv.dispose();
    pmrem.dispose();
    this.scene.environment = this.envTex;
    this.scene.environmentIntensity = 0.42;

    this.texPack = createProceduralTexturePack(this.renderer.capabilities.getMaxAnisotropy());

    // Calibrated gritty 3-point lighting rig (no neon cyan/pink rim flooding)
    this.hemiLight = new THREE.HemisphereLight(
      this.currentBiome.hemiSkyColor,
      this.currentBiome.hemiGroundColor,
      0.58
    );
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(this.currentBiome.keyLightColor, 1.52);
    this.keyLight.position.set(16, 26, 12);
    this.keyLight.castShadow = !this.isSoftwareGl;
    const sSize = this.isSoftwareGl ? 512 : 1024;
    this.keyLight.shadow.mapSize.set(sSize, sSize);
    this.keyLight.shadow.camera.left = -22;
    this.keyLight.shadow.camera.right = 22;
    this.keyLight.shadow.camera.top = 22;
    this.keyLight.shadow.camera.bottom = -22;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 75;
    this.keyLight.shadow.bias = -0.0004;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight('#64748b', 0.54);
    this.rimLight.position.set(-14, 12, -16);
    this.scene.add(this.rimLight);

    this.flashlight = new THREE.SpotLight('#E6DEC8', 18, 34, Math.PI / 4.4, 0.68, 1.5);
    this.flashlight.castShadow = false;
    this.scene.add(this.flashlight);
    this.scene.add(this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;

    this.muzzleLight = new THREE.PointLight('#E69F45', 0, 12, 1.8);
    this.scene.add(this.muzzleLight);

    this.lanternLight = new THREE.PointLight('#C29B6B', 0.9, 10, 1.8);
    this.scene.add(this.lanternLight);

    this.scene.add(this.arenaGroup);
    this.scene.add(this.showcaseGroup);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  public rebuildShowcase(characterId: string): void {
    this.showcaseCharId = characterId;
    while (this.showcaseGroup.children.length > 0) {
      const child = this.showcaseGroup.children[0];
      this.showcaseGroup.remove(child);
    }
    this.showcaseRig = null;

    if (this.phase !== 'title') return;

    const char = SURVIVORS.find((s) => s.id === characterId) ?? SURVIVORS[0];
    const rig = createSurvivorRig(char, this.texPack);
    rig.root.position.set(0.4, 0, 0);
    rig.root.rotation.y = 0.35;
    this.showcaseRig = rig;
    this.showcaseGroup.add(rig.root);

    // Concrete staging pad under survivor
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 2.9, 0.22, 24),
      new THREE.MeshStandardMaterial({
        color: '#22262C',
        map: this.texPack.concreteAlbedo,
        roughnessMap: this.texPack.concreteRoughness,
        roughness: 0.9,
        metalness: 0.08,
      })
    );
    pad.position.set(0.4, -0.11, 0);
    pad.receiveShadow = true;
    this.showcaseGroup.add(pad);

    // Background barrier crates for atmosphere
    const crateMat = new THREE.MeshStandardMaterial({
      color: '#2B2F36',
      map: this.texPack.armorGrimeMap,
      roughness: 0.85,
      metalness: 0.15,
    });
    const crate1 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 1.4), crateMat);
    crate1.position.set(-1.7, 0.55, -2.2);
    crate1.rotation.y = 0.25;
    crate1.castShadow = true;
    crate1.receiveShadow = true;
    const crate2 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.85, 1.1), crateMat);
    crate2.position.set(2.3, 0.425, -2.6);
    crate2.rotation.y = -0.4;
    crate2.castShadow = true;
    crate2.receiveShadow = true;
    this.showcaseGroup.add(crate1, crate2);

    this.camPos.set(0.4, 1.65, 3.85);
    this.camTarget.set(0.4, 1.05, 0);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);
    this.flashlight.position.set(0.9, 3.4, 3.4);
    this.flashlightTarget.position.set(0.4, 1.0, 0);
    this.flashlightTarget.updateMatrixWorld();
  }

  public setSquadConfig(configs: SquadSlotConfig[]): void {
    this.squadConfigs = configs.map((c) => ({ ...c }));
    if (this.phase === 'title') {
      const firstActive = this.squadConfigs.find((c) => c.active) ?? this.squadConfigs[0];
      if (firstActive && firstActive.characterId !== this.showcaseCharId) {
        this.rebuildShowcase(firstActive.characterId);
      }
    }
  }

  public startNewRun(configs: SquadSlotConfig[]): void {
    this.squadConfigs = configs.map((c) => ({ ...c }));
    this.clearCombatEntities();
    this.showcaseGroup.visible = false;

    this.floor = 1;
    this.wave = 1;
    this.totalWavesInFloor = 1;
    this.runBioCores = 0;
    this.totalKills = 0;
    this.elapsedSeconds = 0;
    this.runBarrelsDetonated = 0;
    this.waveTookDamage = false;
    this.activeRelics = [];
    this.mods = this.createBaseMods();
    this.bannerText = null;
    this.bannerTimer = 0;
    this.horrorBloodFlash = 0;
    this.horrorBlackout = 0;

    // Spawn active squad players at Southern Highway Drop Zone
    const activeSlots = this.squadConfigs.filter((c) => c.active);
    const chosen = activeSlots.length > 0 ? activeSlots : [this.squadConfigs[0]];
    this.players = chosen.map((cfg, idx) => {
      const char = SURVIVORS.find((s) => s.id === cfg.characterId) ?? SURVIVORS[0];
      const loadout = getCharacterLoadout(char);
      const rig = createSurvivorRig(char, this.texPack);
      const offsetX = (idx - (chosen.length - 1) * 0.5) * 2.1;
      rig.root.position.set(offsetX, 0, 58);
      this.scene.add(rig.root);

      return {
        slotIndex: cfg.slotIndex,
        char,
        loadout,
        rig,
        x: offsetX,
        y: 0,
        z: 58,
        vx: 0,
        vz: 0,
        aimAngle: Math.PI,
        hp: char.maxHp,
        maxHp: char.maxHp,
        stamina: 100,
        maxStamina: 100,
        staminaDelay: 0,
        flasks: 3,
        maxFlasks: 3,
        activeSlot: 'primary',
        primaryAmmo: loadout.primaryMagSize,
        sidearmAmmo: loadout.sidearm.magSize,
        reloadTimer: 0,
        reloadTotal: 1,
        fireCooldown: 0,
        powerCooldown: 0,
        dashCooldown: 0,
        meleeCooldown: 0,
        meleeSwingTimer: 0,
        comboStep: 0,
        iFrameTimer: 0,
        invulnTimer: 0,
        hitFlashTimer: 0,
        evadePopupCooldown: 0,
        modCharge: 35,
        isGuarding: false,
        isAiming: false,
        isSprinting: false,
        isCrouching: false,
        flashlightOn: true,
        downed: false,
        reviveProgress: 0,
        walkPhase: 0,
        recoilOffset: 0,
        kills: 0,
        damageDealt: 0,
        inputScheme: cfg.inputScheme,
        autoAim: cfg.autoAim,
        passiveShotCount: 0,
        passiveKillCount: 0,
        passiveSustainedFire: 0,
        passiveHasteTimer: 0,
        passiveFireBuffTimer: 0,
        passiveMeleeStacks: 0,
        passiveMeleeStackTimer: 0,
        passiveReloadBuffTimer: 0,
        passiveOutOfCombatTimer: 0,
        passiveOverkillReady: true,
        prevSwapPressed: false,
        prevReloadPressed: false,
        prevRelicPressed: false,
        prevMeleePressed: false,
        prevPowerPressed: false,
        prevModPressed: false,
        prevDodgePressed: false,
      };
    });

    this.camYaw = Math.PI;
    this.camPitch = -0.14;
    this.camPos.set(-4.8, 3.1, 64.4);
    this.camTarget.set(0, 1.25, 53);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);
    this.buildArenaForFloor(1);
    this.startSectorEncounter();

    const lead = this.players[0]?.char ?? SURVIVORS[0];
    const intro = buildOpeningCutscene(lead, this.players.length);
    this.startCutscene(intro.title, intro.beats, () => {
      this.phase = 'playing';
      this.showBanner(`${this.currentBiome.name} · Push North to Boss Gate`, 2.8);
      this.emitHud();
    });
  }

  public resumeGame(): void {
    if (this.phase === 'paused') {
      this.phase = 'playing';
      this.emitHud();
    }
  }

  public pauseGame(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
      this.emitHud();
    }
  }

  public exitToMenu(): void {
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.cutsceneBeats = [];
    this.cutsceneOnComplete = null;
    this.clearCombatEntities();
    this.phase = 'title';
    this.showcaseGroup.visible = true;
    this.currentBiome = BIOMES[0];
    this.applyBiomeAtmosphere(this.currentBiome);
    const firstActive = this.squadConfigs.find((c) => c.active) ?? this.squadConfigs[0];
    this.rebuildShowcase(firstActive?.characterId || 'vance_warden');
    this.emitHud();
  }

  public swapPlayerWeapon(slotIndex: number): void {
    const p = this.players.find((pl) => pl.slotIndex === slotIndex);
    if (!p || p.downed) return;
    p.activeSlot = p.activeSlot === 'primary' ? 'sidearm' : 'primary';
    p.reloadTimer = 0;
    soundFX.playReload();
    if (p.char.id === 'cole_gunslinger') {
      if (p.activeSlot === 'primary' && p.loadout.primaryMagSize > 0) {
        p.primaryAmmo = Math.min(p.loadout.primaryMagSize, p.primaryAmmo + 2);
      } else {
        p.sidearmAmmo = Math.min(p.loadout.sidearm.magSize, p.sidearmAmmo + 2);
      }
      p.passiveReloadBuffTimer = 3;
    }
    this.emitHud();
  }

  public selectRelic(relic: RelicDef): void {
    if (this.phase !== 'relic_draft') return;
    this.activeRelics.push(relic);
    const a = relic.apply;
    if (a.damageMult) this.mods.damageMult *= a.damageMult;
    if (a.fireRateMult) this.mods.fireRateMult *= a.fireRateMult;
    if (a.extraProjectile) this.mods.extraProjectile += a.extraProjectile;
    if (a.pierceBonus) this.mods.pierceBonus += a.pierceBonus;
    if (a.critBonus) this.mods.critBonus += a.critBonus;
    if (a.explosionBonus) this.mods.explosionBonus += a.explosionBonus;
    if (a.lifesteal) this.mods.lifesteal += a.lifesteal;
    if (a.moveSpeedMult) this.mods.moveSpeedMult *= a.moveSpeedMult;
    if (a.cooldownMult) this.mods.cooldownMult *= a.cooldownMult;
    if (a.dashCooldownMult) this.mods.dashCooldownMult *= a.dashCooldownMult;
    if (a.pickupRadiusMult) this.mods.pickupRadiusMult *= a.pickupRadiusMult;
    if (a.grantElement && !this.mods.grantedElements.includes(a.grantElement)) {
      this.mods.grantedElements.push(a.grantElement);
    }
    if (a.maxHpBonus) {
      this.mods.maxHpBonus += a.maxHpBonus;
      for (const p of this.players) {
        p.maxHp += a.maxHpBonus;
        if (!p.downed) {
          p.hp = Math.min(p.maxHp, p.hp + a.maxHpBonus);
        }
      }
    }

    // Advance directly to next open-world biome section after defeating boss + picking relic
    this.draftOptions = [];
    this.extractionOpen = false;
    if (this.floor === 1 && this.players.some((p) => !p.downed && p.hp >= p.maxHp * 0.8)) {
      this.callbacks.onUnlockCharacter('aria_medic');
    }
    this.floor += 1;
    if (this.floor === 3 && this.elapsedSeconds <= 210) {
      this.callbacks.onUnlockCharacter('echo_chrono');
    }
    if (this.floor === 2 && this.players.some((p) => !p.downed && p.hp >= 100)) {
      this.callbacks.onUnlockCharacter('titus_gunner');
    }
    this.wave = 1;
    this.phase = 'playing';
    this.clearTransientsForNextSection();
    this.buildArenaForFloor(this.floor);
    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      p.downed = false;
      p.hp = Math.max(Math.round(p.maxHp * 0.7), p.hp);
      p.x = (i - (this.players.length - 1) * 0.5) * 2.1;
      p.z = 58;
      p.vx = 0;
      p.vz = 0;
      p.aimAngle = Math.PI;
      p.rig.root.position.set(p.x, 0, p.z);
    }
    this.camYaw = Math.PI;
    this.camPitch = -0.14;
    this.camPos.set(0, 2.6, 62.5);
    this.camTarget.set(0, 1.2, 52);
    this.startSectorEncounter();
    this.showBanner(`Entered Sector 0${this.floor} · ${this.currentBiome.name}`, 2.6);
    this.emitHud();
  }

  public advanceCutscene(): void {
    if (this.phase !== 'cutscene') return;
    if (this.cutsceneBeatIndex + 1 < this.cutsceneBeats.length) {
      this.cutsceneBeatIndex += 1;
      this.cutsceneElapsed = 0;
      soundFX.playReload();
      this.emitHud();
    } else {
      this.finishCutscene();
    }
  }

  public skipCutscene(): void {
    if (this.phase !== 'cutscene') return;
    this.finishCutscene();
  }

  private startCutscene(title: string, beats: CutsceneBeat[], onComplete: () => void): void {
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.mouseDownLeft = false;
    this.mouseDownRight = false;
    this.keys.clear();
    this.cutsceneTitle = title;
    this.cutsceneBeats = beats;
    this.cutsceneBeatIndex = 0;
    this.cutsceneElapsed = 0;
    this.cutsceneOnComplete = onComplete;
    this.phase = 'cutscene';
    this.emitHud();
  }

  private finishCutscene(): void {
    const cb = this.cutsceneOnComplete;
    this.cutsceneBeats = [];
    this.cutsceneOnComplete = null;
    if (cb) {
      cb();
    } else {
      this.phase = 'playing';
      this.emitHud();
    }
  }

  public requestPointerLock(): void {
    if (this.phase === 'playing' && this.isOverShoulderActive() && document.pointerLockElement !== this.renderer.domElement) {
      this.renderer.domElement.requestPointerLock?.();
    }
  }

  private isOverShoulderActive(): boolean {
    return this.players.length === 1;
  }

  private applyBiomeAtmosphere(biome: BiomeDef): void {
    this.scene.background = new THREE.Color(biome.fogColor);
    this.scene.fog = new THREE.FogExp2(biome.fogColor, 0.0095);
    this.hemiLight.color.set(biome.hemiSkyColor);
    this.hemiLight.groundColor.set(biome.hemiGroundColor);
    this.keyLight.color.set(biome.keyLightColor);
  }

  private clearCombatEntities(): void {
    for (const p of this.players) {
      this.scene.remove(p.rig.root);
    }
    this.players = [];
    for (const z of this.zombies) {
      this.scene.remove(z.rig.root);
    }
    this.zombies = [];
    for (const pr of this.projectiles) {
      this.scene.remove(pr.mesh);
    }
    this.projectiles = [];
    for (const t of this.turrets) {
      this.scene.remove(t.mesh);
    }
    this.turrets = [];
    for (const h of this.hazards) {
      this.scene.remove(h.mesh);
    }
    this.hazards = [];
    for (const pk of this.pickups) {
      this.scene.remove(pk.mesh);
    }
    this.pickups = [];
    for (const pt of this.particles) {
      this.scene.remove(pt.mesh);
    }
    this.particles = [];
    for (const rg of this.rings) {
      this.scene.remove(rg.mesh);
    }
    this.rings = [];
    for (const d of this.decals) {
      this.scene.remove(d);
    }
    this.decals = [];
    this.worldPopups = [];
    while (this.arenaGroup.children.length > 0) {
      this.arenaGroup.remove(this.arenaGroup.children[0]);
    }
    this.obstacles = [];
    this.destructibles = [];
    this.interactables = [];
    this.portalMesh = null;
  }

  private clearTransientsForNextSection(): void {
    for (const z of this.zombies) this.scene.remove(z.rig.root);
    this.zombies = [];
    for (const pr of this.projectiles) this.scene.remove(pr.mesh);
    this.projectiles = [];
    for (const t of this.turrets) this.scene.remove(t.mesh);
    this.turrets = [];
    for (const h of this.hazards) this.scene.remove(h.mesh);
    this.hazards = [];
    for (const pk of this.pickups) this.scene.remove(pk.mesh);
    this.pickups = [];
    for (const pt of this.particles) this.scene.remove(pt.mesh);
    this.particles = [];
    for (const rg of this.rings) this.scene.remove(rg.mesh);
    this.rings = [];
    for (const d of this.decals) this.scene.remove(d);
    this.decals = [];
    this.worldPopups = [];
  }

  private buildArenaForFloor(floorNum: number): void {
    while (this.arenaGroup.children.length > 0) {
      this.arenaGroup.remove(this.arenaGroup.children[0]);
    }
    for (const d of this.decals) this.scene.remove(d);
    this.decals = [];
    this.obstacles = [];
    this.destructibles = [];
    this.interactables = [];
    this.portalMesh = null;
    this.gateBarrierMesh = null;
    this.worldStoneCooldown = 0;

    this.currentBiome = BIOMES[(floorNum - 1) % BIOMES.length];
    this.applyBiomeAtmosphere(this.currentBiome);

    const built = buildOpenWorldSector(
      this.arenaGroup,
      this.obstacles,
      this.currentBiome,
      floorNum,
      this.arenaHalfSize,
      this.texPack
    );

    this.worldStonePos.copy(built.worldStonePos);
    this.portalPos.copy(built.portalPos);
    this.portalMesh = built.portalMesh;
    this.gateBarrierMesh = built.gateBarrierMesh;
    this.radarLandmarks = built.radarLandmarks;

    for (const ds of built.destructibleSpecs) {
      this.destructibles.push({
        id: this.nextPropId++,
        kind: ds.kind,
        x: ds.x,
        z: ds.z,
        radius: ds.radius,
        hp: ds.hp,
        alive: true,
        mesh: ds.mesh,
      });
    }

    for (const inter of built.interactableSpecs) {
      this.addInteractable(
        inter.kind,
        inter.label,
        inter.x,
        inter.z,
        inter.dirX,
        inter.dirZ,
        inter.secretId
      );
    }
  }

  private addInteractable(
    kind: InteractableProp['kind'],
    label: string,
    x: number,
    z: number,
    dirX: number,
    dirZ: number,
    secretId?: string
  ): void {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    const baseMat = new THREE.MeshStandardMaterial({
      color: kind === 'med_cabinet' ? '#365448' : kind === 'ammo_crate' ? '#3E4234' : '#353A42',
      roughness: 0.78,
      metalness: 0.35,
    });
    const ledColor =
      kind === 'steam_valve'
        ? '#B45309'
        : kind === 'electric_panel'
        ? '#38BDF8'
        : kind === 'med_cabinet'
        ? '#34D399'
        : secretId === 'crimson_vamp'
        ? '#DC2626'
        : secretId === 'zeke_grav'
        ? '#8B5CF6'
        : '#D97706';
    const ledMat = new THREE.MeshStandardMaterial({
      color: ledColor,
      emissive: ledColor,
      emissiveIntensity: 0.9,
      roughness: 0.4,
    });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.35, 0.75), baseMat);
    body.position.y = 0.675;
    body.castShadow = true;
    const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.22), ledMat);
    beacon.position.y = 1.46;
    group.add(body, beacon);
    this.arenaGroup.add(group);

    this.interactables.push({
      id: this.nextPropId++,
      kind,
      label,
      x,
      z,
      dirX,
      dirZ,
      radius: 2.5,
      cooldown: 0,
      activeTimer: 0,
      opened: false,
      secretId,
      mesh: group,
      ledMat,
    });
  }

  private startSectorEncounter(): void {
    this.wave = 1;
    this.sectorKills = 0;
    this.sectorBossThreshold = 14 + this.floor * 4;
    this.bossSpawned = false;
    this.bossDefeated = false;
    this.extractionOpen = false;
    this.waveTookDamage = false;
    if (this.portalMesh) this.portalMesh.visible = false;
    if (this.gateBarrierMesh) this.gateBarrierMesh.visible = true;

    this.waveSpawnRemaining = 20 + this.floor * 5;
    this.spawnTimer = 0.5;

    // Seed roaming infected along highway landmarks & crossroads so open world feels alive immediately
    const initialZones: Array<[number, number]> = [
      [-6, 36],
      [7, 28],
      [-24, 16],
      [4, 10],
      [-12, -4],
      [24, -14],
      [-8, -28],
      [10, -34],
    ];
    for (const [zx, zz] of initialZones) {
      this.spawnZombieAt(zx, zz);
      this.spawnZombieAt(zx + 2.5, zz - 2.2);
    }
  }

  private triggerBossEncounter(): void {
    if (this.bossSpawned) return;
    this.bossSpawned = true;
    this.spawnZombieAt(0, -52, 'boss');
    this.spawnZombieAt(-6, -48, 'brute');
    this.spawnZombieAt(6, -48, 'runner');

    const lead = this.players[0]?.char ?? SURVIVORS[0];
    const intro = buildBossIntroCutscene(this.floor, lead, this.players.length);
    this.startCutscene(intro.title, intro.beats, () => {
      this.phase = 'playing';
      this.showBanner(`${getBossNameForFloor(this.floor)} Awakened · Defeat Boss to Open Gate`, 3.0);
      this.emitHud();
    });
  }

  private spawnZombie(forcedKind?: ZombieKind): void {
    const lead = this.players[0];
    const anchorX = lead ? lead.x : 0;
    const anchorZ = lead ? lead.z : 20;
    let sx = 0;
    let sz = -22;
    for (let attempt = 0; attempt < 10; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 22 + Math.random() * 24;
      const cx = THREE.MathUtils.clamp(anchorX + Math.sin(angle) * dist, -this.arenaHalfSize + 4, this.arenaHalfSize - 4);
      const cz = THREE.MathUtils.clamp(anchorZ + Math.cos(angle) * dist, -this.arenaHalfSize + 10, this.arenaHalfSize - 4);
      if (this.players.every((p) => Math.hypot(p.x - cx, p.z - cz) > 14)) {
        sx = cx;
        sz = cz;
        break;
      }
    }
    this.spawnZombieAt(sx, sz, forcedKind);
  }

  private spawnZombieAt(sx: number, sz: number, forcedKind?: ZombieKind): void {

    let kind: ZombieKind = forcedKind ?? 'shambler';
    if (!forcedKind) {
      const r = Math.random();
      if (r < 0.26 + this.floor * 0.03) kind = 'runner';
      else if (r < 0.42 + this.floor * 0.03) kind = 'spitter';
      else if (r < 0.53 + this.floor * 0.03) kind = 'brute';
    }

    const scaleMult = 1 + (this.floor - 1) * 0.34;
    let baseHp = 54;
    let speed = 3.25;
    let damage = 18;
    let radius = 0.58;
    let drop = 2;

    if (kind === 'runner') {
      baseHp = 38;
      speed = 6.1;
      damage = 15;
      radius = 0.52;
      drop = 2;
    } else if (kind === 'spitter') {
      baseHp = 60;
      speed = 3.4;
      damage = 18;
      radius = 0.58;
      drop = 3;
    } else if (kind === 'brute') {
      baseHp = 195;
      speed = 2.7;
      damage = 30;
      radius = 0.92;
      drop = 5;
    } else if (kind === 'boss') {
      baseHp = 600;
      speed = 3.2;
      damage = 38;
      radius = 1.28;
      drop = 18;
    }

    const rig = createZombieRig(kind, this.texPack);
    rig.root.position.set(sx, 0, sz);
    this.scene.add(rig.root);

    const maxHp = Math.round(baseHp * scaleMult);
    this.zombies.push({
      id: this.nextZombieId++,
      kind,
      rig,
      x: sx,
      y: 0,
      z: sz,
      prevX: sx,
      prevY: 0,
      prevZ: sz,
      vx: 0,
      vz: 0,
      hp: maxHp,
      maxHp,
      speed: speed + Math.min(1.6, (this.floor - 1) * 0.18),
      damage: Math.round(damage * (1 + (this.floor - 1) * 0.15)),
      radius,
      fusionCount: 1,
      attackCooldown: 0.4,
      slamCooldown: 3 + Math.random() * 2,
      pounceCooldown: 1.5 + Math.random() * 2,
      spitCooldown: 2 + Math.random() * 2,
      aiState: 'chase',
      aiTimer: 0,
      aiTotal: 0.45,
      pendingAttack: 'melee',
      hasDealtLungeHit: false,
      staggerTimer: 0,
      hitFlashTimer: 0,
      weakspotFlashTimer: 0,
      slowTimer: 0,
      burnTimer: 0,
      burnDps: 0,
      poisonTimer: 0,
      poisonDps: 0,
      bleedStacks: 0,
      bleedTimer: 0,
      corrosiveTimer: 0,
      frostStacks: 0,
      frostTimer: 0,
      shockTimer: 0,
      elemTick: 0,
      walkPhase: Math.random() * Math.PI * 2,
      pendingDeath: false,
      killerSlot: 0,
      lastHitFromX: sx,
      lastHitFromZ: sz,
      wasLastHitWeakspot: false,
      scoreValue: drop * 25,
      coreDrop: drop,
    });
  }

  private showBanner(text: string, duration = 2.0): void {
    this.bannerText = text;
    this.bannerTimer = duration;
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const dt = Math.min((now - this.lastTime) / 1000, 0.05);
      this.lastTime = now;

      this.update(dt, now / 1000);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    this.frameId = requestAnimationFrame(tick);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private update(rawDt: number, elapsed: number): void {
    if (this.phase === 'title') {
      if (this.showcaseRig) {
        this.showcaseRig.root.rotation.y += rawDt * 0.45;
        this.showcaseRig.torsoGroup.position.y = 0.9 + Math.sin(elapsed * 2.1) * 0.014;
      }
      return;
    }

    if (this.phase === 'cutscene') {
      this.updateCutsceneCamera(rawDt, elapsed);
      return;
    }

    if (this.phase !== 'playing') return;

    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - rawDt);
      return;
    }

    const dt = rawDt;
    this.elapsedSeconds += dt;

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }
    if (this.hitMarkerTimer > 0) {
      this.hitMarkerTimer -= dt;
      if (this.hitMarkerTimer <= 0) this.hitMarker = 'none';
    }
    if (this.horrorBloodFlash > 0) this.horrorBloodFlash = Math.max(0, this.horrorBloodFlash - dt * 2.2);
    if (this.horrorBlackout > 0) this.horrorBlackout = Math.max(0, this.horrorBlackout - dt * 1.6);
    if (this.muzzleLight.intensity > 0) this.muzzleLight.intensity = Math.max(0, this.muzzleLight.intensity - dt * 36);
    if (this.worldStoneCooldown > 0) this.worldStoneCooldown = Math.max(0, this.worldStoneCooldown - dt);

    // Open-world roaming spawns until Boss Gate triggers
    if (!this.bossDefeated && this.zombies.length < 24 && (this.waveSpawnRemaining > 0 || !this.bossSpawned)) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnZombie();
        if (this.waveSpawnRemaining > 0) this.waveSpawnRemaining -= 1;
        this.spawnTimer = this.bossSpawned ? 2.4 : Math.max(0.75, 1.45 - this.floor * 0.1);
      }
    }

    // Update players
    this.updatePlayers(dt, elapsed);

    // Check if all players downed -> gameover
    if (this.players.length > 0 && this.players.every((p) => p.downed)) {
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
      this.phase = 'gameover';
      this.callbacks.onRunEnd(this.runBioCores, this.floor, this.totalKills);
      this.emitHud();
      return;
    }

    // Update world systems & swept combat
    this.updateInteractablesAndShrine(dt);
    this.updateTurrets(dt);
    this.updateHazards(dt);
    this.updateZombies(dt, elapsed);
    this.updateProjectiles(dt);
    this.flushDeadZombies();
    this.resolveActorSeparations();
    this.updatePickups(dt, elapsed);
    this.updateVfxAndPopups(dt);

    // Trigger Boss Gate encounter when pushing north or hitting kill threshold
    if (!this.bossSpawned) {
      const approachedGate = this.players.some((p) => !p.downed && p.z <= -36);
      if (approachedGate || this.sectorKills >= this.sectorBossThreshold) {
        this.triggerBossEncounter();
        return;
      }
    }

    // Check Next-Section Gate entrance after defeating the boss
    if (this.extractionOpen && this.portalMesh) {
      this.portalMesh.rotation.y += dt * 1.6;
      const entered = this.players.some(
        (p) => !p.downed && Math.hypot(p.x - this.portalPos.x, p.z - this.portalPos.z) < 3.4
      );
      if (entered) {
        const lead = this.players[0]?.char ?? SURVIVORS[0];
        const outro = buildSectionClearCutscene(this.floor, lead);
        this.startCutscene(outro.title, outro.beats, () => {
          this.openRelicDraft();
        });
        return;
      }
    }

    // Camera update
    const localP = this.players[0];
    const targetSpread = localP?.isAiming
      ? localP.isCrouching
        ? 4.5
        : 6
      : localP?.isSprinting
      ? 22
      : localP?.isCrouching
      ? 8.5
      : 11;
    this.crosshairSpread = THREE.MathUtils.damp(this.crosshairSpread, targetSpread, 14, dt);
    if (this.isOverShoulderActive()) {
      this.updateOverShoulderCamera(dt);
    } else {
      this.updateCoopCamera(dt);
    }

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.045) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }
  }

  private updateCutsceneCamera(dt: number, elapsed: number): void {
    this.cutsceneElapsed += dt;
    const beat = this.cutsceneBeats[this.cutsceneBeatIndex];
    const p = this.players[0];
    const boss = this.zombies.find((z) => z.kind === 'boss' && !z.pendingDeath);

    // Subtle idle life on lead survivor and boss
    if (p) {
      p.rig.torsoGroup.position.y = 0.9 + Math.sin(elapsed * 2.4) * 0.015;
      p.rig.headGroup.rotation.y = Math.sin(elapsed * 1.1) * 0.14;
      p.rig.rightArm.rotation.x = -0.35 + Math.sin(elapsed * 2.0) * 0.05;
    }
    if (boss) {
      boss.rig.jawNode.rotation.x = 0.25 + Math.abs(Math.sin(elapsed * 3.8)) * 0.45;
      boss.rig.chestGroup.rotation.x = Math.sin(elapsed * 2.2) * 0.06;
    }

    let desCamX = 0;
    let desCamY = 2.4;
    let desCamZ = 64;
    let lookX = 0;
    let lookY = 1.4;
    let lookZ = 56;

    const shot = beat?.shot ?? 'hero_closeup';
    const sway = Math.sin(this.cutsceneElapsed * 0.6);

    if (shot === 'boss_low_angle' && boss) {
      desCamX = boss.x + sway * 2.4;
      desCamY = 1.35;
      desCamZ = boss.z + 5.6;
      lookX = boss.x;
      lookY = 2.3;
      lookZ = boss.z;
    } else if (shot === 'gate_reveal') {
      desCamX = this.portalPos.x + sway * 4.2;
      desCamY = 3.8;
      desCamZ = this.portalPos.z + 11.5;
      lookX = this.portalPos.x;
      lookY = 2.1;
      lookZ = this.portalPos.z - 2;
    } else if (shot === 'squad_wide' && p) {
      desCamX = p.x - 4.8 + sway * 1.8;
      desCamY = 3.1;
      desCamZ = p.z + 6.4;
      lookX = p.x;
      lookY = 1.25;
      lookZ = p.z - 5;
    } else if (shot === 'over_shoulder_comms' && p) {
      const fwdX = Math.sin(p.aimAngle);
      const fwdZ = Math.cos(p.aimAngle);
      const rightX = -Math.cos(p.aimAngle);
      const rightZ = Math.sin(p.aimAngle);
      desCamX = p.x - fwdX * 2.1 + rightX * 0.78;
      desCamY = p.y + 1.68;
      desCamZ = p.z - fwdZ * 2.1 + rightZ * 0.78;
      lookX = p.x + fwdX * 14;
      lookY = 1.45;
      lookZ = p.z + fwdZ * 14;
    } else if (p) {
      // hero_closeup: camera slightly in front & angled at the survivor's face/rig
      const fwdX = Math.sin(p.aimAngle);
      const fwdZ = Math.cos(p.aimAngle);
      const rightX = -Math.cos(p.aimAngle);
      const rightZ = Math.sin(p.aimAngle);
      desCamX = p.x + fwdX * 2.15 + rightX * (0.45 + sway * 0.35);
      desCamY = p.y + 1.48;
      desCamZ = p.z + fwdZ * 2.15 + rightZ * (0.45 + sway * 0.35);
      lookX = p.x;
      lookY = p.y + 1.46;
      lookZ = p.z;
    }

    this.camPos.x = THREE.MathUtils.damp(this.camPos.x, desCamX, 5.5, dt);
    this.camPos.y = THREE.MathUtils.damp(this.camPos.y, desCamY, 5.5, dt);
    this.camPos.z = THREE.MathUtils.damp(this.camPos.z, desCamZ, 5.5, dt);
    this.camTarget.x = THREE.MathUtils.damp(this.camTarget.x, lookX, 6.5, dt);
    this.camTarget.y = THREE.MathUtils.damp(this.camTarget.y, lookY, 6.5, dt);
    this.camTarget.z = THREE.MathUtils.damp(this.camTarget.z, lookZ, 6.5, dt);

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);
    if (p) {
      this.flashlight.position.set(p.x, p.y + 1.6, p.z);
      this.flashlightTarget.position.set(lookX, lookY, lookZ);
      this.flashlightTarget.updateMatrixWorld();
      this.keyLight.position.set(p.x + 16, 26, p.z + 12);
      this.keyLight.target.position.set(p.x, 0, p.z);
      this.keyLight.target.updateMatrixWorld();
    }
  }

  private openRelicDraft(): void {
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    const pool = [...RELICS].sort(() => Math.random() - 0.5);
    this.draftOptions = pool.slice(0, 3);
    this.phase = 'relic_draft';
    soundFX.playPickup();
    this.emitHud();
  }

  private readPlayerInputs(p: PlayerEntity): {
    moveX: number;
    moveZ: number;
    aimX: number;
    aimZ: number;
    hasAimVec: boolean;
    fire: boolean;
    aim: boolean;
    sprint: boolean;
    crouch: boolean;
    guard: boolean;
    dodge: boolean;
    melee: boolean;
    reload: boolean;
    swap: boolean;
    relic: boolean;
    skill: boolean;
    mod: boolean;
  } {
    const scheme = p.inputScheme;
    const gamepads = navigator.getGamepads ? navigator.getGamepads() : [];

    if (scheme.startsWith('gamepad_')) {
      const idx = Number(scheme.split('_')[1]) || 0;
      const gp = gamepads[idx];
      if (gp) {
        const lx = Math.abs(gp.axes[0] ?? 0) > 0.16 ? gp.axes[0] : 0;
        const lz = Math.abs(gp.axes[1] ?? 0) > 0.16 ? gp.axes[1] : 0;
        const rx = Math.abs(gp.axes[2] ?? 0) > 0.2 ? gp.axes[2] : 0;
        const rz = Math.abs(gp.axes[3] ?? 0) > 0.2 ? gp.axes[3] : 0;
        return {
          moveX: lx,
          moveZ: lz,
          aimX: rx,
          aimZ: rz,
          hasAimVec: Math.hypot(rx, rz) > 0.22,
          fire: (gp.buttons[7]?.value ?? 0) > 0.35 || Boolean(gp.buttons[7]?.pressed),
          aim: (gp.buttons[6]?.value ?? 0) > 0.35,
          sprint: Boolean(gp.buttons[10]?.pressed),
          crouch: false,
          guard: Boolean(gp.buttons[4]?.pressed),
          dodge: Boolean(gp.buttons[1]?.pressed),
          melee: Boolean(gp.buttons[11]?.pressed),
          reload: Boolean(gp.buttons[2]?.pressed),
          swap: Boolean(gp.buttons[3]?.pressed),
          relic: Boolean(gp.buttons[12]?.pressed),
          skill: Boolean(gp.buttons[5]?.pressed),
          mod: Boolean(gp.buttons[0]?.pressed),
        };
      }
    }

    if (scheme === 'p2_kb_arrows') {
      const mx = (this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('ArrowLeft') ? 1 : 0);
      const mz = (this.keys.has('ArrowDown') ? 1 : 0) - (this.keys.has('ArrowUp') ? 1 : 0);
      return {
        moveX: mx,
        moveZ: mz,
        aimX: mx,
        aimZ: mz,
        hasAimVec: Math.hypot(mx, mz) > 0.1,
        fire: this.keys.has('Period') || this.keys.has('Enter') || this.keys.has('Numpad0'),
        aim: false,
        sprint: this.keys.has('NumpadShift') || this.keys.has('ShiftRight'),
        crouch: false,
        guard: this.keys.has('Comma'),
        dodge: this.keys.has('Slash'),
        melee: this.keys.has('Numpad1') || this.keys.has('KeyM'),
        reload: this.keys.has('Numpad2') || this.keys.has('KeyK'),
        swap: this.keys.has('Numpad3') || this.keys.has('KeyL'),
        relic: this.keys.has('KeyO'),
        skill: this.keys.has('KeyP') || this.keys.has('BracketLeft'),
        mod: this.keys.has('BracketRight'),
      };
    }

    // Default p1_kb_mouse
    const mx = (this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('KeyA') ? 1 : 0);
    const mz = (this.keys.has('KeyS') ? 1 : 0) - (this.keys.has('KeyW') ? 1 : 0);
    return {
      moveX: mx,
      moveZ: mz,
      aimX: 0,
      aimZ: 0,
      hasAimVec: false,
      fire: this.mouseDownLeft,
      aim: this.mouseDownRight,
      sprint: this.keys.has('ShiftLeft'),
      crouch: this.keys.has('ControlLeft'),
      guard: this.keys.has('KeyC'),
      dodge: this.keys.has('Space'),
      melee: this.keys.has('KeyV') || this.keys.has('KeyF'),
      reload: this.keys.has('KeyR'),
      swap: this.keys.has('KeyQ') || this.keys.has('Digit1') || this.keys.has('Digit2'),
      relic: this.keys.has('KeyH'),
      skill: this.keys.has('KeyG'),
      mod: this.keys.has('KeyX'),
    };
  }

  private updatePlayers(dt: number, elapsed: number): void {
    for (const p of this.players) {
      // Hit flash recovery
      if (p.hitFlashTimer > 0) {
        p.hitFlashTimer = Math.max(0, p.hitFlashTimer - dt);
        if (p.hitFlashTimer <= 0) {
          for (let i = 0; i < p.rig.flashMaterials.length; i++) {
            p.rig.flashMaterials[i].emissive.copy(p.rig.baseEmissives[i]);
          }
        }
      }

      if (p.downed) {
        p.rig.torsoGroup.rotation.x = THREE.MathUtils.damp(p.rig.torsoGroup.rotation.x, 1.15, 8, dt);
        p.rig.torsoGroup.position.y = THREE.MathUtils.damp(p.rig.torsoGroup.position.y, 0.35, 8, dt);
        // Check revive from standing ally
        const helper = this.players.find(
          (a) => !a.downed && a.slotIndex !== p.slotIndex && Math.hypot(a.x - p.x, a.z - p.z) < 2.2
        );
        if (helper) {
          const speed = helper.char.id === 'aria_medic' ? 0.55 : 0.34;
          p.reviveProgress = Math.min(1, p.reviveProgress + dt * speed);
          if (p.reviveProgress >= 1) {
            p.downed = false;
            p.hp = Math.round(p.maxHp * 0.5);
            p.reviveProgress = 0;
            p.invulnTimer = 1.0;
            this.showBanner(`${p.char.name} Revived`, 1.8);
            soundFX.playPickup();
          }
        } else {
          p.reviveProgress = Math.max(0, p.reviveProgress - dt * 0.25);
        }
        continue;
      }

      p.rig.torsoGroup.rotation.x = THREE.MathUtils.damp(p.rig.torsoGroup.rotation.x, 0, 12, dt);
      p.rig.torsoGroup.position.y = THREE.MathUtils.damp(p.rig.torsoGroup.position.y, 0.9, 12, dt);

      // Cooldowns & passives
      if (p.fireCooldown > 0) p.fireCooldown = Math.max(0, p.fireCooldown - dt);
      if (p.powerCooldown > 0) p.powerCooldown = Math.max(0, p.powerCooldown - dt);
      if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
      if (p.meleeCooldown > 0) p.meleeCooldown = Math.max(0, p.meleeCooldown - dt);
      if (p.meleeSwingTimer > 0) p.meleeSwingTimer = Math.max(0, p.meleeSwingTimer - dt);
      if (p.iFrameTimer > 0) p.iFrameTimer = Math.max(0, p.iFrameTimer - dt);
      if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
      if (p.evadePopupCooldown > 0) p.evadePopupCooldown = Math.max(0, p.evadePopupCooldown - dt);
      if (p.passiveHasteTimer > 0) p.passiveHasteTimer = Math.max(0, p.passiveHasteTimer - dt);
      if (p.passiveFireBuffTimer > 0) p.passiveFireBuffTimer = Math.max(0, p.passiveFireBuffTimer - dt);
      if (p.passiveReloadBuffTimer > 0) p.passiveReloadBuffTimer = Math.max(0, p.passiveReloadBuffTimer - dt);
      if (p.passiveMeleeStackTimer > 0) {
        p.passiveMeleeStackTimer -= dt;
        if (p.passiveMeleeStackTimer <= 0) p.passiveMeleeStacks = 0;
      }
      p.passiveOutOfCombatTimer += dt;
      if (p.char.id === 'aria_medic' && p.passiveOutOfCombatTimer >= 4 && p.hp < p.maxHp) {
        p.hp = Math.min(p.maxHp, p.hp + 3 * dt);
      }

      // Reload completion
      if (p.reloadTimer > 0) {
        p.reloadTimer -= dt;
        if (p.reloadTimer <= 0) {
          p.reloadTimer = 0;
          if (p.activeSlot === 'primary') {
            p.primaryAmmo = p.loadout.primaryMagSize;
            p.passiveOverkillReady = true;
          } else {
            p.sidearmAmmo = p.loadout.sidearm.magSize;
          }
        }
      }

      const inp = this.readPlayerInputs(p);
      p.isGuarding = inp.guard && p.stamina > 8;
      p.isAiming = inp.aim && !p.isGuarding;
      p.isCrouching = inp.crouch;

      // Compute camera-relative movement
      const overShoulder = this.isOverShoulderActive() && p.slotIndex === 0;
      let moveWorldX = inp.moveX;
      let moveWorldZ = inp.moveZ;
      if (overShoulder) {
        const fwdX = Math.sin(this.camYaw);
        const fwdZ = Math.cos(this.camYaw);
        const rightX = -fwdZ;
        const rightZ = fwdX;
        moveWorldX = rightX * inp.moveX - fwdX * inp.moveZ;
        moveWorldZ = rightZ * inp.moveX - fwdZ * inp.moveZ;
      }

      const moveLen = Math.hypot(moveWorldX, moveWorldZ);
      if (moveLen > 0.01) {
        moveWorldX /= moveLen;
        moveWorldZ /= moveLen;
      }

      p.isSprinting = inp.sprint && moveLen > 0.1 && !p.isAiming && !p.isGuarding && p.stamina > 4;
      if (p.isSprinting) {
        p.stamina = Math.max(0, p.stamina - 18 * dt);
        p.staminaDelay = 0.45;
      } else if (p.staminaDelay > 0) {
        p.staminaDelay -= dt;
      } else {
        p.stamina = Math.min(p.maxStamina, p.stamina + 26 * dt);
      }

      // Dodge Roll
      if (inp.dodge && !p.prevDodgePressed && p.dashCooldown <= 0 && p.stamina >= 18) {
        const dashCd = 0.85 * (p.char.id === 'echo_chrono' ? 0.75 : 1) * this.mods.dashCooldownMult;
        p.dashCooldown = dashCd;
        p.iFrameTimer = p.loadout.weightTier === 'Light' ? 0.44 : p.loadout.weightTier === 'Ultra-Heavy' ? 0.3 : 0.38;
        p.stamina = Math.max(0, p.stamina - 18);
        p.staminaDelay = 0.45;
        const dx = moveLen > 0.1 ? moveWorldX : Math.sin(p.aimAngle);
        const dz = moveLen > 0.1 ? moveWorldZ : Math.cos(p.aimAngle);
        p.vx += dx * 15;
        p.vz += dz * 15;
        soundFX.playDash();
        this.spawnRingVfx(p.x, p.z, '#64748b', 0.3, 1.3, 0.25);

        if (p.char.id === 'nyx_reaper') {
          p.passiveHasteTimer = 2.5;
          p.passiveFireBuffTimer = 2.5;
        } else if (p.char.id === 'echo_chrono') {
          this.spawnHazardZone(p.x, p.z, 2.6, 3.0, 'player_stasis', p.slotIndex, 10, '#4B7B85');
        }
      }
      p.prevDodgePressed = inp.dodge;

      // Movement integration
      const hasteMult = p.passiveHasteTimer > 0 ? (p.char.id === 'nyx_reaper' ? 1.3 : 1.15) : 1;
      const aimSlow = p.isAiming ? 0.62 : p.isGuarding ? 0.55 : p.isCrouching ? 0.65 : 1;
      const sprintMult = p.isSprinting ? 1.38 : 1;
      const speed = p.char.moveSpeed * this.mods.moveSpeedMult * hasteMult * aimSlow * sprintMult;

      p.x += (moveWorldX * speed + p.vx) * dt;
      p.z += (moveWorldZ * speed + p.vz) * dt;
      p.vx *= Math.exp(-10 * dt);
      p.vz *= Math.exp(-10 * dt);

      resolveEntityArenaCollisions(p, 0.56, this.obstacles, this.arenaHalfSize);
      p.rig.root.position.set(p.x, p.y, p.z);

      // Aim orientation
      if (overShoulder) {
        p.aimAngle = this.camYaw;
      } else if (p.inputScheme === 'p1_kb_mouse') {
        _raycaster.setFromCamera(this.mouseNdc, this.camera);
        if (_raycaster.ray.intersectPlane(_groundPlane, _vec3)) {
          p.aimAngle = Math.atan2(_vec3.x - p.x, _vec3.z - p.z);
        }
      } else if (inp.hasAimVec) {
        p.aimAngle = Math.atan2(inp.aimX, inp.aimZ);
      } else if (moveLen > 0.15) {
        p.aimAngle = Math.atan2(moveWorldX, moveWorldZ);
      }

      p.rig.bodyGroup.rotation.y = p.aimAngle;

      // Animation: walking limbs & recoil
      p.recoilOffset = THREE.MathUtils.damp(p.recoilOffset, 0, 16, dt);
      if (moveLen > 0.1) {
        p.walkPhase += dt * speed * 1.65;
        const swing = Math.sin(p.walkPhase) * 0.52;
        p.rig.leftLeg.rotation.x = swing;
        p.rig.rightLeg.rotation.x = -swing;
        p.rig.torsoGroup.position.y = 0.9 + Math.abs(Math.cos(p.walkPhase)) * 0.04;
      } else {
        p.rig.leftLeg.rotation.x = THREE.MathUtils.damp(p.rig.leftLeg.rotation.x, 0, 10, dt);
        p.rig.rightLeg.rotation.x = THREE.MathUtils.damp(p.rig.rightLeg.rotation.x, 0, 10, dt);
      }

      const meleeRot = p.meleeSwingTimer > 0 ? Math.sin((1 - p.meleeSwingTimer / 0.24) * Math.PI) * 1.45 : 0;
      p.rig.rightArm.rotation.x = -0.35 - p.recoilOffset * 0.45 - meleeRot;
      p.rig.leftArm.rotation.x = p.isGuarding ? -1.15 : -0.45 - p.recoilOffset * 0.25;
      if (p.rig.capePivot) {
        p.rig.capePivot.rotation.x = 0.1 + moveLen * 0.22 + Math.sin(elapsed * 4 + p.slotIndex) * 0.04;
      }

      // Weapon Swap
      if (inp.swap && !p.prevSwapPressed) {
        this.swapPlayerWeapon(p.slotIndex);
      }
      p.prevSwapPressed = inp.swap;

      // Health Flask
      if (inp.relic && !p.prevRelicPressed && p.flasks > 0 && p.hp < p.maxHp) {
        p.flasks -= 1;
        p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.45));
        soundFX.playPickup();
        this.spawnRingVfx(p.x, p.z, '#4B825E', 0.3, 1.9, 0.3);
      }
      p.prevRelicPressed = inp.relic;

      // Manual Reload
      const curMag = p.activeSlot === 'primary' ? p.loadout.primaryMagSize : p.loadout.sidearm.magSize;
      const curAmmo = p.activeSlot === 'primary' ? p.primaryAmmo : p.sidearmAmmo;
      if (inp.reload && !p.prevReloadPressed && p.reloadTimer <= 0 && curMag > 0 && curAmmo < curMag) {
        const reloadTime =
          (p.activeSlot === 'primary' ? p.loadout.primaryReloadTime : p.loadout.sidearm.reloadTime) *
          (p.passiveReloadBuffTimer > 0 ? 0.65 : 1);
        p.reloadTimer = reloadTime;
        p.reloadTotal = reloadTime;
        soundFX.playReload();
      }
      p.prevReloadPressed = inp.reload;

      // Melee Attack
      if (inp.melee && !p.prevMeleePressed && p.meleeCooldown <= 0 && p.stamina >= 10) {
        this.performMeleeCombo(p);
      }
      p.prevMeleePressed = inp.melee;

      // Firing
      if (inp.fire) {
        if (p.char.id === 'soren_pyro') {
          p.passiveSustainedFire = Math.min(1, p.passiveSustainedFire + dt * 0.55);
        }
        if (p.reloadTimer <= 0 && p.fireCooldown <= 0) {
          if (curMag > 0 && curAmmo <= 0) {
            const reloadTime =
              (p.activeSlot === 'primary' ? p.loadout.primaryReloadTime : p.loadout.sidearm.reloadTime) *
              (p.passiveReloadBuffTimer > 0 ? 0.65 : 1);
            p.reloadTimer = reloadTime;
            p.reloadTotal = reloadTime;
            soundFX.playReload();
          } else {
            this.firePlayerWeapon(p, overShoulder);
          }
        }
      } else {
        p.passiveSustainedFire = Math.max(0, p.passiveSustainedFire - dt * 1.4);
      }

      // Tactical Power
      if (inp.skill && !p.prevPowerPressed && p.powerCooldown <= 0) {
        this.activatePlayerPower(p);
      }
      p.prevPowerPressed = inp.skill;

      // Weapon Mod
      if (inp.mod && !p.prevModPressed && p.modCharge >= 100) {
        this.fireWeaponMod(p);
      }
      p.prevModPressed = inp.mod;
    }
  }

  private computeCrosshairWorldTarget(): THREE.Vector3 {
    _raycaster.setFromCamera(_ndcCenter, this.camera);
    const origin = _raycaster.ray.origin;
    const dir = _raycaster.ray.direction;

    const p0x = origin.x;
    const p0y = origin.y;
    const p0z = origin.z;
    const maxDist = 52;
    const p1x = p0x + dir.x * maxDist;
    const p1y = p0y + dir.y * maxDist;
    const p1z = p0z + dir.z * maxDist;

    // Respect obstacle occlusion
    const wallHit = findEarliestObstacleHit(
      p0x,
      p0y,
      p0z,
      p1x,
      p1y,
      p1z,
      this.obstacles,
      this.arenaHalfSize,
      () => 0
    );

    let bestT = wallHit.hit ? wallHit.t : 1;
    let bestPoint: THREE.Vector3 | null = null;

    // Test directly against exact 3D zombie capsules (torso + head)
    for (const z of this.zombies) {
      if (z.pendingDeath) continue;
      const res = testSegmentHitsZombie(p0x, p0y, p0z, p1x, p1y, p1z, 0.14, z);
      if (res.hit && res.t < bestT && res.t > 0.03) {
        bestT = res.t;
        bestPoint = new THREE.Vector3(res.hitX, res.hitY, res.hitZ);
      }
    }

    if (bestPoint) return bestPoint;
    if (wallHit.hit) return new THREE.Vector3(wallHit.x, wallHit.y, wallHit.z);

    if (dir.y < -0.02) {
      const tGround = (0.9 - p0y) / dir.y;
      if (tGround > 1 && tGround < maxDist) {
        return new THREE.Vector3(p0x + dir.x * tGround, 0.9, p0z + dir.z * tGround);
      }
    }
    return new THREE.Vector3(p1x, Math.max(0.8, p1y), p1z);
  }

  private firePlayerWeapon(p: PlayerEntity, overShoulder: boolean): void {
    const isPrimary = p.activeSlot === 'primary';
    const w = isPrimary ? p.char.weapon : null;
    const sidearm = isPrimary ? null : p.loadout.sidearm;

    // Katana primary swings directly in melee arc
    if (w?.meleeArc) {
      this.performMeleeCombo(p);
      p.fireCooldown = 1 / (w.fireRate * this.mods.fireRateMult);
      return;
    }

    p.passiveShotCount += 1;
    let rofMult = this.mods.fireRateMult;
    if (p.char.id === 'soren_pyro') rofMult *= 1 + p.passiveSustainedFire * 0.25;
    if ((p.char.id === 'nyx_reaper' || p.char.id === 'ripper_saw') && p.passiveFireBuffTimer > 0) {
      rofMult *= 1.25;
    }

    const baseRate = w ? w.fireRate : sidearm!.fireRate;
    p.fireCooldown = 1 / (baseRate * rofMult);
    p.recoilOffset = 1;

    const fullMagBonus = isPrimary && p.loadout.primaryMagSize > 0 && p.primaryAmmo === p.loadout.primaryMagSize;
    if (isPrimary && p.loadout.primaryMagSize > 0) p.primaryAmmo = Math.max(0, p.primaryAmmo - 1);
    else if (!isPrimary) p.sidearmAmmo = Math.max(0, p.sidearmAmmo - 1);

    const pelletCount = (w ? w.projectilesPerShot : sidearm!.projectilesPerShot) + this.mods.extraProjectile;
    const adsCritBonus = p.char.id === 'kael_deadeye' && p.isAiming ? 0.28 : 0;
    const isCrit = Math.random() < p.char.critChance + this.mods.critBonus + adsCritBonus;

    let dmgMult = this.mods.damageMult;
    if (p.char.id === 'titus_gunner' && p.hp <= p.maxHp * 0.5) dmgMult *= 1.25;
    let overkillBlast = false;
    if (p.char.id === 'omega_sniper' && (fullMagBonus || p.passiveOverkillReady)) {
      overkillBlast = true;
      p.passiveOverkillReady = false;
      dmgMult *= 1.45;
    }

    const damage = (w ? w.damage : sidearm!.damage) * dmgMult * (isCrit ? 1.65 : 1);
    const baseSpeed = w ? w.projectileSpeed : sidearm!.projectileSpeed;
    const range = w ? w.range : sidearm!.range;
    let knockback = w ? w.knockback : sidearm!.knockback;
    if (p.char.id === 'brock_breacher' && p.passiveShotCount % 3 === 0) {
      knockback *= 1.4;
      p.stamina = Math.min(p.maxStamina, p.stamina + 10);
      this.spawnRingVfx(p.x, p.z, '#D97706', 0.35, 1.9, 0.2);
    }

    const pierce = (w ? w.pierce : 0) + this.mods.pierceBonus + (p.char.id === 'sylvie_hunter' ? 1 : 0);
    let explosionRadius = (w?.explosionRadius ?? 0) + this.mods.explosionBonus + (overkillBlast ? 2.8 : 0);
    if (p.char.id === 'jax_demolisher' && explosionRadius > 0) explosionRadius *= 1.25;

    const element: ElementKind = w ? getWeaponElement(w, p.char.id) : sidearm!.element;
    const color = w ? w.projectileColor : sidearm!.projectileColor;
    const projRadius = (w ? w.projectileSize : sidearm!.projectileSize) + 0.16;
    const spread = (w ? w.spreadRad : sidearm!.spreadRad) * (p.isAiming ? 0.3 : 1);
    const burnDps = Math.max(w?.burnDps ?? 0, p.char.id === 'soren_pyro' ? 24 : 0);
    const slowFactor = Math.max(w?.slowFactor ?? 0, p.char.id === 'mira_frost' ? 0.4 : 0);
    const poisonDps = w?.poisonDps ?? 0;

    p.rig.root.updateMatrixWorld(true);
    p.rig.muzzlePoint.getWorldPosition(_vec3);
    const chestOriginX = p.x;
    const chestOriginY = p.y + 1.25;
    const chestOriginZ = p.z;

    this.muzzleLight.position.copy(_vec3);
    this.muzzleLight.intensity = 3.2;
    soundFX.playShot(w ? w.id : sidearm!.id);
    this.spawnParticles(_vec3.x, _vec3.y, _vec3.z, '#A8A29E', 2);

    let aimYaw = p.aimAngle;
    let aimSlopeY = 0;
    if (overShoulder) {
      const target = this.computeCrosshairWorldTarget();
      const dx = target.x - _vec3.x;
      const dy = target.y - _vec3.y;
      const dz = target.z - _vec3.z;
      const dist = Math.hypot(dx, dy, dz) || 1;
      aimYaw = Math.atan2(dx, dz);
      aimSlopeY = dy / dist;
      p.aimAngle = aimYaw;
      p.rig.bodyGroup.rotation.y = aimYaw;
    }

    const hitSetForVolley = new Set<number>();
    for (let i = 0; i < pelletCount; i++) {
      const spreadYaw =
        pelletCount > 1
          ? (i / (pelletCount - 1) - 0.5) * Math.max(0.14, spread) + (Math.random() - 0.5) * 0.03
          : (Math.random() - 0.5) * spread;
      const spreadPitch = pelletCount > 1 ? (Math.random() - 0.5) * Math.max(0.04, spread * 0.4) : 0;

      const yaw = aimYaw + spreadYaw;
      const dy = THREE.MathUtils.clamp(aimSlopeY + spreadPitch, -0.92, 0.92);
      const horiz = Math.sqrt(Math.max(0.08, 1 - dy * dy));
      const dx = Math.sin(yaw) * horiz;
      const dz = Math.cos(yaw) * horiz;

      const mesh = new THREE.Mesh(
        this.tracerGeo,
        new THREE.MeshBasicMaterial({ color })
      );
      mesh.position.copy(_vec3);
      mesh.lookAt(_vec3.x + dx, _vec3.y + dy, _vec3.z + dz);
      this.scene.add(mesh);

      const proj: ProjectileEntity = {
        mesh,
        ownerSlot: p.slotIndex,
        x: _vec3.x,
        y: _vec3.y,
        z: _vec3.z,
        dx,
        dy,
        dz,
        speed: Math.max(baseSpeed, 42),
        gravity: w?.gunVisual === 'm32_grenade' ? 0.25 : 0,
        damage,
        rangeLeft: range,
        maxRange: range,
        pierceLeft: pierce,
        knockback,
        radius: projRadius,
        explosionRadius,
        chainCount: w?.chainCount ?? 0,
        burnDps,
        slowFactor,
        poisonDps,
        hitIds: new Set<number>(),
        isEnemy: false,
        element,
        wasCrit: isCrit,
      };

      // Point-blank barrel sweep: test from player's chest to muzzle so close zombies never slip behind the barrel!
      const blocked = this.sweepPlayerProjectileSegment(
        proj,
        chestOriginX,
        chestOriginY,
        chestOriginZ,
        _vec3.x,
        _vec3.y,
        _vec3.z,
        hitSetForVolley
      );

      if (blocked) {
        this.scene.remove(proj.mesh);
        (proj.mesh.material as THREE.Material).dispose();
      } else {
        this.projectiles.push(proj);
      }
    }
  }

  private sweepPlayerProjectileSegment(
    proj: ProjectileEntity,
    p0x: number,
    p0y: number,
    p0z: number,
    p1x: number,
    p1y: number,
    p1z: number,
    _sharedVolley?: Set<number>
  ): boolean {
    const wallHit = findEarliestObstacleHit(
      p0x,
      p0y,
      p0z,
      p1x,
      p1y,
      p1z,
      this.obstacles,
      this.arenaHalfSize,
      () => 0
    );
    const maxAllowedT = wallHit.hit ? wallHit.t : 1;

    // Collect all candidate hits along [0, maxAllowedT] and sort front-to-back by parametric t
    type HitCandidate =
      | { kind: 'zombie'; t: number; z: ZombieEntity; hx: number; hy: number; hz: number; weak: boolean }
      | { kind: 'prop'; t: number; prop: DestructibleProp; hx: number; hy: number; hz: number }
      | { kind: 'interact'; t: number; inter: InteractableProp; hx: number; hy: number; hz: number };

    const candidates: HitCandidate[] = [];

    for (const z of this.zombies) {
      if (z.pendingDeath || proj.hitIds.has(z.id)) continue;
      const res = testSegmentHitsZombie(p0x, p0y, p0z, p1x, p1y, p1z, proj.radius, z);
      if (res.hit && res.t <= maxAllowedT) {
        candidates.push({
          kind: 'zombie',
          t: res.t,
          z,
          hx: res.hitX,
          hy: res.hitY,
          hz: res.hitZ,
          weak: res.wasWeakspot,
        });
      }
    }

    const segDx = p1x - p0x;
    const segDz = p1z - p0z;
    const segLenSq = segDx * segDx + segDz * segDz;

    for (const prop of this.destructibles) {
      if (!prop.alive) continue;
      const t = segLenSq > 1e-6 ? THREE.MathUtils.clamp(((prop.x - p0x) * segDx + (prop.z - p0z) * segDz) / segLenSq, 0, 1) : 0;
      if (t > maxAllowedT) continue;
      const hx = p0x + segDx * t;
      const hy = p0y + (p1y - p0y) * t;
      const hz = p0z + segDz * t;
      if (Math.hypot(prop.x - hx, prop.z - hz) <= prop.radius + proj.radius && hy <= 1.65) {
        candidates.push({ kind: 'prop', t, prop, hx, hy, hz });
      }
    }

    for (const inter of this.interactables) {
      if ((inter.kind !== 'steam_valve' && inter.kind !== 'electric_panel') || inter.cooldown > 0 || inter.activeTimer > 0) {
        continue;
      }
      const t = segLenSq > 1e-6 ? THREE.MathUtils.clamp(((inter.x - p0x) * segDx + (inter.z - p0z) * segDz) / segLenSq, 0, 1) : 0;
      if (t > maxAllowedT) continue;
      const hx = p0x + segDx * t;
      const hy = p0y + (p1y - p0y) * t;
      const hz = p0z + segDz * t;
      if (Math.hypot(inter.x - hx, inter.z - hz) <= 0.85 + proj.radius && hy <= 1.8) {
        candidates.push({ kind: 'interact', t, inter, hx, hy, hz });
      }
    }

    candidates.sort((a, b) => a.t - b.t);

    for (const cand of candidates) {
      if (cand.kind === 'interact') {
        this.activateHazardInteractable(cand.inter, proj.ownerSlot);
        return true;
      }
      if (cand.kind === 'prop') {
        cand.prop.hp -= proj.damage;
        this.spawnParticles(cand.hx, cand.hy, cand.hz, '#D97706', 4);
        if (cand.prop.hp <= 0) this.destroyProp(cand.prop, proj.ownerSlot);
        if (proj.pierceLeft <= 0) return true;
        proj.pierceLeft -= 1;
        continue;
      }

      const z = cand.z;
      if (z.pendingDeath || proj.hitIds.has(z.id)) continue;
      proj.hitIds.add(z.id);

      const owner = this.players.find((pl) => pl.slotIndex === proj.ownerSlot);
      const wsMult = owner?.char.id === 'kael_deadeye' && owner.isAiming ? 2.1 : 1.8;
      const traveled = proj.maxRange - proj.rangeLeft;
      const rangeBonus = owner?.char.id === 'sylvie_hunter' && traveled >= 12 ? 1.28 : 1;
      const finalDamage = (cand.weak ? proj.damage * wsMult : proj.damage) * rangeBonus;

      if (proj.burnDps > 0) {
        z.burnDps = Math.max(z.burnDps, proj.burnDps);
        z.burnTimer = 2.8;
      }
      if (proj.poisonDps > 0) {
        z.poisonDps = Math.max(z.poisonDps, proj.poisonDps);
        z.poisonTimer = 3.2;
      }
      if (proj.slowFactor > 0) {
        z.slowTimer = Math.max(z.slowTimer, 2.0);
      }

      this.damageZombie(
        z,
        finalDamage,
        proj.ownerSlot,
        proj.knockback,
        cand.hx,
        cand.hy,
        cand.hz,
        proj.wasCrit,
        cand.weak,
        proj.element
      );

      const elementsToApply: ElementKind[] = [];
      if (proj.element !== 'physical') elementsToApply.push(proj.element);
      for (const ge of this.mods.grantedElements) {
        if (!elementsToApply.includes(ge)) elementsToApply.push(ge);
      }
      for (const el of elementsToApply) {
        if (!z.pendingDeath) this.applyElementalEffect(z, el, finalDamage, proj.ownerSlot, cand.weak);
      }

      if (proj.explosionRadius > 0) {
        this.spawnRingVfx(cand.hx, cand.hz, '#D97706', 0.4, proj.explosionRadius, 0.25);
        this.damageZombiesInRadius(cand.hx, cand.hz, proj.explosionRadius, proj.damage * 0.65, proj.ownerSlot, 5.5, true);
        soundFX.playExplosion();
      }

      if (proj.chainCount > 0) {
        this.triggerChainLightning(z, proj.damage * 0.6, proj.chainCount, proj.ownerSlot);
      }

      if (proj.pierceLeft > 0) {
        proj.pierceLeft -= 1;
      } else {
        return true;
      }
    }

    if (wallHit.hit) {
      this.spawnParticles(wallHit.x, wallHit.y, wallHit.z, '#C9A464', 4);
      if (proj.explosionRadius > 0) {
        this.spawnRingVfx(wallHit.x, wallHit.z, '#D97706', 0.4, proj.explosionRadius, 0.25);
        this.damageZombiesInRadius(wallHit.x, wallHit.z, proj.explosionRadius, proj.damage * 0.65, proj.ownerSlot, 5.5, true);
        soundFX.playExplosion();
      }
      return true;
    }

    return false;
  }

  private performMeleeCombo(p: PlayerEntity): void {
    p.meleeCooldown = 0.36;
    p.meleeSwingTimer = 0.24;
    p.comboStep += 1;
    p.stamina = Math.max(0, p.stamina - 10);
    p.staminaDelay = 0.4;

    const fwdX = Math.sin(p.aimAngle);
    const fwdZ = Math.cos(p.aimAngle);
    p.vx += fwdX * 7.5;
    p.vz += fwdZ * 7.5;
    soundFX.playMeleeSwing();

    const kuroMult = p.char.id === 'kuro_ronin' ? 1 + p.passiveMeleeStacks * 0.2 : 1;
    const baseDmg = p.char.weapon.meleeArc ? p.char.weapon.damage : 44;
    const dmg = baseDmg * this.mods.damageMult * kuroMult * (p.comboStep % 3 === 0 ? 1.35 : 1);
    this.spawnRingVfx(p.x + fwdX * 1.35, p.z + fwdZ * 1.35, p.char.visuals.accentColor, 0.45, 2.7, 0.22);

    let hitAny = false;
    // Snapshot list so deferred deaths never skip targets
    for (const z of [...this.zombies]) {
      if (z.pendingDeath) continue;
      const dx = z.x - p.x;
      const dz = z.z - p.z;
      const dist = Math.hypot(dx, dz);
      const dot = (dx * fwdX + dz * fwdZ) / Math.max(0.01, dist);
      if (dist <= 3.6 + z.radius && (dot > 0.1 || dist < 1.5)) {
        hitAny = true;
        this.damageZombie(z, dmg, p.slotIndex, 5.5, p.x, p.y + 1.1, p.z, p.comboStep % 3 === 0, false, 'bleed');
      }
    }

    if (hitAny) {
      p.modCharge = Math.min(100, p.modCharge + 14);
      if (p.slotIndex === 0) {
        this.hitStopTimer = p.comboStep % 3 === 0 ? 0.045 : 0.025;
      }
      if (p.char.id === 'kuro_ronin') {
        p.stamina = Math.min(p.maxStamina, p.stamina + 16);
        p.passiveMeleeStacks = Math.min(3, p.passiveMeleeStacks + 1);
        p.passiveMeleeStackTimer = 5;
      }
    }
  }

  private activatePlayerPower(p: PlayerEntity): void {
    const pw = p.char.power;
    const cdMult = p.char.id === 'lyra_spark' ? 0.8 : 1;
    p.powerCooldown = pw.cooldown * this.mods.cooldownMult * cdMult;
    soundFX.playPower();
    this.cameraShake = Math.max(this.cameraShake, 0.24);
    this.spawnRingVfx(p.x, p.z, pw.color, 0.4, 2.8, 0.35);

    const a = this.mods.damageMult;
    switch (pw.id) {
      case 'seismic_slam':
      case 'shock_barricade':
      case 'sonic_boom':
        this.spawnRingVfx(p.x, p.z, pw.color, 0.6, 6.2, 0.42);
        this.damageZombiesInRadius(p.x, p.z, 6.2, 120 * a, p.slotIndex, 10, true);
        break;
      case 'cryo_nova':
        this.spawnRingVfx(p.x, p.z, pw.color, 0.5, 7, 0.45);
        for (const z of [...this.zombies]) {
          if (z.pendingDeath) continue;
          if (Math.hypot(z.x - p.x, z.z - p.z) <= 7 + z.radius) {
            z.slowTimer = 3.5;
            this.damageZombie(z, 95 * a, p.slotIndex, 2.5, p.x, p.y + 1, p.z, false, false, 'frost');
          }
        }
        break;
      case 'shadow_blink':
        this.spawnRingVfx(p.x, p.z, pw.color, 0.4, 3.8, 0.35);
        this.damageZombiesInRadius(p.x, p.z, 3.8, 85 * a, p.slotIndex, 5, false);
        p.x += Math.sin(p.aimAngle) * 7.5;
        p.z += Math.cos(p.aimAngle) * 7.5;
        p.invulnTimer = 0.65;
        resolveEntityArenaCollisions(p, 0.56, this.obstacles, this.arenaHalfSize);
        this.spawnRingVfx(p.x, p.z, pw.color, 0.4, 3.2, 0.35);
        break;
      case 'turret_deploy':
        this.spawnTurret(p.x + Math.sin(p.aimAngle) * 1.4, p.z + Math.cos(p.aimAngle) * 1.4, p.slotIndex, pw.color);
        break;
      case 'orbital_strike':
      case 'void_eruption': {
        const tx = p.x + Math.sin(p.aimAngle) * 6.5;
        const tz = p.z + Math.cos(p.aimAngle) * 6.5;
        this.spawnRingVfx(tx, tz, pw.color, 0.6, 6.8, 0.55);
        this.damageZombiesInRadius(tx, tz, 6.8, 225 * a, p.slotIndex, 10, true);
        soundFX.playExplosion();
        break;
      }
      case 'napalm_barrage':
        this.spawnHazardZone(p.x, p.z, 5.5, 5.2, 'player_fire', p.slotIndex, 34 * a, '#C2591B');
        break;
      case 'plague_cloud':
        this.spawnHazardZone(p.x, p.z, 5.6, 5.5, 'player_stasis', p.slotIndex, 28 * a, '#5C8A4B');
        break;
      case 'gravity_well':
      case 'chrono_field': {
        const tx = p.x + Math.sin(p.aimAngle) * 5.2;
        const tz = p.z + Math.cos(p.aimAngle) * 5.2;
        this.spawnHazardZone(tx, tz, 6.2, 4.8, 'player_gravity', p.slotIndex, 22 * a, pw.color);
        break;
      }
      case 'aegis_dome':
      case 'healing_totem':
        this.spawnRingVfx(p.x, p.z, '#4B825E', 0.5, 5.5, 0.42);
        for (const ally of this.players) {
          if (!ally.downed && Math.hypot(ally.x - p.x, ally.z - p.z) <= 7.5) {
            ally.hp = Math.min(ally.maxHp, ally.hp + 45);
          }
        }
        this.damageZombiesInRadius(p.x, p.z, 5.5, 65 * a, p.slotIndex, 8, false);
        break;
      case 'blood_siphon':
        this.spawnRingVfx(p.x, p.z, '#912339', 0.5, 5.5, 0.4);
        this.damageZombiesInRadius(p.x, p.z, 5.5, 115 * a, p.slotIndex, 6, false);
        p.hp = Math.min(p.maxHp, p.hp + 38);
        break;
      default:
        // Fan of knives / rail overcharge / scrap salvo / blade vortex
        this.spawnRingVfx(p.x, p.z, pw.color, 0.5, 5.8, 0.35);
        this.damageZombiesInRadius(p.x, p.z, 5.8, 125 * a, p.slotIndex, 6.5, false);
        break;
    }
  }

  private fireWeaponMod(p: PlayerEntity): void {
    p.modCharge = 0;
    const mod = p.loadout.mod;
    soundFX.playPower();
    this.cameraShake = Math.max(this.cameraShake, 0.22);
    this.showBanner(`MOD · ${mod.name}`, 1.4);

    if (mod.id === 'thermite_canister') {
      const tx = p.x + Math.sin(p.aimAngle) * 6;
      const tz = p.z + Math.cos(p.aimAngle) * 6;
      this.spawnRingVfx(tx, tz, mod.color, 0.5, 4.8, 0.4);
      this.damageZombiesInRadius(tx, tz, 4.8, 130 * this.mods.damageMult, p.slotIndex, 7, true);
      this.spawnHazardZone(tx, tz, 4.5, 4.5, 'player_fire', p.slotIndex, 32 * this.mods.damageMult, '#C2591B');
      soundFX.playExplosion();
    } else {
      this.spawnRingVfx(p.x, p.z, mod.color, 0.5, 6.4, 0.38);
      this.damageZombiesInRadius(p.x, p.z, 6.4, 135 * this.mods.damageMult, p.slotIndex, 8, true);
    }
  }

  private spawnTurret(x: number, z: number, ownerSlot: number, color: string): void {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    const legMat = new THREE.MeshStandardMaterial({ color: '#272B30', roughness: 0.78, metalness: 0.45 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, 0.65, 8), legMat);
    base.position.y = 0.325;
    const head = new THREE.Group();
    head.position.y = 0.72;
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.42), legMat);
    const lens = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 8, 8),
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9 })
    );
    lens.position.set(0, 0.04, 0.22);
    head.add(box, lens);
    group.add(base, head);
    this.scene.add(group);
    this.turrets.push({ x, y: 0.72, z, ownerSlot, life: 14, cooldown: 0.2, mesh: group, head });
  }

  private updateTurrets(dt: number): void {
    for (let i = this.turrets.length - 1; i >= 0; i--) {
      const t = this.turrets[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.scene.remove(t.mesh);
        this.turrets.splice(i, 1);
        continue;
      }
      t.cooldown -= dt;
      let nearest: ZombieEntity | null = null;
      let bestDist = 18;
      for (const z of this.zombies) {
        if (z.pendingDeath) continue;
        const d = Math.hypot(z.x - t.x, z.z - t.z);
        if (d < bestDist) {
          bestDist = d;
          nearest = z;
        }
      }
      if (nearest) {
        t.head.rotation.y = Math.atan2(nearest.x - t.x, nearest.z - t.z);
        if (t.cooldown <= 0) {
          t.cooldown = 0.24;
          const dx = (nearest.x - t.x) / Math.max(0.1, bestDist);
          const dz = (nearest.z - t.z) / Math.max(0.1, bestDist);
          const mesh = new THREE.Mesh(this.tracerGeo, new THREE.MeshBasicMaterial({ color: '#7AB0C4' }));
          mesh.position.set(t.x, t.y, t.z);
          mesh.lookAt(nearest.x, t.y, nearest.z);
          this.scene.add(mesh);
          this.projectiles.push({
            mesh,
            ownerSlot: t.ownerSlot,
            x: t.x,
            y: t.y,
            z: t.z,
            dx,
            dy: 0,
            dz,
            speed: 44,
            gravity: 0,
            damage: 18 * this.mods.damageMult,
            rangeLeft: 20,
            maxRange: 20,
            pierceLeft: 0,
            knockback: 1.2,
            radius: 0.22,
            explosionRadius: 0,
            chainCount: 0,
            burnDps: 0,
            slowFactor: 0,
            poisonDps: 0,
            hitIds: new Set(),
            isEnemy: false,
            element: 'electric',
            wasCrit: false,
          });
        }
      }
    }
  }

  private spawnHazardZone(
    x: number,
    z: number,
    radius: number,
    life: number,
    kind: HazardZone['kind'],
    ownerSlot: number,
    dps: number,
    color: string
  ): void {
    const mesh = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 24),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.04, z);
    this.scene.add(mesh);
    this.hazards.push({ x, z, radius, life, tickTimer: 0.1, kind, ownerSlot, dps, mesh });
  }

  private updateHazards(dt: number): void {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.life -= dt;
      h.tickTimer -= dt;
      if (h.life <= 0) {
        this.scene.remove(h.mesh);
        (h.mesh.material as THREE.Material).dispose();
        h.mesh.geometry.dispose();
        this.hazards.splice(i, 1);
        continue;
      }
      if (h.tickTimer <= 0) {
        h.tickTimer = 0.35;
        if (h.kind === 'enemy_acid') {
          for (const p of this.players) {
            if (!p.downed && Math.hypot(p.x - h.x, p.z - h.z) <= h.radius + 0.45) {
              this.damagePlayer(p, Math.round(h.dps * 0.35), false);
            }
          }
        } else {
          for (const z of [...this.zombies]) {
            if (z.pendingDeath) continue;
            if (Math.hypot(z.x - h.x, z.z - h.z) <= h.radius + z.radius) {
              if (h.kind === 'player_stasis' || h.kind === 'player_gravity') {
                z.slowTimer = Math.max(z.slowTimer, 0.7);
              }
              if (h.kind === 'player_gravity') {
                const dx = h.x - z.x;
                const dz = h.z - z.z;
                const dist = Math.hypot(dx, dz) || 1;
                z.vx += (dx / dist) * 5;
                z.vz += (dz / dist) * 5;
              }
              this.damageZombie(
                z,
                h.dps * 0.35,
                h.ownerSlot,
                0.5,
                h.x,
                0.8,
                h.z,
                false,
                false,
                h.kind === 'player_fire' ? 'fire' : 'corrosive'
              );
            }
          }
        }
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      if (pr.gravity > 0) pr.dy -= pr.gravity * dt;

      const prevX = pr.x;
      const prevY = pr.y;
      const prevZ = pr.z;
      const stepDist = pr.speed * dt;
      pr.x += pr.dx * stepDist;
      pr.y += pr.dy * stepDist;
      pr.z += pr.dz * stepDist;
      pr.rangeLeft -= stepDist;
      pr.mesh.position.set(pr.x, pr.y, pr.z);

      let expired = pr.rangeLeft <= 0 || pr.y < 0.05;

      if (pr.isEnemy) {
        const wall = findEarliestObstacleHit(
          prevX,
          prevY,
          prevZ,
          pr.x,
          pr.y,
          pr.z,
          this.obstacles,
          this.arenaHalfSize,
          () => 0
        );
        if (wall.hit) expired = true;

        if (!expired) {
          for (const p of this.players) {
            if (p.downed) continue;
            if (segmentHitsPlayerCylinder(prevX, prevY, prevZ, pr.x, pr.y, pr.z, pr.radius, p.x, p.y, p.z, 0.56)) {
              this.damagePlayer(p, pr.damage, false);
              expired = true;
              break;
            }
          }
        }

        if (expired && pr.element === 'corrosive') {
          this.spawnHazardZone(pr.x, pr.z, 2.3, 5.0, 'enemy_acid', -1, 14, '#5C7A33');
          this.spawnParticles(pr.x, Math.max(0.2, pr.y), pr.z, '#65A30D', 8);
        }
      } else {
        const hitStop = this.sweepPlayerProjectileSegment(pr, prevX, prevY, prevZ, pr.x, pr.y, pr.z);
        if (hitStop) expired = true;
      }

      if (expired) {
        this.scene.remove(pr.mesh);
        (pr.mesh.material as THREE.Material).dispose();
        this.projectiles.splice(i, 1);
      }
    }
  }

  private damageZombiesInRadius(
    cx: number,
    cz: number,
    radius: number,
    damage: number,
    ownerSlot: number,
    knockback: number,
    isExplosive: boolean
  ): void {
    for (const z of [...this.zombies]) {
      if (z.pendingDeath) continue;
      const dist = Math.hypot(z.x - cx, z.z - cz);
      if (dist <= radius + z.radius) {
        this.damageZombie(
          z,
          damage,
          ownerSlot,
          knockback,
          cx,
          1.0,
          cz,
          isExplosive,
          false,
          isExplosive ? 'fire' : 'physical'
        );
      }
    }
  }

  private applyElementalEffect(
    z: ZombieEntity,
    element: ElementKind,
    dmg: number,
    ownerSlot: number,
    weakspot: boolean
  ): void {
    if (element === 'fire') {
      z.burnDps = Math.max(z.burnDps, Math.max(22, dmg * 0.38));
      z.burnTimer = Math.max(z.burnTimer, 3.8);
      this.spawnParticles(z.x, 1.2, z.z, '#C2591B', 3);
    } else if (element === 'electric') {
      if (z.shockTimer <= 0) {
        z.shockTimer = 1.4;
        if (z.kind !== 'boss') z.staggerTimer = Math.max(z.staggerTimer, 0.24);
        this.triggerChainLightning(z, dmg * 0.5, 2, ownerSlot);
      }
    } else if (element === 'bleed') {
      z.bleedStacks = Math.min(5, z.bleedStacks + 1);
      z.bleedTimer = 5.0;
      if (z.bleedStacks >= 5) {
        z.bleedStacks = 0;
        const burst = Math.min(340, Math.round(95 + z.maxHp * 0.09));
        this.spawnRingVfx(z.x, z.z, '#9F2B3F', 0.3, 2.3, 0.28);
        this.spawnDamagePopup(z.x, 2.1, z.z, burst, 'proc', 'bleed', 'HEMORRHAGE');
        this.damageZombie(z, burst, ownerSlot, 3, z.x, 1.0, z.z, true, false, 'bleed');
      }
    } else if (element === 'corrosive') {
      const first = z.corrosiveTimer <= 0;
      z.corrosiveTimer = 5.2;
      z.poisonDps = Math.max(z.poisonDps, 16);
      if (first) {
        this.spawnDamagePopup(z.x, 1.9, z.z, 0, 'proc', 'corrosive', 'ARMOR MELT');
      }
    } else if (element === 'frost') {
      z.frostStacks = Math.min(4, z.frostStacks + 1);
      z.frostTimer = 4.2;
      z.slowTimer = Math.max(z.slowTimer, 4.2);
      if (z.frostStacks >= 4 || (z.frostStacks >= 2 && weakspot)) {
        z.frostStacks = 0;
        const burst = Math.round(dmg * 0.72 + 28);
        this.spawnRingVfx(z.x, z.z, '#5F84A6', 0.3, 2.4, 0.26);
        this.spawnDamagePopup(z.x, 2.1, z.z, burst, 'proc', 'frost', 'SHATTER');
        this.damageZombie(z, burst, ownerSlot, 3.2, z.x, 1.0, z.z, true, false, 'frost');
      }
    }
  }

  private triggerChainLightning(source: ZombieEntity, dmg: number, count: number, ownerSlot: number): void {
    let rem = count;
    for (const z of [...this.zombies]) {
      if (z.pendingDeath || z.id === source.id) continue;
      if (Math.hypot(z.x - source.x, z.z - source.z) < 6.5) {
        this.spawnRingVfx(z.x, z.z, '#4C8AA6', 0.2, 1.5, 0.2);
        this.damageZombie(z, dmg, ownerSlot, 0.8, source.x, 1.0, source.z, false, false, 'electric');
        rem -= 1;
        if (rem <= 0) break;
      }
    }
  }

  private damageZombie(
    z: ZombieEntity,
    rawDmg: number,
    ownerSlot: number,
    knockback: number,
    fromX: number,
    fromY: number,
    fromZ: number,
    isCrit: boolean,
    wasWeakspot: boolean,
    element: ElementKind
  ): void {
    if (z.pendingDeath) return;

    let mult = 1;
    if (z.corrosiveTimer > 0) mult *= 1.35;
    if (z.slowTimer > 0 && this.players.some((p) => p.char.id === 'mira_frost')) mult *= 1.18;

    const dmg = Math.max(1, Math.round(rawDmg * mult));
    z.hp -= dmg;
    z.hitFlashTimer = 0.1;
    z.rig.bodyMat.emissive.set(wasWeakspot ? '#B45309' : '#6E2822');
    z.rig.bodyMat.emissiveIntensity = 1.15;

    if (wasWeakspot) {
      z.weakspotFlashTimer = 0.14;
      z.rig.weakspotMat.emissiveIntensity = 4.2;
    }

    if ((isCrit || wasWeakspot) && z.kind !== 'boss') {
      z.staggerTimer = Math.max(z.staggerTimer, 0.18);
    }

    const owner = this.players.find((p) => p.slotIndex === ownerSlot);
    if (owner) {
      owner.damageDealt += dmg;
      owner.modCharge = Math.min(100, owner.modCharge + (wasWeakspot ? 11 : 6));
      if (owner.char.id === 'omega_sniper' && wasWeakspot) {
        owner.passiveOverkillReady = true;
      }
    }

    // Immediate hit confirmation visuals & audio
    if (ownerSlot === 0 || ownerSlot === this.players[0]?.slotIndex) {
      this.hitMarker = z.hp <= 0 ? 'kill' : wasWeakspot ? 'weakspot' : 'hit';
      this.hitMarkerTimer = 0.18;
    }

    const popupY = z.y + (z.kind === 'boss' ? 2.6 : z.kind === 'brute' ? 2.0 : 1.55);
    this.spawnDamagePopup(
      z.x + (Math.random() - 0.5) * 0.35,
      Math.max(popupY, fromY + 0.25),
      z.z + (Math.random() - 0.5) * 0.35,
      dmg,
      wasWeakspot ? 'weakspot' : isCrit ? 'crit' : 'normal',
      element
    );

    // Directional blood & spark burst
    this.spawnBloodBurst(z.x, Math.max(0.7, fromY), z.z, fromX, fromZ, wasWeakspot ? 12 : 7);
    soundFX.playHit(wasWeakspot);

    if (knockback > 0) {
      const kx = z.x - fromX;
      const kz = z.z - fromZ;
      const kLen = Math.hypot(kx, kz) || 1;
      const kbResist = z.kind === 'boss' ? 0.15 : z.kind === 'brute' ? 0.45 : 1;
      z.vx += (kx / kLen) * knockback * 2.1 * kbResist;
      z.vz += (kz / kLen) * knockback * 2.1 * kbResist;
    }

    if (z.hp <= 0) {
      z.pendingDeath = true;
      z.killerSlot = ownerSlot;
      z.lastHitFromX = fromX;
      z.lastHitFromZ = fromZ;
      z.wasLastHitWeakspot = wasWeakspot;
    }
  }

  /**
   * Dedicated end-of-tick death cleanup pass so array mutation NEVER happens mid-loop.
   */
  private flushDeadZombies(): void {
    for (let i = this.zombies.length - 1; i >= 0; i--) {
      const z = this.zombies[i];
      if (!z.pendingDeath) continue;

      this.zombies.splice(i, 1);
      this.scene.remove(z.rig.root);

      this.totalKills += 1;
      this.sectorKills += 1;
      this.callbacks.onIncrementStat('kills', 1);

      if (z.burnTimer > 0) {
        this.callbacks.onIncrementStat('pyro', 1);
      }
      if (z.kind === 'boss') {
        this.bossDefeated = true;
        this.extractionOpen = true;
        this.waveSpawnRemaining = 0;
        if (this.gateBarrierMesh) this.gateBarrierMesh.visible = false;
        if (this.portalMesh) this.portalMesh.visible = true;
        if (!this.waveTookDamage) {
          this.callbacks.onUnlockCharacter('nyx_reaper');
        }
        this.callbacks.onUnlockCharacter('cole_gunslinger');
        if (this.floor >= 4) this.callbacks.onUnlockCharacter('omega_sniper');
        soundFX.playPower();
        this.showBanner(`${getBossNameForFloor(this.floor)} Defeated · Enter Next-Section Gate North!`, 3.5);
      }

      this.spawnBloodBurst(z.x, 1.0, z.z, z.lastHitFromX, z.lastHitFromZ, z.kind === 'boss' ? 28 : 14);
      this.spawnDecal(z.x, z.z, z.kind === 'boss' ? 2.2 : 1.15, false);

      // Drop Bio-Core & occasional medkit
      this.spawnPickup('core', z.x, z.z, z.coreDrop);
      if (Math.random() < (z.kind === 'boss' ? 1 : 0.14)) {
        this.spawnPickup('medkit', z.x + 0.4, z.z + 0.4, 30);
      }

      const killer = this.players.find((p) => p.slotIndex === z.killerSlot);
      if (killer && !killer.downed) {
        killer.kills += 1;
        killer.passiveKillCount += 1;
        if (this.mods.lifesteal > 0) {
          killer.hp = Math.min(killer.maxHp, killer.hp + this.mods.lifesteal);
        }
        if (killer.char.id === 'lyra_spark' && z.wasLastHitWeakspot) {
          killer.powerCooldown = Math.max(0, killer.powerCooldown - 1.0);
        }
        if (killer.char.id === 'kuro_ronin' && Math.hypot(z.x - killer.x, z.z - killer.z) <= 4.5) {
          killer.hp = Math.min(killer.maxHp, killer.hp + 8);
        }
        if (killer.char.id === 'crimson_vamp') {
          killer.hp = Math.min(killer.maxHp, killer.hp + 10);
          killer.passiveHasteTimer = 3.0;
        }
        if (killer.char.id === 'cole_gunslinger' && z.wasLastHitWeakspot) {
          killer.primaryAmmo = Math.min(killer.loadout.primaryMagSize, killer.primaryAmmo + 2);
          killer.passiveReloadBuffTimer = 3.0;
        }
      }
    }
  }

  private damagePlayer(p: PlayerEntity, rawDamage: number, heavy: boolean): void {
    if (p.downed) return;

    // Dodge roll i-frames
    if (p.iFrameTimer > 0) {
      if (p.evadePopupCooldown <= 0) {
        p.evadePopupCooldown = 0.28;
        p.stamina = Math.min(p.maxStamina, p.stamina + 12);
        soundFX.playDash();
        this.spawnParticles(p.x, p.y + 1, p.z, '#6488A3', 6);
        this.spawnDamagePopup(p.x, p.y + 1.9, p.z, 0, 'evade', undefined, 'EVADED');
      }
      return;
    }

    // Brief post-hit grace prevents 60fps multi-tick instant melts, while still letting every distinct attack land
    if (p.invulnTimer > 0) return;

    this.waveTookDamage = true;
    p.passiveOutOfCombatTimer = 0;

    let dmg = rawDamage * (p.char.id === 'vance_warden' ? 0.8 : 1);
    if (p.char.id === 'titus_gunner' && p.hp <= p.maxHp * 0.5) dmg *= 0.7;

    const guarded = p.isGuarding && p.stamina > 8;
    if (guarded) {
      dmg *= 0.28;
      p.stamina = Math.max(0, p.stamina - 16);
      p.staminaDelay = 0.55;
      soundFX.playDash();
      this.spawnParticles(p.x, p.y + 1.1, p.z, '#D97706', 7);
      this.spawnDamagePopup(p.x, p.y + 1.85, p.z, Math.round(dmg), 'blocked', undefined, 'BLOCKED');
    } else {
      this.spawnParticles(p.x, p.y + 1.1, p.z, '#991B1B', heavy ? 14 : 9);
      this.spawnDamagePopup(p.x, p.y + 1.9, p.z, Math.round(dmg), 'player_hit');
    }

    if (p.char.id === 'vance_warden') {
      p.stamina = Math.min(p.maxStamina, p.stamina + 15);
    }

    p.hp = Math.max(0, p.hp - dmg);
    p.invulnTimer = 0.34;

    // Player mesh hit flash
    p.hitFlashTimer = 0.14;
    for (const mat of p.rig.flashMaterials) {
      mat.emissive.set('#991B1B');
    }

    if (p.slotIndex === 0 && !guarded) {
      soundFX.playPlayerHurt(heavy);
      this.horrorBloodFlash = Math.min(1, Math.max(this.horrorBloodFlash, heavy ? 0.92 : 0.62));
      this.horrorBlackout = Math.max(this.horrorBlackout, heavy ? 0.42 : 0.2);
      this.cameraShake = Math.max(this.cameraShake, heavy ? 0.38 : 0.22);
    }

    if (p.hp <= 0) {
      p.downed = true;
      p.reviveProgress = 0;
      this.showBanner(`${p.char.name} is Down · Stand nearby to Revive`, 2.8);
    }
  }

  private updateZombies(dt: number, elapsed: number): void {
    for (const z of this.zombies) {
      if (z.pendingDeath) continue;

      z.prevX = z.x;
      z.prevY = z.y;
      z.prevZ = z.z;

      if (z.hitFlashTimer > 0) {
        z.hitFlashTimer -= dt;
        if (z.hitFlashTimer <= 0) {
          z.rig.bodyMat.emissive.set('#000000');
          z.rig.bodyMat.emissiveIntensity = 0;
        }
      }
      if (z.weakspotFlashTimer > 0) {
        z.weakspotFlashTimer -= dt;
        if (z.weakspotFlashTimer <= 0) z.rig.weakspotMat.emissiveIntensity = 1.4;
      }

      if (z.slowTimer > 0) z.slowTimer = Math.max(0, z.slowTimer - dt);
      if (z.attackCooldown > 0) z.attackCooldown = Math.max(0, z.attackCooldown - dt);
      if (z.slamCooldown > 0) z.slamCooldown = Math.max(0, z.slamCooldown - dt);
      if (z.pounceCooldown > 0) z.pounceCooldown = Math.max(0, z.pounceCooldown - dt);
      if (z.spitCooldown > 0) z.spitCooldown = Math.max(0, z.spitCooldown - dt);
      if (z.staggerTimer > 0) z.staggerTimer = Math.max(0, z.staggerTimer - dt);
      if (z.shockTimer > 0) z.shockTimer = Math.max(0, z.shockTimer - dt);
      if (z.corrosiveTimer > 0) z.corrosiveTimer = Math.max(0, z.corrosiveTimer - dt);
      if (z.bleedTimer > 0) {
        z.bleedTimer -= dt;
        if (z.bleedTimer <= 0) z.bleedStacks = 0;
      }
      if (z.frostTimer > 0) {
        z.frostTimer -= dt;
        if (z.frostTimer <= 0) z.frostStacks = 0;
      }

      // Periodic DoTs
      z.elemTick += dt;
      if (z.elemTick >= 0.45) {
        z.elemTick = 0;
        if (z.burnTimer > 0) {
          z.burnTimer = Math.max(0, z.burnTimer - 0.45);
          this.damageZombie(z, z.burnDps * 0.45, 0, 0, z.x, 1.0, z.z, false, false, 'fire');
        }
        if (z.poisonTimer > 0 && !z.pendingDeath) {
          z.poisonTimer = Math.max(0, z.poisonTimer - 0.45);
          this.damageZombie(z, z.poisonDps * 0.45, 0, 0, z.x, 1.0, z.z, false, false, 'corrosive');
        }
      }
      if (z.pendingDeath) continue;

      // Nearest non-downed player
      let target: PlayerEntity | null = null;
      let bestDist = Infinity;
      for (const p of this.players) {
        if (p.downed) continue;
        const d = Math.hypot(p.x - z.x, p.z - z.z);
        if (d < bestDist) {
          bestDist = d;
          target = p;
        }
      }

      z.x += z.vx * dt;
      z.z += z.vz * dt;
      z.vx *= Math.exp(-8 * dt);
      z.vz *= Math.exp(-8 * dt);

      if (target) {
        const dx = target.x - z.x;
        const dz = target.z - z.z;
        const dist = Math.max(0.001, bestDist);
        const dirX = dx / dist;
        const dirZ = dz / dist;

        if (z.staggerTimer > 0) {
          z.rig.torso.rotation.y = Math.atan2(dirX, dirZ);
          z.rig.chestGroup.rotation.x = -0.18;
        } else if (z.aiState === 'windup') {
          z.aiTimer -= dt;
          z.rig.torso.rotation.y = Math.atan2(dirX, dirZ);
          const prog = 1 - Math.max(0, z.aiTimer) / Math.max(0.05, z.aiTotal);
          z.rig.leftArm.rotation.x = -0.5 - prog * 1.4;
          z.rig.rightArm.rotation.x = -0.5 - prog * 1.4;
          z.rig.jawNode.rotation.x = 0.45 + prog * 0.4;

          if (z.aiTimer <= 0) {
            if (z.pendingAttack === 'spit') {
              this.spawnZombieProjectile(z, target);
              z.aiState = 'recover';
              z.aiTimer = 0.5;
            } else if (z.pendingAttack === 'slam') {
              const slamRadius = z.kind === 'boss' ? 5.1 : 3.8;
              this.spawnRingVfx(z.x, z.z, '#991B1B', 0.5, slamRadius, 0.36);
              soundFX.playExplosion();
              this.cameraShake = Math.max(this.cameraShake, 0.34);
              for (const p of this.players) {
                if (!p.downed && Math.hypot(p.x - z.x, p.z - z.z) <= slamRadius + 0.5) {
                  this.damagePlayer(p, Math.round(z.damage * 1.25), true);
                }
              }
              z.aiState = 'recover';
              z.aiTimer = 0.68;
            } else if (z.pendingAttack === 'lunge') {
              const lungeSpeed = z.kind === 'runner' ? 21.5 : 17.5;
              z.vx = dirX * lungeSpeed;
              z.vz = dirZ * lungeSpeed;
              z.hasDealtLungeHit = false;
              z.aiState = 'recover';
              z.aiTimer = 0.42;
            } else {
              // Melee strike: check ALL active players within reach (fixes missed target-switch strikes)
              z.vx += dirX * 10;
              z.vz += dirZ * 10;
              for (const p of this.players) {
                if (p.downed) continue;
                const pd = Math.hypot(p.x - z.x, p.z - z.z);
                if (pd <= z.radius + 1.85) {
                  this.damagePlayer(p, z.damage, z.kind === 'brute' || z.kind === 'boss');
                }
              }
              z.aiState = 'recover';
              z.aiTimer = 0.38;
            }
          }
        } else if (z.aiState === 'recover') {
          z.aiTimer -= dt;
          if (z.pendingAttack === 'lunge' && !z.hasDealtLungeHit) {
            // Swept segment lunge hit check so fast runner lunges NEVER tunnel past players
            for (const p of this.players) {
              if (p.downed) continue;
              if (
                segmentHitsPlayerCylinder(
                  z.prevX,
                  z.prevY,
                  z.prevZ,
                  z.x,
                  z.y,
                  z.z,
                  z.radius + 0.38,
                  p.x,
                  p.y,
                  p.z,
                  0.58
                )
              ) {
                z.hasDealtLungeHit = true;
                this.damagePlayer(p, Math.round(z.damage * 1.15), true);
                break;
              }
            }
          }
          if (z.aiTimer <= 0) {
            z.aiState = 'chase';
            z.rig.chestGroup.rotation.x = 0;
            z.rig.jawNode.rotation.x = 0.16;
          }
        } else {
          // Chase & attack initiation
          if (z.kind === 'spitter' && dist < 16.5 && dist > 4.2 && z.spitCooldown <= 0) {
            z.aiState = 'windup';
            z.pendingAttack = 'spit';
            z.aiTotal = 0.48;
            z.aiTimer = 0.48;
            z.spitCooldown = 2.6;
          } else if ((z.kind === 'brute' || z.kind === 'boss') && dist <= (z.kind === 'boss' ? 4.8 : 3.6) && z.slamCooldown <= 0) {
            z.aiState = 'windup';
            z.pendingAttack = 'slam';
            z.aiTotal = z.kind === 'boss' ? 0.75 : 0.68;
            z.aiTimer = z.aiTotal;
            z.slamCooldown = 5.4;
            this.spawnRingVfx(z.x, z.z, '#B45309', 0.4, z.kind === 'boss' ? 5.1 : 3.8, z.aiTotal);
          } else if (z.kind === 'runner' && dist >= 3.2 && dist <= 8.8 && z.pounceCooldown <= 0) {
            z.aiState = 'windup';
            z.pendingAttack = 'lunge';
            z.aiTotal = 0.4;
            z.aiTimer = 0.4;
            z.pounceCooldown = 3.6;
          } else if (dist <= z.radius + 1.45 && z.attackCooldown <= 0) {
            // Immediate close-contact bite if pressed right against player, otherwise crisp melee windup
            if (dist <= z.radius + 0.85) {
              this.damagePlayer(target, z.damage, z.kind === 'brute' || z.kind === 'boss');
              z.attackCooldown = z.kind === 'runner' ? 0.85 : 1.1;
            } else {
              z.aiState = 'windup';
              z.pendingAttack = 'melee';
              z.aiTotal = z.kind === 'runner' ? 0.28 : 0.38;
              z.aiTimer = z.aiTotal;
              z.attackCooldown = z.kind === 'runner' ? 0.85 : 1.15;
            }
          } else {
            const moveSpd = z.speed * (z.slowTimer > 0 ? 0.42 : 1);
            z.x += dirX * moveSpd * dt;
            z.z += dirZ * moveSpd * dt;
            z.rig.torso.rotation.y = Math.atan2(dirX, dirZ);

            z.walkPhase += dt * moveSpd * 2.1;
            const swing = Math.sin(z.walkPhase) * 0.55;
            z.rig.leftLeg.rotation.x = swing;
            z.rig.rightLeg.rotation.x = -swing;
            z.rig.leftArm.rotation.x = -0.25 + Math.sin(z.walkPhase + 0.5) * 0.28;
            z.rig.rightArm.rotation.x = -0.25 - Math.sin(z.walkPhase + 0.5) * 0.28;
          }
        }
      }

      if (z.rig.heartMesh) {
        const pulse = 1 + Math.sin(elapsed * 5.2 + z.id) ** 4 * 0.24;
        z.rig.heartMesh.scale.setScalar(pulse);
      }

      resolveEntityArenaCollisions(z, z.radius, this.obstacles, this.arenaHalfSize);
      z.rig.root.position.set(z.x, z.y, z.z);
    }

    // Occasional mutant link fusion when two zombies are damaged or close on higher waves
    if (this.zombies.length >= 6 && this.floor >= 2 && Math.random() < dt * 0.14) {
      const a = this.zombies[Math.floor(Math.random() * this.zombies.length)];
      if (a && a.kind !== 'boss' && a.fusionCount < 3) {
        const partner = this.zombies.find(
          (b) => b.id !== a.id && b.kind !== 'boss' && b.fusionCount === 1 && Math.hypot(b.x - a.x, b.z - a.z) < 2.2
        );
        if (partner) {
          partner.pendingDeath = true;
          a.fusionCount += 1;
          a.maxHp = Math.round(a.maxHp * 1.45);
          a.hp = Math.min(a.maxHp, a.hp + Math.round(partner.hp * 0.6));
          a.damage = Math.round(a.damage * 1.25);
          a.radius += 0.16;
          a.rig.torso.scale.setScalar(1 + (a.fusionCount - 1) * 0.22);
          attachMutationGraft(a.rig, a.fusionCount);
          this.spawnRingVfx(a.x, a.z, '#991B1B', 0.4, 2.2, 0.35);
          this.flushDeadZombies();
        }
      }
    }
  }

  private spawnZombieProjectile(z: ZombieEntity, target: PlayerEntity): void {
    const startY = z.y + (z.kind === 'boss' ? 2.1 : 1.4);
    const dx = target.x - z.x;
    const dy = target.y + 1.0 - startY;
    const dz = target.z - z.z;
    const len = Math.hypot(dx, dy, dz) || 1;
    const mesh = new THREE.Mesh(
      this.sphereGeo,
      new THREE.MeshBasicMaterial({ color: z.kind === 'boss' ? '#991B1B' : '#65A30D' })
    );
    mesh.scale.setScalar(0.2);
    mesh.position.set(z.x, startY, z.z);
    this.scene.add(mesh);
    this.projectiles.push({
      mesh,
      ownerSlot: -1,
      x: z.x,
      y: startY,
      z: z.z,
      dx: dx / len,
      dy: dy / len,
      dz: dz / len,
      speed: z.kind === 'boss' ? 19 : 15.5,
      gravity: 0,
      damage: z.damage,
      rangeLeft: 26,
      maxRange: 26,
      pierceLeft: 0,
      knockback: 2,
      radius: 0.28,
      explosionRadius: 0,
      chainCount: 0,
      burnDps: 0,
      slowFactor: 0,
      poisonDps: 0,
      hitIds: new Set(),
      isEnemy: true,
      element: z.kind === 'spitter' ? 'corrosive' : 'bleed',
      wasCrit: false,
    });
  }

  /**
   * Clean circle-circle separation between zombies and players so monsters never clip inside
   * a player's muzzle origin or camera, plus zombie-zombie crowd spacing.
   */
  private resolveActorSeparations(): void {
    const playerRadius = 0.56;
    for (const z of this.zombies) {
      for (const p of this.players) {
        if (p.downed) continue;
        const dx = z.x - p.x;
        const dz = z.z - p.z;
        const minDist = z.radius + playerRadius;
        const dist = Math.hypot(dx, dz);
        if (dist < minDist) {
          const nx = dist > 1e-4 ? dx / dist : 1;
          const nz = dist > 1e-4 ? dz / dist : 0;
          const push = minDist - dist;
          z.x += nx * push * 0.78;
          z.z += nz * push * 0.78;
          p.x -= nx * push * 0.22;
          p.z -= nz * push * 0.22;
        }
      }
    }

    for (let i = 0; i < this.zombies.length; i++) {
      const a = this.zombies[i];
      for (let j = i + 1; j < this.zombies.length; j++) {
        const b = this.zombies[j];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const minDist = (a.radius + b.radius) * 0.85;
        const dist = Math.hypot(dx, dz);
        if (dist < minDist) {
          const nx = dist > 1e-4 ? dx / dist : 1;
          const nz = dist > 1e-4 ? dz / dist : 0;
          const push = (minDist - dist) * 0.5;
          a.x -= nx * push;
          a.z -= nz * push;
          b.x += nx * push;
          b.z += nz * push;
        }
      }
    }
  }

  private destroyProp(prop: DestructibleProp, ownerSlot: number): void {
    prop.alive = false;
    this.arenaGroup.remove(prop.mesh);
    if (prop.kind === 'barrel') {
      soundFX.playExplosion();
      this.cameraShake = Math.max(this.cameraShake, 0.34);
      this.spawnRingVfx(prop.x, prop.z, '#B91C1C', 0.5, 5.4, 0.38);
      this.spawnParticles(prop.x, 0.8, prop.z, '#D97706', 14);
      const before = this.zombies.filter((z) => !z.pendingDeath).length;
      this.damageZombiesInRadius(prop.x, prop.z, 5.4, 155 * this.mods.damageMult, ownerSlot, 9.5, true);
      const after = this.zombies.filter((z) => !z.pendingDeath).length;
      if (before - after >= 6) {
        this.callbacks.onUnlockCharacter('jax_demolisher');
      }
      this.runBarrelsDetonated += 1;
      this.callbacks.onIncrementStat('barrels', 1);
      if (this.runBarrelsDetonated >= 3) {
        this.callbacks.onUnlockCharacter('brock_breacher');
      }
    } else if (prop.kind === 'crate') {
      this.callbacks.onIncrementStat('crates', 1);
      this.spawnParticles(prop.x, 0.6, prop.z, '#6B7280', 10);
      this.spawnPickup('ammo', prop.x, prop.z, 1);
      this.spawnPickup('core', prop.x + 0.35, prop.z, 3);
    } else if (prop.kind === 'duck') {
      this.callbacks.onUnlockCharacter('ripper_saw');
      this.spawnParticles(prop.x, 0.5, prop.z, '#D97706', 14);
      this.showBanner('Golden Mech-Duck Claimed · "Rusty" Buck Miller Unlocked', 2.6);
    }

    const owner = this.players.find((p) => p.slotIndex === ownerSlot);
    if (owner && owner.char.id === 'ripper_saw') {
      owner.passiveFireBuffTimer = 4.0;
      if (owner.loadout.primaryMagSize > 0) {
        owner.primaryAmmo = Math.min(owner.loadout.primaryMagSize, owner.primaryAmmo + 3);
      }
    }
  }

  private activateHazardInteractable(inter: InteractableProp, ownerSlot: number): void {
    if (inter.kind === 'steam_valve') {
      inter.activeTimer = 4.5;
      inter.cooldown = 10;
      soundFX.playExplosion();
      this.spawnRingVfx(inter.x, inter.z, '#94A3B8', 0.4, 4.5, 0.4);
      this.damageZombiesInRadius(inter.x + inter.dirX * 1.5, inter.z + inter.dirZ * 1.5, 4.6, 105 * this.mods.damageMult, ownerSlot, 5, false);
    } else if (inter.kind === 'electric_panel') {
      inter.activeTimer = 4.5;
      inter.cooldown = 10;
      soundFX.playPower();
      this.spawnRingVfx(inter.x + inter.dirX * 1.8, inter.z + inter.dirZ * 1.8, '#38BDF8', 0.4, 4.2, 0.35);
      this.damageZombiesInRadius(inter.x + inter.dirX * 1.8, inter.z + inter.dirZ * 1.8, 4.2, 115 * this.mods.damageMult, ownerSlot, 2, false);
    } else if (inter.kind === 'med_cabinet' && !inter.opened) {
      inter.opened = true;
      for (const p of this.players) {
        if (!p.downed) {
          p.hp = Math.min(p.maxHp, p.hp + 45);
          p.flasks = Math.min(p.maxFlasks, p.flasks + 1);
        }
      }
      soundFX.playPickup();
      this.showBanner('Emergency Med Cabinet · Squad Restored', 1.8);
    } else if (inter.kind === 'ammo_crate' && !inter.opened) {
      inter.opened = true;
      for (const p of this.players) {
        p.primaryAmmo = p.loadout.primaryMagSize;
        p.sidearmAmmo = p.loadout.sidearm.magSize;
        p.reloadTimer = 0;
      }
      soundFX.playReload();
      this.showBanner('Military Ammo Crate · All Weapons Resupplied', 1.8);
    } else if (inter.kind === 'secret_shrine' && !inter.opened && inter.secretId) {
      inter.opened = true;
      if (inter.secretId === 'crimson_vamp') {
        const p = this.players[0];
        if (p && !p.downed) p.hp = Math.max(10, p.hp - 25);
      }
      this.callbacks.onUnlockCharacter(inter.secretId);
      soundFX.playPower();
      this.spawnRingVfx(inter.x, inter.z, '#D97706', 0.4, 3.5, 0.45);
      this.showBanner(`Secret Discovered · ${inter.label}`, 2.6);
    }
  }

  private updateInteractablesAndShrine(dt: number): void {
    const local = this.players[0];
    const interactPressed = this.keys.has('KeyE');
    let prompt: string | null = null;

    if (local && !local.downed) {
      if (Math.hypot(local.x - this.worldStonePos.x, local.z - this.worldStonePos.z) < 3.2) {
        prompt =
          this.worldStoneCooldown <= 0
            ? 'World Stone · Press [E] to Rest & Refill Ammo'
            : 'World Stone Recharging';
        if (interactPressed && this.worldStoneCooldown <= 0) {
          this.worldStoneCooldown = 12;
          for (const p of this.players) {
            if (!p.downed) {
              p.hp = p.maxHp;
              p.flasks = p.maxFlasks;
              p.primaryAmmo = p.loadout.primaryMagSize;
              p.sidearmAmmo = p.loadout.sidearm.magSize;
              p.reloadTimer = 0;
            }
          }
          soundFX.playPickup();
          this.spawnRingVfx(this.worldStonePos.x, this.worldStonePos.z, '#991B1B', 0.5, 4.8, 0.5);
          this.showBanner('World Stone Restored Vitals & Ammo', 1.8);
        }
      }
    }

    for (const inter of this.interactables) {
      if (inter.cooldown > 0) inter.cooldown = Math.max(0, inter.cooldown - dt);
      if (inter.activeTimer > 0) inter.activeTimer = Math.max(0, inter.activeTimer - dt);

      if (!prompt && local && !local.downed) {
        const usable =
          ((inter.kind === 'steam_valve' || inter.kind === 'electric_panel') && inter.cooldown <= 0) ||
          ((inter.kind === 'med_cabinet' || inter.kind === 'ammo_crate' || inter.kind === 'secret_shrine') && !inter.opened);
        if (usable && Math.hypot(local.x - inter.x, local.z - inter.z) <= inter.radius) {
          prompt = `${inter.label} · Press [E]`;
          if (interactPressed) {
            this.activateHazardInteractable(inter, local.slotIndex);
          }
        }
      }
    }
    this.interactPrompt = prompt;
  }

  private spawnPickup(kind: PickupEntity['kind'], x: number, z: number, value: number): void {
    const color = kind === 'core' ? '#D97706' : kind === 'medkit' ? '#4B825E' : '#6488A3';
    const mesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(kind === 'core' ? 0.22 : 0.28, 0),
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.7,
        roughness: 0.4,
      })
    );
    mesh.position.set(x, 0.45, z);
    this.scene.add(mesh);
    this.pickups.push({ kind, x, z, value, age: 0, mesh });
  }

  private updatePickups(dt: number, elapsed: number): void {
    const pickupRadius = 2.4 * this.mods.pickupRadiusMult;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.age += dt;
      pk.mesh.rotation.y += dt * 2.2;
      pk.mesh.position.y = 0.42 + Math.sin(elapsed * 3.5 + i) * 0.08;

      let collectedBy: PlayerEntity | null = null;
      for (const p of this.players) {
        if (p.downed) continue;
        const d = Math.hypot(p.x - pk.x, p.z - pk.z);
        if (d < pickupRadius) {
          pk.x = THREE.MathUtils.lerp(pk.x, p.x, dt * 8);
          pk.z = THREE.MathUtils.lerp(pk.z, p.z, dt * 8);
          pk.mesh.position.x = pk.x;
          pk.mesh.position.z = pk.z;
          if (d < 1.05) {
            collectedBy = p;
            break;
          }
        }
      }

      if (collectedBy) {
        if (pk.kind === 'core') {
          this.runBioCores += pk.value;
          if (collectedBy.char.id === 'ripper_saw') collectedBy.passiveFireBuffTimer = 4.0;
        } else if (pk.kind === 'medkit') {
          collectedBy.hp = Math.min(collectedBy.maxHp, collectedBy.hp + pk.value);
        } else if (pk.kind === 'ammo') {
          collectedBy.primaryAmmo = collectedBy.loadout.primaryMagSize;
          collectedBy.sidearmAmmo = collectedBy.loadout.sidearm.magSize;
        }
        soundFX.playPickup();
        this.scene.remove(pk.mesh);
        pk.mesh.geometry.dispose();
        (pk.mesh.material as THREE.Material).dispose();
        this.pickups.splice(i, 1);
      }
    }
  }

  private spawnBloodBurst(x: number, y: number, z: number, fromX: number, fromZ: number, count: number): void {
    const dirX = x - fromX;
    const dirZ = z - fromZ;
    const len = Math.hypot(dirX, dirZ) || 1;
    const nx = dirX / len;
    const nz = dirZ / len;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? '#5C1111' : '#8A1919' });
      const mesh = new THREE.Mesh(this.boxGeo, mat);
      mesh.scale.setScalar(0.08 + Math.random() * 0.08);
      mesh.position.set(x, y, z);
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: nx * (2 + Math.random() * 4.5) + (Math.random() - 0.5) * 3.5,
        vy: 1.5 + Math.random() * 3.5,
        vz: nz * (2 + Math.random() * 4.5) + (Math.random() - 0.5) * 3.5,
        life: 0.36 + Math.random() * 0.25,
        maxLife: 0.6,
        gravity: 11,
      });
    }
  }

  private spawnParticles(x: number, y: number, z: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color });
      const mesh = new THREE.Mesh(this.boxGeo, mat);
      mesh.scale.setScalar(0.07 + Math.random() * 0.06);
      mesh.position.set(x, y, z);
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: (Math.random() - 0.5) * 5.5,
        vy: 1.4 + Math.random() * 3.5,
        vz: (Math.random() - 0.5) * 5.5,
        life: 0.28 + Math.random() * 0.22,
        maxLife: 0.5,
        gravity: 10,
      });
    }
  }

  private spawnRingVfx(x: number, z: number, color: string, startScale: number, endScale: number, maxAge: number): void {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.ringGeo, mat);
    mesh.position.set(x, 0.06, z);
    mesh.scale.setScalar(startScale);
    this.scene.add(mesh);
    this.rings.push({ mesh, age: 0, maxAge, startScale, endScale });
  }

  private spawnDecal(x: number, z: number, radius: number, isAcid: boolean): void {
    if (this.decals.length >= 26) {
      const old = this.decals.shift();
      if (old) {
        this.scene.remove(old);
        old.geometry.dispose();
        (old.material as THREE.Material).dispose();
      }
    }
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(radius * 2, radius * 2),
      new THREE.MeshBasicMaterial({
        map: isAcid ? this.texPack.acidDecalTex : this.texPack.bloodDecalTex,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = Math.random() * Math.PI * 2;
    mesh.position.set(x, 0.02 + this.decals.length * 0.0005, z);
    this.scene.add(mesh);
    this.decals.push(mesh);
  }

  private spawnDamagePopup(
    wx: number,
    wy: number,
    wz: number,
    amount: number,
    kind: HitPopupKind,
    element?: ElementKind,
    label?: string
  ): void {
    this.worldPopups.push({
      id: this.nextPopupId++,
      wx,
      wy,
      wz,
      amount,
      kind,
      element,
      label,
      age: 0,
      maxAge: 0.75,
    });
  }

  private updateVfxAndPopups(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.scene.remove(pt.mesh);
        (pt.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      pt.vy -= pt.gravity * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y = Math.max(0.04, pt.mesh.position.y + pt.vy * dt);
      pt.mesh.position.z += pt.vz * dt;
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const rg = this.rings[i];
      rg.age += dt;
      const t = rg.age / rg.maxAge;
      if (t >= 1) {
        this.scene.remove(rg.mesh);
        (rg.mesh.material as THREE.Material).dispose();
        this.rings.splice(i, 1);
        continue;
      }
      const s = THREE.MathUtils.lerp(rg.startScale, rg.endScale, t);
      rg.mesh.scale.setScalar(s);
      (rg.mesh.material as THREE.MeshBasicMaterial).opacity = 0.78 * (1 - t);
    }

    for (let i = this.worldPopups.length - 1; i >= 0; i--) {
      this.worldPopups[i].age += dt;
      this.worldPopups[i].wy += dt * 0.85;
      if (this.worldPopups[i].age >= this.worldPopups[i].maxAge) {
        this.worldPopups.splice(i, 1);
      }
    }
  }

  private updateOverShoulderCamera(dt: number): void {
    const p = this.players[0];
    if (!p) return;

    const targetFov = p.isAiming ? 40 : 56;
    if (Math.abs(this.currentFov - targetFov) > 0.1) {
      this.currentFov = THREE.MathUtils.damp(this.currentFov, targetFov, 12, dt);
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    const dist = p.isAiming ? 2.65 : 3.9;
    const height = p.isCrouching ? 1.4 : 1.78;
    const rightOffset = 0.72 * this.shoulderSide;

    const fwdX = Math.sin(this.camYaw) * Math.cos(this.camPitch);
    const fwdY = Math.sin(this.camPitch);
    const fwdZ = Math.cos(this.camYaw) * Math.cos(this.camPitch);
    const rightX = -Math.cos(this.camYaw);
    const rightZ = Math.sin(this.camYaw);

    const desiredX = p.x - fwdX * dist + rightX * rightOffset;
    const desiredY = Math.max(0.75, p.y + height - fwdY * dist);
    const desiredZ = p.z - fwdZ * dist + rightZ * rightOffset;

    this.camPos.x = THREE.MathUtils.damp(this.camPos.x, desiredX, 18, dt);
    this.camPos.y = THREE.MathUtils.damp(this.camPos.y, desiredY, 18, dt);
    this.camPos.z = THREE.MathUtils.damp(this.camPos.z, desiredZ, 18, dt);

    const lookX = p.x + fwdX * 14 + rightX * rightOffset * 0.4;
    const lookY = p.y + height + fwdY * 14;
    const lookZ = p.z + fwdZ * 14 + rightZ * rightOffset * 0.4;
    this.camTarget.set(lookX, lookY, lookZ);

    if (this.cameraShake > 0) {
      this.cameraShake = Math.max(0, this.cameraShake - dt * 1.4);
      _vec3.set(
        (Math.random() - 0.5) * this.cameraShake,
        (Math.random() - 0.5) * this.cameraShake,
        (Math.random() - 0.5) * this.cameraShake
      );
      this.camera.position.copy(this.camPos).add(_vec3);
    } else {
      this.camera.position.copy(this.camPos);
    }
    this.camera.lookAt(this.camTarget);

    // Follow lights & tactical flashlight
    this.keyLight.position.set(p.x + 16, 26, p.z + 12);
    this.keyLight.target.position.set(p.x, 0, p.z);
    this.keyLight.target.updateMatrixWorld();

    this.flashlight.intensity = p.flashlightOn ? 18 : 0;
    this.flashlight.position.set(p.x + rightX * 0.25, p.y + 1.45, p.z + rightZ * 0.25);
    this.flashlightTarget.position.set(p.x + fwdX * 16, p.y + 1.0 + fwdY * 12, p.z + fwdZ * 16);
    this.flashlightTarget.updateMatrixWorld();

    this.lanternLight.position.set(p.x, p.y + 2.0, p.z);
  }

  private updateCoopCamera(dt: number): void {
    if (this.players.length === 0) return;
    if (Math.abs(this.currentFov - 54) > 0.1) {
      this.currentFov = THREE.MathUtils.damp(this.currentFov, 54, 10, dt);
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    let sumX = 0;
    let sumZ = 0;
    let count = 0;
    const anyAlive = this.players.some((p) => !p.downed);

    for (const p of this.players) {
      if (p.downed && anyAlive) continue;
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minZ = Math.min(minZ, p.z);
      maxZ = Math.max(maxZ, p.z);
      sumX += p.x;
      sumZ += p.z;
      count++;
    }
    if (count === 0) return;

    const cx = sumX / count;
    const cz = sumZ / count;
    const span = Math.max(maxX - minX, maxZ - minZ);
    const zoom = THREE.MathUtils.clamp(span * 0.7, 0, 14);
    const desY = 10.5 + zoom * 0.65;
    const desZ = cz + 12.6 + zoom * 0.55;

    this.camTarget.x = THREE.MathUtils.damp(this.camTarget.x, cx, 7, dt);
    this.camTarget.y = 0.85;
    this.camTarget.z = THREE.MathUtils.damp(this.camTarget.z, cz, 7, dt);

    this.camPos.x = THREE.MathUtils.damp(this.camPos.x, cx, 7, dt);
    this.camPos.y = THREE.MathUtils.damp(this.camPos.y, desY, 5, dt);
    this.camPos.z = THREE.MathUtils.damp(this.camPos.z, desZ, 7, dt);

    if (this.cameraShake > 0) {
      this.cameraShake = Math.max(0, this.cameraShake - dt * 1.4);
      _vec3.set(
        (Math.random() - 0.5) * this.cameraShake,
        (Math.random() - 0.5) * this.cameraShake,
        (Math.random() - 0.5) * this.cameraShake
      );
      this.camera.position.copy(this.camPos).add(_vec3);
    } else {
      this.camera.position.copy(this.camPos);
    }
    this.camera.lookAt(this.camTarget);

    this.keyLight.position.set(cx + 16, 26, cz + 12);
    this.keyLight.target.position.set(cx, 0, cz);
    this.keyLight.target.updateMatrixWorld();

    this.flashlight.intensity = 12;
    this.flashlight.position.set(cx, 7.5, cz + 4);
    this.flashlightTarget.position.set(cx, 0, cz - 3);
    this.flashlightTarget.updateMatrixWorld();
    this.lanternLight.position.set(cx, 2.2, cz);
  }

  private emitHud(): void {
    const boss = this.zombies.find((z) => z.kind === 'boss' && !z.pendingDeath);
    const damagePopups: FloatingDamagePopup[] = [];
    for (const pop of this.worldPopups) {
      _projVec.set(pop.wx, pop.wy, pop.wz).project(this.camera);
      if (_projVec.z < 1) {
        damagePopups.push({
          id: pop.id,
          screenX: (_projVec.x * 0.5 + 0.5) * 100,
          screenY: (-_projVec.y * 0.5 + 0.5) * 100,
          amount: pop.amount,
          kind: pop.kind,
          element: pop.element,
          label: pop.label,
          age: pop.age,
        });
      }
    }

    const bossStatuses: Array<{ element: ElementKind; stacks: number; remaining: number }> = [];
    if (boss) {
      if (boss.burnTimer > 0) bossStatuses.push({ element: 'fire', stacks: 1, remaining: boss.burnTimer });
      if (boss.shockTimer > 0) bossStatuses.push({ element: 'electric', stacks: 1, remaining: boss.shockTimer });
      if (boss.bleedTimer > 0 && boss.bleedStacks > 0) bossStatuses.push({ element: 'bleed', stacks: boss.bleedStacks, remaining: boss.bleedTimer });
      if (boss.corrosiveTimer > 0) bossStatuses.push({ element: 'corrosive', stacks: 1, remaining: boss.corrosiveTimer });
      if (boss.frostTimer > 0 && boss.frostStacks > 0) bossStatuses.push({ element: 'frost', stacks: boss.frostStacks, remaining: boss.frostTimer });
    }

    const lead = this.players[0];
    const gateDistanceM = lead
      ? Math.max(0, Math.round(Math.hypot(this.portalPos.x - lead.x, this.portalPos.z - lead.z)))
      : 0;
    const objectiveText = this.extractionOpen
      ? 'Boss Dead · Enter North Gate to Next Section'
      : boss
      ? `Defeat ${getBossNameForFloor(this.floor)}`
      : `Follow Highway North to Boss Gate (${gateDistanceM}m)`;

    const blips: RadarBlip[] = [];
    for (const lm of this.radarLandmarks) {
      blips.push({ x: lm.x, z: lm.z, kind: lm.kind });
    }
    for (const pl of this.players) {
      if (pl.slotIndex !== 0 && !pl.downed) {
        blips.push({ x: pl.x, z: pl.z, kind: 'ally' });
      }
    }
    for (const z of this.zombies) {
      if (!z.pendingDeath) {
        blips.push({ x: z.x, z: z.z, kind: z.kind === 'boss' ? 'boss' : 'zombie' });
      }
    }
    blips.push({ x: this.portalPos.x, z: this.portalPos.z, kind: 'gate' });

    const activeCutsceneBeat =
      this.phase === 'cutscene' ? this.cutsceneBeats[this.cutsceneBeatIndex] ?? null : null;

    this.callbacks.onHudUpdate({
      phase: this.phase,
      floor: this.floor,
      wave: this.wave,
      totalWavesInFloor: this.totalWavesInFloor,
      biome: this.currentBiome,
      enemiesRemaining: this.zombies.length + this.waveSpawnRemaining,
      extractionOpen: this.extractionOpen,
      runBioCores: this.runBioCores,
      totalKills: this.totalKills,
      elapsedSeconds: this.elapsedSeconds,
      isOverShoulder: this.isOverShoulderActive(),
      shoulderSide: this.shoulderSide,
      pointerLocked: this.pointerLocked,
      hitMarker: this.hitMarker,
      crosshairSpread: this.crosshairSpread,
      damagePopups,
      boss: boss
        ? {
            name: getBossNameForFloor(this.floor),
            hp: Math.max(0, Math.ceil(boss.hp)),
            maxHp: boss.maxHp,
            statuses: bossStatuses,
          }
        : null,
      players: this.players.map((p) => {
        const isPrimary = p.activeSlot === 'primary';
        const pEl = getWeaponElement(p.char.weapon, p.char.id);
        const sEl = p.loadout.sidearm.element;
        const maxAmmo = isPrimary ? p.loadout.primaryMagSize : p.loadout.sidearm.magSize;
        const ammo = isPrimary ? p.primaryAmmo : p.sidearmAmmo;
        let passiveLabel: string | null = null;
        if (p.char.id === 'kael_deadeye' && p.isAiming) passiveLabel = 'Steady Breath Active';
        else if (p.char.id === 'soren_pyro' && p.passiveSustainedFire > 0.15)
          passiveLabel = `Tracer +${Math.round(p.passiveSustainedFire * 25)}% ROF`;
        else if (p.char.id === 'kuro_ronin' && p.passiveMeleeStacks > 0)
          passiveLabel = `Iaido Flow x${p.passiveMeleeStacks}`;
        else if (p.char.id === 'omega_sniper' && p.passiveOverkillReady) passiveLabel = 'Overkill Primed';

        return {
          slotIndex: p.slotIndex,
          characterId: p.char.id,
          name: p.char.name,
          title: p.char.title,
          archetype: p.char.archetype,
          accentColor: p.char.visuals.accentColor,
          passiveName: p.char.passiveName,
          passiveDesc: p.char.passiveDesc,
          passiveActiveLabel: passiveLabel,
          hp: Math.ceil(p.hp),
          maxHp: p.maxHp,
          stamina: Math.round(p.stamina),
          maxStamina: p.maxStamina,
          flasks: p.flasks,
          maxFlasks: p.maxFlasks,
          isGuarding: p.isGuarding,
          isAiming: p.isAiming,
          isSprinting: p.isSprinting,
          isCrouching: p.isCrouching,
          flashlightOn: p.flashlightOn,
          activeSlot: p.activeSlot,
          activeWeaponName: isPrimary ? p.char.weapon.name : p.loadout.sidearm.name,
          primarySpec: {
            name: p.char.weapon.name,
            caliber: p.char.weapon.caliber,
            damage: Math.round(p.char.weapon.damage * this.mods.damageMult),
            fireRate: Number((p.char.weapon.fireRate * this.mods.fireRateMult).toFixed(1)),
            magSize: p.loadout.primaryMagSize,
            reloadTime: p.loadout.primaryReloadTime,
            pierce: p.char.weapon.pierce + this.mods.pierceBonus,
            knockback: p.char.weapon.knockback,
            range: p.char.weapon.range,
            firingMode: p.char.weapon.meleeArc ? 'Melee' : 'Ballistic',
            ammo: p.primaryAmmo,
            element: pEl,
          },
          sidearmSpec: {
            name: p.loadout.sidearm.name,
            caliber: 'Tactical Sidearm',
            damage: Math.round(p.loadout.sidearm.damage * this.mods.damageMult),
            fireRate: Number((p.loadout.sidearm.fireRate * this.mods.fireRateMult).toFixed(1)),
            magSize: p.loadout.sidearm.magSize,
            reloadTime: p.loadout.sidearm.reloadTime,
            pierce: this.mods.pierceBonus,
            knockback: p.loadout.sidearm.knockback,
            range: p.loadout.sidearm.range,
            firingMode: 'Semi-Auto',
            ammo: p.sidearmAmmo,
            element: sEl,
          },
          ammo,
          maxAmmo,
          isReloading: p.reloadTimer > 0,
          reloadProgress: p.reloadTimer > 0 ? 1 - p.reloadTimer / Math.max(0.01, p.reloadTotal) : 0,
          modCharge: Math.round(p.modCharge),
          modName: p.loadout.mod.name,
          modDesc: p.loadout.mod.description,
          modColor: p.loadout.mod.color,
          modElement: p.loadout.mod.element,
          activeElement: isPrimary ? pEl : sEl,
          powerName: p.char.power.name,
          powerDesc: p.char.power.description,
          powerCooldownRemaining: p.powerCooldown,
          powerCooldownTotal: p.char.power.cooldown * this.mods.cooldownMult,
          dashCooldownRemaining: p.dashCooldown,
          dashCooldownTotal: 0.85 * this.mods.dashCooldownMult,
          kills: p.kills,
          damageDealt: p.damageDealt,
          downed: p.downed,
          reviveProgress: p.reviveProgress,
          inputScheme: p.inputScheme,
          weightTier: p.loadout.weightTier,
        };
      }),
      draftOptions: this.draftOptions,
      activeRelics: this.activeRelics,
      bannerText: this.bannerText,
      interactPrompt: this.interactPrompt,
      cutscene:
        activeCutsceneBeat !== null
          ? {
              title: this.cutsceneTitle,
              beatIndex: this.cutsceneBeatIndex,
              totalBeats: this.cutsceneBeats.length,
              beat: activeCutsceneBeat,
            }
          : null,
      radar: lead
        ? {
            worldHalfSize: this.arenaHalfSize,
            playerX: lead.x,
            playerZ: lead.z,
            playerYaw: lead.aimAngle,
            gateX: this.portalPos.x,
            gateZ: this.portalPos.z,
            gateDistanceM,
            objectiveText,
            blips,
          }
        : null,
      horrorBloodFlash: this.horrorBloodFlash,
      horrorBlackout: this.horrorBlackout,
      squadModSummary: {
        damagePct: Math.round((this.mods.damageMult - 1) * 100),
        fireRatePct: Math.round((this.mods.fireRateMult - 1) * 100),
        moveSpeedPct: Math.round((this.mods.moveSpeedMult - 1) * 100),
        critPct: Math.round(this.mods.critBonus * 100),
        cooldownPct: Math.round((1 - this.mods.cooldownMult) * 100),
        lifestealFlat: this.mods.lifesteal,
      },
    });
  }

  private handleResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    this.keys.add(e.code);
    if (this.phase === 'cutscene') {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        this.advanceCutscene();
      } else if (e.code === 'Escape') {
        e.preventDefault();
        this.skipCutscene();
      }
      return;
    }
    if (this.phase === 'playing') {
      if (e.code === 'Escape') {
        this.pauseGame();
      } else if (e.code === 'Tab') {
        e.preventDefault();
        this.shoulderSide = this.shoulderSide === 1 ? -1 : 1;
      } else if (e.code === 'KeyT') {
        const p = this.players[0];
        if (p) p.flashlightOn = !p.flashlightOn;
      }
    } else if (this.phase === 'paused' && e.code === 'Escape') {
      this.resumeGame();
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private handleMouseDown = (e: MouseEvent) => {
    if (this.phase !== 'playing') return;
    if (this.isOverShoulderActive() && document.pointerLockElement !== this.renderer.domElement) {
      this.renderer.domElement.requestPointerLock?.();
    }
    if (e.button === 0) this.mouseDownLeft = true;
    if (e.button === 2) this.mouseDownRight = true;
  };

  private handleMouseUp = (e: MouseEvent) => {
    if (e.button === 0) this.mouseDownLeft = false;
    if (e.button === 2) this.mouseDownRight = false;
  };

  private handleMouseMove = (e: MouseEvent) => {
    if (this.phase !== 'playing') return;
    if (document.pointerLockElement === this.renderer.domElement) {
      const sens = this.players[0]?.isAiming ? 0.0014 : 0.0022;
      this.camYaw -= e.movementX * sens;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch - e.movementY * sens, -0.78, 0.45);
    } else {
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.mouseNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.mouseNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    }
  };

  private handlePointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitHud();
  };

  private handleWindowBlur = () => {
    this.keys.clear();
    this.mouseDownLeft = false;
    this.mouseDownRight = false;
  };

  private handleContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('blur', this.handleWindowBlur);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    const dom = this.renderer.domElement;
    dom.addEventListener('mousedown', this.handleMouseDown);
    dom.addEventListener('contextmenu', this.handleContextMenu);
    dom.addEventListener('webglcontextlost', this.handleContextLost);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);

    const dom = this.renderer.domElement;
    dom.removeEventListener('mousedown', this.handleMouseDown);
    dom.removeEventListener('contextmenu', this.handleContextMenu);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);

    this.clearCombatEntities();
    this.texPack.dispose();
    this.sphereGeo.dispose();
    this.tracerGeo.dispose();
    this.boxGeo.dispose();
    this.ringGeo.dispose();
    if (this.envTex) this.envTex.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
