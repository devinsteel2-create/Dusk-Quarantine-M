export type ElementKind = 'physical' | 'fire' | 'electric' | 'bleed' | 'corrosive' | 'frost';

export type ArchetypeKind = 'Vanguard' | 'Marksman' | 'Technomancer' | 'Bio-Alchemist';

export type UnlockTier = 'Starter' | 'Secret' | 'Hard Secret' | 'Apex Secret';

export type InputScheme =
  | 'p1_kb_mouse'
  | 'p2_kb_arrows'
  | 'gamepad_0'
  | 'gamepad_1'
  | 'gamepad_2'
  | 'gamepad_3';

export type GamePhase = 'title' | 'cutscene' | 'playing' | 'paused' | 'relic_draft' | 'gameover';

export type CutsceneShot =
  | 'hero_closeup'
  | 'squad_wide'
  | 'over_shoulder_comms'
  | 'boss_low_angle'
  | 'gate_reveal';

export interface CutsceneBeat {
  speaker: string;
  role: string;
  text: string;
  shot: CutsceneShot;
  accentColor?: string;
}

export interface CutsceneHudState {
  title: string;
  beatIndex: number;
  totalBeats: number;
  beat: CutsceneBeat;
}

export interface RadarBlip {
  x: number;
  z: number;
  kind: 'zombie' | 'boss' | 'gate' | 'shrine' | 'supply' | 'ally';
}

export interface RadarHudState {
  worldHalfSize: number;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  gateX: number;
  gateZ: number;
  gateDistanceM: number;
  objectiveText: string;
  blips: RadarBlip[];
}

export type ZombieKind = 'shambler' | 'runner' | 'spitter' | 'brute' | 'boss';

export type HitPopupKind = 'normal' | 'crit' | 'weakspot' | 'proc' | 'evade' | 'blocked' | 'player_hit';

export interface WeaponSpec {
  id: string;
  name: string;
  caliber: string;
  gunVisual: string;
  damage: number;
  fireRate: number;
  projectileSpeed: number;
  projectilesPerShot: number;
  spreadRad: number;
  range: number;
  pierce: number;
  knockback: number;
  projectileColor: string;
  projectileSize: number;
  meleeArc?: boolean;
  explosionRadius?: number;
  burnDps?: number;
  slowFactor?: number;
  poisonDps?: number;
  chainCount?: number;
  boomerang?: boolean;
}

export interface PowerSpec {
  id: string;
  name: string;
  description: string;
  cooldown: number;
  color: string;
}

export interface SurvivorVisuals {
  armorColor: string;
  secondaryColor: string;
  accentColor: string;
  visorColor: string;
  skinTone: string;
  hairColor: string;
  hairStyle: string;
  outfitStyle: string;
  facialHair: string;
  hasCape?: boolean;
  scale: number;
}

export interface SurvivorDef {
  id: string;
  index: number;
  name: string;
  title: string;
  archetype: ArchetypeKind;
  unlockTier: UnlockTier;
  unlockHint: string;
  unlockRequirementLabel: string;
  bio: string;
  backstory?: string;
  maxHp: number;
  moveSpeed: number;
  critChance: number;
  passiveName: string;
  passiveDesc: string;
  weapon: WeaponSpec;
  power: PowerSpec;
  visuals: SurvivorVisuals;
}

export interface SidearmSpec {
  id: string;
  name: string;
  damage: number;
  fireRate: number;
  projectileSpeed: number;
  projectilesPerShot: number;
  spreadRad: number;
  range: number;
  knockback: number;
  magSize: number;
  reloadTime: number;
  projectileColor: string;
  projectileSize: number;
  element: ElementKind;
}

export interface WeaponModSpec {
  id: string;
  name: string;
  description: string;
  color: string;
  element: ElementKind;
}

export interface CharacterLoadout {
  primaryMagSize: number;
  primaryReloadTime: number;
  sidearm: SidearmSpec;
  mod: WeaponModSpec;
  weightTier: 'Light' | 'Medium' | 'Heavy' | 'Ultra-Heavy';
}

export interface BiomeDef {
  id: string;
  name: string;
  subtitle: string;
  groundBase: string;
  groundAccent: string;
  fogColor: string;
  skyTop: string;
  keyLightColor: string;
  hemiSkyColor: string;
  hemiGroundColor: string;
  propColor: string;
  accentGlow: string;
}

