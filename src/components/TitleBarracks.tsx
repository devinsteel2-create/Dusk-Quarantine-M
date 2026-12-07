import React, { useMemo, useState } from 'react';
import { Check, Lock, Shield, Users, Volume2, VolumeX, Crosshair, Zap } from 'lucide-react';
import { ELEMENT_META, getCharacterLoadout, getWeaponElement, SURVIVORS } from '../game/data';
import type { ArchetypeKind, InputScheme, SaveData, SquadSlotConfig, SurvivorDef } from '../game/types';

interface TitleBarracksProps {
  save: SaveData;
  squad: SquadSlotConfig[];
  muted: boolean;
  onToggleMute: () => void;
  onToggleSandbox: () => void;
  onUpdateSquad: (next: SquadSlotConfig[]) => void;
  onDeploy: () => void;
}

const ARCHETYPE_FILTERS: Array<'All' | ArchetypeKind> = [
  'All',
  'Vanguard',
  'Marksman',
  'Technomancer',
  'Bio-Alchemist',
];

const INPUT_LABELS: Record<InputScheme, string> = {
  p1_kb_mouse: 'P1 Keyboard + Mouse',
  p2_kb_arrows: 'P2 Arrow Keys + ./Enter',
  gamepad_0: 'Gamepad 1',
  gamepad_1: 'Gamepad 2',
  gamepad_2: 'Gamepad 3',
  gamepad_3: 'Gamepad 4',
};

