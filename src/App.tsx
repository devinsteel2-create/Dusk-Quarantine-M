import { useCallback, useEffect, useRef, useState } from 'react';
import { CombatHud } from './components/CombatHud';
import { CutsceneOverlay } from './components/CutsceneOverlay';
import { GameOverModal, PauseModal, RelicDraftModal } from './components/Modals';
import { TitleBarracks } from './components/TitleBarracks';
import { soundFX } from './game/audio';
import { BIOMES, createDefaultSquad, loadSaveData, persistSaveData } from './game/data';
import { DeadsectorEngine } from './game/engine';
import type { HudSnapshot, RelicDef, SaveData, SquadSlotConfig } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  floor: 1,
  wave: 1,
  totalWavesInFloor: 3,
  biome: BIOMES[0],
  enemiesRemaining: 0,
  extractionOpen: false,
  runBioCores: 0,
  totalKills: 0,
  elapsedSeconds: 0,
  isOverShoulder: true,
  shoulderSide: 1,
  pointerLocked: false,
  hitMarker: 'none',
  crosshairSpread: 10,
  damagePopups: [],
  boss: null,
  players: [],
  draftOptions: [],
  activeRelics: [],
  bannerText: null,
  interactPrompt: null,
  cutscene: null,
  radar: null,
  horrorBloodFlash: 0,
  horrorBlackout: 0,
  squadModSummary: {
    damagePct: 0,
    fireRatePct: 0,
    moveSpeedPct: 0,
    critPct: 0,
    cooldownPct: 0,
    lifestealFlat: 0,
  },
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<DeadsectorEngine | null>(null);

  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const [squad, setSquad] = useState<SquadSlotConfig[]>(() => createDefaultSquad());
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState(false);

  const unlockCharacter = useCallback((charId: string) => {
    setSave((prev) => {
      if (prev.unlockedCharacterIds.includes(charId)) return prev;
      const next: SaveData = {
        ...prev,
        unlockedCharacterIds: [...prev.unlockedCharacterIds, charId],
      };
      persistSaveData(next);
      return next;
    });
  }, []);

  const incrementStat = useCallback((stat: 'kills' | 'barrels' | 'crates' | 'pyro', amount: number) => {
    setSave((prev) => {
      const next: SaveData = { ...prev };
      if (stat === 'kills') {
        next.lifetimeKills += amount;
        if (next.lifetimeKills >= 120 && !next.unlockedCharacterIds.includes('sylvie_hunter')) {
          next.unlockedCharacterIds = [...next.unlockedCharacterIds, 'sylvie_hunter'];
        }
      } else if (stat === 'barrels') {
        next.lifetimeBarrels += amount;
      } else if (stat === 'crates') {
        next.lifetimeCrates += amount;
        if (next.lifetimeCrates >= 6 && !next.unlockedCharacterIds.includes('vesper_toxin')) {
          next.unlockedCharacterIds = [...next.unlockedCharacterIds, 'vesper_toxin'];
        }
      } else if (stat === 'pyro') {
        next.lifetimePyroKills += amount;
        if (next.lifetimePyroKills >= 10 && !next.unlockedCharacterIds.includes('soren_pyro')) {
          next.unlockedCharacterIds = [...next.unlockedCharacterIds, 'soren_pyro'];
        }
      }
      persistSaveData(next);
      return next;
    });
  }, []);

  const handleRunEnd = useCallback((coresEarned: number, floorReached: number, totalKills: number) => {
    setSave((prev) => {
      const next: SaveData = {
        ...prev,
        bioCores: prev.bioCores + coresEarned,
        bestFloor: Math.max(prev.bestFloor, floorReached),
        bestKills: Math.max(prev.bestKills, totalKills),
        totalRuns: prev.totalRuns + 1,
      };
      persistSaveData(next);
      return next;
    });
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new DeadsectorEngine(
      container,
      {
        onHudUpdate: (snapshot) => setHud(snapshot),
        onUnlockCharacter: unlockCharacter,
        onIncrementStat: incrementStat,
        onRunEnd: handleRunEnd,
      },
      squad
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // Mount WebGL canvas once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundFX.setMuted(next);
  };

  const handleToggleSandbox = () => {
    setSave((prev) => {
      const next: SaveData = { ...prev, sandboxUnlockAll: !prev.sandboxUnlockAll };
      persistSaveData(next);
      return next;
    });
  };

  const handleUpdateSquad = (nextSquad: SquadSlotConfig[]) => {
    setSquad(nextSquad);
    engineRef.current?.setSquadConfig(nextSquad);
  };

  const handleDeploy = () => {
    engineRef.current?.startNewRun(squad);
  };

  const handleSelectRelic = (relic: RelicDef) => {
    engineRef.current?.selectRelic(relic);
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#090A0D]">
      {/* Dedicated WebGL Mount Container */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full" />

      {hud.phase === 'title' && (
        <TitleBarracks
          save={save}
          squad={squad}
          muted={muted}
          onToggleMute={handleToggleMute}
          onToggleSandbox={handleToggleSandbox}
          onUpdateSquad={handleUpdateSquad}
          onDeploy={handleDeploy}
        />
      )}

      {hud.phase === 'cutscene' && hud.cutscene && (
        <CutsceneOverlay
          cutscene={hud.cutscene}
          onAdvance={() => engineRef.current?.advanceCutscene()}
          onSkip={() => engineRef.current?.skipCutscene()}
        />
      )}

      {(hud.phase === 'playing' || hud.phase === 'paused' || hud.phase === 'relic_draft') && (
        <CombatHud
          hud={hud}
          muted={muted}
          onToggleMute={handleToggleMute}
          onPause={() => engineRef.current?.pauseGame()}
          onRequestLock={() => engineRef.current?.requestPointerLock()}
        />
      )}

      {hud.phase === 'relic_draft' && (
        <RelicDraftModal hud={hud} onSelect={handleSelectRelic} />
      )}

      {hud.phase === 'paused' && (
        <PauseModal
          hud={hud}
          onResume={() => engineRef.current?.resumeGame()}
          onSwapWeapon={(slot) => engineRef.current?.swapPlayerWeapon(slot)}
          onRestart={handleDeploy}
          onExit={() => engineRef.current?.exitToMenu()}
        />
      )}

      {hud.phase === 'gameover' && (
        <GameOverModal
          hud={hud}
          onRestart={handleDeploy}
          onExit={() => engineRef.current?.exitToMenu()}
        />
      )}
    </div>
  );
}