export interface RelicDef {
  id: string;
  name: string;
  category: 'Offense' | 'Survival' | 'Tech' | 'Alchemical';
  description: string;
  accentColor: string;
  element?: ElementKind;
  apply: {
    damageMult?: number;
    fireRateMult?: number;
    extraProjectile?: number;
    pierceBonus?: number;
    critBonus?: number;
    explosionBonus?: number;
    maxHpBonus?: number;
    lifesteal?: number;
    moveSpeedMult?: number;
    cooldownMult?: number;
    dashCooldownMult?: number;
    pickupRadiusMult?: number;
    grantElement?: ElementKind;
  };
}

export interface SquadSlotConfig {
  slotIndex: number;
  label: string;
  active: boolean;
  characterId: string;
  inputScheme: InputScheme;
  autoAim: boolean;
}

export interface FloatingDamagePopup {
  id: number;
  screenX: number;
  screenY: number;
  amount: number;
  kind: HitPopupKind;
  element?: ElementKind;
  label?: string;
  age: number;
}

export interface WeaponHudSpec {
  name: string;
  caliber: string;
  damage: number;
  fireRate: number;
  magSize: number;
  reloadTime: number;
  pierce: number;
  knockback: number;
  range: number;
  firingMode: string;
  ammo: number;
  element: ElementKind;
}

export interface PlayerHudState {
  slotIndex: number;
  characterId: string;
  name: string;
  title: string;
  archetype: ArchetypeKind;
  accentColor: string;
  passiveName: string;
  passiveDesc: string;
  passiveActiveLabel: string | null;
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  flasks: number;
  maxFlasks: number;
  isGuarding: boolean;
  isAiming: boolean;
  isSprinting: boolean;
  isCrouching: boolean;
  flashlightOn: boolean;
  activeSlot: 'primary' | 'sidearm';
  activeWeaponName: string;
  primarySpec: WeaponHudSpec;
  sidearmSpec: WeaponHudSpec;
  ammo: number;
  maxAmmo: number;
  isReloading: boolean;
  reloadProgress: number;
  modCharge: number;
  modName: string;
  modDesc: string;
  modColor: string;
  modElement: ElementKind;
  activeElement: ElementKind;
  powerName: string;
  powerDesc: string;
  powerCooldownRemaining: number;
  powerCooldownTotal: number;
  dashCooldownRemaining: number;
  dashCooldownTotal: number;
  kills: number;
  damageDealt: number;
  downed: boolean;
  reviveProgress: number;
  inputScheme: InputScheme;
  weightTier: string;
}

export interface BossHudState {
  name: string;
  hp: number;
  maxHp: number;
  statuses: Array<{ element: ElementKind; stacks: number; remaining: number }>;
}

export interface HudSnapshot {
  phase: GamePhase;
  floor: number;
  wave: number;
  totalWavesInFloor: number;
  biome: BiomeDef;
  enemiesRemaining: number;
  extractionOpen: boolean;
  runBioCores: number;
  totalKills: number;
  elapsedSeconds: number;
  isOverShoulder: boolean;
  shoulderSide: 1 | -1;
  pointerLocked: boolean;
  hitMarker: 'none' | 'hit' | 'weakspot' | 'kill';
  crosshairSpread: number;
  damagePopups: FloatingDamagePopup[];
  boss: BossHudState | null;
  players: PlayerHudState[];
  draftOptions: RelicDef[];
  activeRelics: RelicDef[];
  bannerText: string | null;
  interactPrompt: string | null;
  cutscene: CutsceneHudState | null;
  radar: RadarHudState | null;
  horrorBloodFlash: number;
  horrorBlackout: number;
  squadModSummary: {
    damagePct: number;
    fireRatePct: number;
    moveSpeedPct: number;
    critPct: number;
    cooldownPct: number;
    lifestealFlat: number;
  };
}

export interface SaveData {
  bioCores: number;
  unlockedCharacterIds: string[];
  sandboxUnlockAll: boolean;
  bestFloor: number;
  bestKills: number;
  totalRuns: number;
  lifetimeKills: number;
  lifetimeBarrels: number;
  lifetimeCrates: number;
  lifetimePyroKills: number;
}