export const TitleBarracks: React.FC<TitleBarracksProps> = ({
  save,
  squad,
  muted,
  onToggleMute,
  onToggleSandbox,
  onUpdateSquad,
  onDeploy,
}) => {
  const [selectedSlot, setSelectedSlot] = useState(0);
  const [filter, setFilter] = useState<'All' | ArchetypeKind>('All');
  const [viewMode, setViewMode] = useState<'roster' | 'squad' | 'controls'>('roster');

  const activeSlot = squad[selectedSlot] ?? squad[0];
  const [inspectedId, setInspectedId] = useState<string>(activeSlot.characterId);

  const inspectedChar: SurvivorDef = useMemo(
    () => SURVIVORS.find((s) => s.id === inspectedId) ?? SURVIVORS[0],
    [inspectedId]
  );

  const isUnlocked = (char: SurvivorDef) =>
    save.sandboxUnlockAll ||
    char.unlockTier === 'Starter' ||
    save.unlockedCharacterIds.includes(char.id);

  const filteredSurvivors = useMemo(
    () => (filter === 'All' ? SURVIVORS : SURVIVORS.filter((s) => s.archetype === filter)),
    [filter]
  );

  const loadout = useMemo(() => getCharacterLoadout(inspectedChar), [inspectedChar]);
  const weaponElement = getWeaponElement(inspectedChar.weapon, inspectedChar.id);
  const elMeta = ELEMENT_META[weaponElement];
  const inspectedUnlocked = isUnlocked(inspectedChar);

  const handleSelectSurvivor = (char: SurvivorDef) => {
    setInspectedId(char.id);
    if (isUnlocked(char)) {
      const next = squad.map((slot) =>
        slot.slotIndex === selectedSlot ? { ...slot, characterId: char.id } : slot
      );
      onUpdateSquad(next);
    }
  };

  const toggleSlotActive = (slotIndex: number) => {
    if (slotIndex === 0) return;
    const next = squad.map((s) =>
      s.slotIndex === slotIndex ? { ...s, active: !s.active } : s
    );
    onUpdateSquad(next);
  };

  const changeSlotInput = (slotIndex: number, scheme: InputScheme) => {
    const next = squad.map((s) =>
      s.slotIndex === slotIndex ? { ...s, inputScheme: scheme } : s
    );
    onUpdateSquad(next);
  };

  const activeCount = squad.filter((s) => s.active).length;

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none">
      {/* Top 3-Zone Header Bar */}
      <header className="pointer-events-auto flex items-center justify-between gap-8 px-6 py-3.5 border-b border-[#B4A894]/15 bg-[#0B0D11]/90">
        <span className="font-display text-xl font-bold tracking-wider text-[#E6E0D6] whitespace-nowrap shrink-0">
          DEADSECTOR
        </span>

        <nav className="flex items-center gap-6 text-xs font-medium text-[#9B9386]">
          <button
            type="button"
            onClick={() => setViewMode('roster')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              viewMode === 'roster'
                ? 'border-[#D97706] text-[#E6E0D6]'
                : 'border-transparent hover:text-[#E6E0D6]'
            }`}
          >
            Survivors
          </button>
          <button
            type="button"
            onClick={() => setViewMode('squad')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              viewMode === 'squad'
                ? 'border-[#D97706] text-[#E6E0D6]'
                : 'border-transparent hover:text-[#E6E0D6]'
            }`}
          >
            Local Co-op ({activeCount})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('controls')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              viewMode === 'controls'
                ? 'border-[#D97706] text-[#E6E0D6]'
                : 'border-transparent hover:text-[#E6E0D6]'
            }`}
          >
            Controls
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="text-[#9B9386] hover:text-[#E6E0D6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </nav>

        <button
          type="button"
          onClick={onDeploy}
          className="px-5 py-2 bg-[#B91C1C] hover:bg-[#991B1B] text-[#F5EFE6] text-xs font-semibold tracking-wide transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Deploy {activeCount > 1 ? `Squad (${activeCount})` : 'Solo'}
        </button>
      </header>

      {/* Main Content Split leaving central 3D survivor showcase visible */}
      <div className="flex-1 min-h-0 flex items-stretch justify-between gap-4 p-4 sm:p-5">
        {/* Left Panel: Survivor Grid / Co-op Squad / Controls */}
        <aside className="pointer-events-auto w-full max-w-[440px] flex flex-col tactical-plate overflow-hidden">
          {viewMode === 'roster' && (
            <>
              <div className="px-4 py-3 border-b border-[#B4A894]/15 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-display text-sm font-bold text-[#E6E0D6]">
                    Survivor Barracks
                  </div>
                  <div className="text-[11px] text-[#9B9386] font-mono-num">
                    Sector Best: 0{save.bestFloor} · Kills: {save.lifetimeKills} · Cores: {save.bioCores}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onToggleSandbox}
                  className={`px-2.5 py-1 text-[11px] font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    save.sandboxUnlockAll
                      ? 'border-[#4B825E] bg-[#18261E] text-[#9AE6B4]'
                      : 'border-[#B4A894]/20 bg-[#101216] text-[#9B9386] hover:text-[#E6E0D6]'
                  }`}
                >
                  {save.sandboxUnlockAll ? 'All Unlocked' : 'Unlock All'}
                </button>
              </div>

              {/* Active Squad Slot Switcher */}
              <div className="px-4 py-2 border-b border-[#B4A894]/10 flex items-center justify-between gap-2 bg-[#0D0F13]">
                <div className="flex items-center gap-1">
                  {squad.map((slot) => (
                    <button
                      key={slot.slotIndex}
                      type="button"
                      onClick={() => {
                        setSelectedSlot(slot.slotIndex);
                        setInspectedId(slot.characterId);
                      }}
                      className={`px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        selectedSlot === slot.slotIndex
                          ? 'bg-[#D97706] text-[#090A0D] font-semibold'
                          : slot.active
                          ? 'text-[#E6E0D6] hover:bg-[#1B1E24]'
                          : 'text-[#6B655B] hover:text-[#9B9386]'
                      }`}
                    >
                      P{slot.slotIndex + 1}
                      {!slot.active && slot.slotIndex > 0 ? ' (Off)' : ''}
                    </button>
                  ))}
                </div>
                <span className="text-[11px] text-[#9B9386]">
                  Editing P{selectedSlot + 1}
                </span>
              </div>

              {/* Archetype Filter Bar */}
              <div className="px-3 py-2 border-b border-[#B4A894]/10 flex items-center gap-1 overflow-x-auto bg-[#0D0F13]">
                {ARCHETYPE_FILTERS.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFilter(cat)}
                    className={`px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      filter === cat
                        ? 'bg-[#252A33] text-[#E6E0D6] border border-[#B4A894]/25'
                        : 'text-[#9B9386] hover:text-[#E6E0D6]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {/* 20 Survivors List */}
              <div className="flex-1 overflow-y-auto p-3 grid grid-cols-2 gap-2">
                {filteredSurvivors.map((char) => {
                  const unlocked = isUnlocked(char);
                  const isSelected = char.id === inspectedChar.id;
                  const isEquipped = char.id === activeSlot.characterId;
                  return (
                    <button
                      key={char.id}
                      type="button"
                      onClick={() => handleSelectSurvivor(char)}
                      className={`text-left p-2.5 transition-colors flex flex-col gap-1 cursor-pointer ${
                        isSelected
                          ? 'tactical-plate-soft border-[#D97706]/70'
                          : 'tactical-inset hover:border-[#B4A894]/35'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="font-display text-xs font-bold text-[#E6E0D6] truncate">
                          {String(char.index).padStart(2, '0')}. {char.name}
                        </span>
                        {unlocked ? (
                          isEquipped ? (
                            <span className="text-[10px] font-semibold text-[#D97706] shrink-0">
                              Active
                            </span>
                          ) : (
                            <Check className="w-3.5 h-3.5 text-[#4B825E] shrink-0" />
                          )
                        ) : (
                          <Lock className="w-3.5 h-3.5 text-[#6B655B] shrink-0" />
                        )}
                      </div>
                      <div className="text-[11px] text-[#9B9386] truncate">
                        {char.title} · {char.unlockTier}
                      </div>
                      <div className="text-[11px] text-[#787168] truncate">
                        {unlocked ? char.weapon.name : 'Locked — Discover secret'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {viewMode === 'squad' && (
            <div className="p-4 flex-1 overflow-y-auto space-y-3">
              <div className="flex items-center gap-2 text-sm font-display font-bold text-[#E6E0D6]">
                <Users className="w-4 h-4 text-[#D97706]" />
                <span>Local Co-op Squad (1–4 Players)</span>
              </div>
              <p className="text-xs text-[#9B9386] leading-relaxed">
                Solo deployment runs in Over-the-Shoulder third-person view with pointer lock. Enabling 2 or more squad members switches to dynamic co-op framing.
              </p>
              <div className="space-y-2.5 pt-1">
                {squad.map((slot) => {
                  const sChar = SURVIVORS.find((c) => c.id === slot.characterId) ?? SURVIVORS[0];
                  return (
                    <div key={slot.slotIndex} className="p-3 tactical-inset space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-semibold text-[#E6E0D6]">
                            Player {slot.slotIndex + 1} · {sChar.name}
                          </div>
                          <div className="text-[11px] text-[#9B9386]">
                            {sChar.weapon.name}
                          </div>
                        </div>
                        {slot.slotIndex === 0 ? (
                          <span className="text-[11px] text-[#D97706] font-medium">Host</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => toggleSlotActive(slot.slotIndex)}
                            className={`px-3 py-1 text-xs font-medium border cursor-pointer ${
                              slot.active
                                ? 'border-[#4B825E] bg-[#18261E] text-[#9AE6B4]'
                                : 'border-[#B4A894]/20 text-[#9B9386]'
                            }`}
                          >
                            {slot.active ? 'Enabled' : 'Disabled'}
                          </button>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#B4A894]/10">
                        <span className="text-[11px] text-[#9B9386]">Input</span>
                        <select
                          value={slot.inputScheme}
                          onChange={(e) => changeSlotInput(slot.slotIndex, e.target.value as InputScheme)}
                          className="bg-[#13161B] border border-[#B4A894]/20 text-[#E6E0D6] text-xs px-2 py-1"
                        >
                          {(Object.keys(INPUT_LABELS) as InputScheme[]).map((k) => (
                            <option key={k} value={k}>
                              {INPUT_LABELS[k]}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {viewMode === 'controls' && (
            <div className="p-4 flex-1 overflow-y-auto space-y-3 text-xs">
              <div className="font-display text-sm font-bold text-[#E6E0D6]">
                Tactical Combat Controls
              </div>
              <div className="space-y-2 text-[#C4BCB0]">
                <div className="flex justify-between py-1 border-b border-[#B4A894]/10">
                  <span>Move / Sprint / Crouch</span>
                  <span className="font-mono-num text-[#E6E0D6]">WASD · Shift · Ctrl</span>
                </div>
                <div className="flex justify-between py-1 border-b border-[#B4A894]/10">
                  <span>Fire / Aim Down Sights</span>
                  <span className="font-mono-num text-[#E6E0D6]">Left / Right Mouse</span>
                </div>
                <div className="flex justify-between py-1 border-b border-[#B4A894]/10">
                  <span>Melee Combo / Dodge Roll</span>
                  <span className="font-mono-num text-[#E6E0D6]">V or F / Space</span>
                </div>
                <div className="flex justify-between py-1 border-b border-[#B4A894]/10">
                  <span>Guard / Tactical Power / Mod</span>
                  <span className="font-mono-num text-[#E6E0D6]">C / G / X</span>
                </div>
                <div className="flex justify-between py-1 border-b border-[#B4A894]/10">
                  <span>Reload / Swap Sidearm / Flask</span>
                  <span className="font-mono-num text-[#E6E0D6]">R / Q / H</span>
                </div>
                <div className="flex justify-between py-1 border-b border-[#B4A894]/10">
                  <span>Interact / Swap Shoulder / Light</span>
                  <span className="font-mono-num text-[#E6E0D6]">E / Tab / T</span>
                </div>
                <div className="flex justify-between py-1">
                  <span>P2 Co-op Keyboard</span>
                  <span className="font-mono-num text-[#E6E0D6]">Arrows · . / , / Enter</span>
                </div>
              </div>
            </div>
          )}
        </aside>

        {/* Right Panel: Selected Survivor Dossier */}
        <aside className="pointer-events-auto w-full max-w-[335px] self-end tactical-plate p-4 flex flex-col gap-3 max-h-[calc(100vh-6rem)] overflow-y-auto">
          <div>
            <div className="text-[11px] text-[#9B9386]">
              {inspectedChar.archetype} · {inspectedChar.unlockTier}
            </div>
            <h2 className="font-display text-xl font-bold text-[#E6E0D6] leading-tight mt-0.5">
              {inspectedChar.name}
            </h2>
            <div className="text-xs text-[#D97706] font-medium">{inspectedChar.title}</div>
            <p className="text-xs text-[#B5ADA0] leading-relaxed mt-1.5">
              {inspectedChar.bio}
            </p>
          </div>

          <div className="grid grid-cols-4 gap-2 py-2.5 border-y border-[#B4A894]/15 text-xs">
            <div>
              <div className="text-[10px] text-[#7D7569]">HP</div>
              <div className="font-mono-num font-bold text-[#E6E0D6]">{inspectedChar.maxHp}</div>
            </div>
            <div>
              <div className="text-[10px] text-[#7D7569]">Speed</div>
              <div className="font-mono-num font-bold text-[#E6E0D6]">
                {inspectedChar.moveSpeed.toFixed(1)}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#7D7569]">Crit</div>
              <div className="font-mono-num font-bold text-[#D97706]">
                {Math.round(inspectedChar.critChance * 100)}%
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#7D7569]">Class</div>
              <div className="font-mono-num font-bold text-[#E6E0D6]">
                {loadout.weightTier === 'Ultra-Heavy' ? 'Ultra' : loadout.weightTier}
              </div>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs font-semibold text-[#E6E0D6]">
              <span className="flex items-center gap-1.5">
                <Crosshair className="w-3.5 h-3.5 text-[#D97706]" />
                {inspectedChar.weapon.name}
              </span>
              <span className="text-[11px]" style={{ color: elMeta.color }}>
                {elMeta.label}
              </span>
            </div>
            <div className="text-xs font-mono-num text-[#9B9386]">
              {inspectedChar.weapon.damage} dmg × {inspectedChar.weapon.projectilesPerShot} ·{' '}
              {inspectedChar.weapon.fireRate.toFixed(1)}/s · {inspectedChar.weapon.caliber}
            </div>
            <div className="text-xs text-[#9B9386]">
              Sidearm: <strong className="text-[#E6E0D6]">{loadout.sidearm.name}</strong>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs font-semibold text-[#93C5FD]">
              <span className="flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5" />
                {inspectedChar.power.name}
              </span>
              <span className="font-mono-num text-[#9B9386]">{inspectedChar.power.cooldown}s</span>
            </div>
            <p className="text-xs text-[#B5ADA0] leading-relaxed">
              {inspectedChar.power.description}
            </p>
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#86EFAC]">
              <Shield className="w-3.5 h-3.5" />
              <span>{inspectedChar.passiveName}</span>
            </div>
            <p className="text-xs text-[#B5ADA0] leading-relaxed">
              {inspectedChar.passiveDesc}
            </p>
          </div>

          {!inspectedUnlocked && (
            <div className="p-2.5 tactical-inset text-xs text-[#D97706]">
              Unlock Clue: <span className="text-[#C4BCB0]">{inspectedChar.unlockHint}</span>
            </div>
          )}

          {inspectedUnlocked ? (
            <button
              type="button"
              onClick={onDeploy}
              className="w-full py-2.5 px-4 bg-[#B91C1C] hover:bg-[#991B1B] text-[#F5EFE6] text-xs font-semibold tracking-wide transition-colors cursor-pointer"
            >
              Deploy with {inspectedChar.name}
            </button>
          ) : (
            <div className="w-full py-2.5 px-4 tactical-inset text-center text-xs text-[#7D7569]">
              Locked — Complete secret or toggle Unlock All
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
