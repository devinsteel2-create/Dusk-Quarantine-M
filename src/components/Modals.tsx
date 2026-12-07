import React from 'react';
import { ELEMENT_META } from '../game/data';
import type { HudSnapshot, RelicDef } from '../game/types';

interface RelicDraftModalProps {
  hud: HudSnapshot;
  onSelect: (relic: RelicDef) => void;
}

export const RelicDraftModal: React.FC<RelicDraftModalProps> = ({ hud, onSelect }) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#06070A]/85 p-4 pointer-events-auto">
      <div className="w-full max-w-[820px] tactical-plate p-6 space-y-5">
        <div className="flex items-center justify-between gap-4 border-b border-[#B4A894]/15 pb-3">
          <div>
            <div className="text-xs text-[#D97706] font-medium">
              Section 0{hud.floor} · {hud.biome.name} Cleared
            </div>
            <h2 className="font-display text-2xl font-bold text-[#E6E0D6]">
              Select Tactical Relic
            </h2>
          </div>
          <div className="text-xs font-mono-num text-[#9B9386]">
            Active Relics: {hud.activeRelics.length}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {hud.draftOptions.map((relic) => {
            const elColor = relic.element ? ELEMENT_META[relic.element].color : relic.accentColor;
            return (
              <button
                key={relic.id}
                type="button"
                onClick={() => onSelect(relic)}
                className="text-left p-4 tactical-plate-soft hover:border-[#D97706] transition-colors flex flex-col justify-between gap-3 cursor-pointer"
              >
                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium" style={{ color: elColor }}>
                    {relic.category}
                    {relic.element ? ` · ${ELEMENT_META[relic.element].label}` : ''}
                  </div>
                  <div className="font-display text-lg font-bold text-[#E6E0D6]">
                    {relic.name}
                  </div>
                  <p className="text-xs text-[#B5ADA0] leading-relaxed">{relic.description}</p>
                </div>
                <div className="pt-2 border-t border-[#B4A894]/10 text-xs font-semibold text-[#D97706]">
                  Equip Relic
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface PauseModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onSwapWeapon: (slotIndex: number) => void;
  onRestart: () => void;
  onExit: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  hud,
  onResume,
  onSwapWeapon,
  onRestart,
  onExit,
}) => {
  const p = hud.players[0];
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#06070A]/85 p-4 pointer-events-auto">
      <div className="w-full max-w-[640px] tactical-plate p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-[#B4A894]/15 pb-3">
          <div>
            <div className="text-xs text-[#9B9386]">
              {hud.biome.name} · Section 0{hud.floor}
            </div>
            <h2 className="font-display text-2xl font-bold text-[#E6E0D6]">Squad Paused</h2>
          </div>
          <div className="text-xs font-mono-num text-[#D97706]">
            Damage +{hud.squadModSummary.damagePct}% · ROF +{hud.squadModSummary.fireRatePct}%
          </div>
        </div>

        {p && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3 tactical-inset space-y-1">
              <div className="text-[#9B9386]">Primary</div>
              <div className="font-display text-base font-bold text-[#E6E0D6]">
                {p.primarySpec.name}
              </div>
              <div className="font-mono-num text-[#B5ADA0]">
                {p.primarySpec.damage} dmg · {p.primarySpec.fireRate}/s · Pierce {p.primarySpec.pierce}
              </div>
            </div>
            <div className="p-3 tactical-inset space-y-1">
              <div className="text-[#9B9386]">Sidearm</div>
              <div className="font-display text-base font-bold text-[#E6E0D6]">
                {p.sidearmSpec.name}
              </div>
              <div className="font-mono-num text-[#B5ADA0]">
                {p.sidearmSpec.damage} dmg · {p.sidearmSpec.fireRate}/s · Mag {p.sidearmSpec.magSize}
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#B4A894]/15">
          <div className="flex items-center gap-2">
            {p && (
              <button
                type="button"
                onClick={() => onSwapWeapon(p.slotIndex)}
                className="px-3.5 py-2 tactical-inset hover:border-[#B4A894]/40 text-xs font-medium text-[#E6E0D6] cursor-pointer"
              >
                Swap Weapon
              </button>
            )}
            <button
              type="button"
              onClick={onRestart}
              className="px-3.5 py-2 tactical-inset hover:border-[#B4A894]/40 text-xs font-medium text-[#E6E0D6] cursor-pointer"
            >
              Restart Run
            </button>
            <button
              type="button"
              onClick={onExit}
              className="px-3.5 py-2 tactical-inset hover:border-[#B4A894]/40 text-xs font-medium text-[#9B9386] hover:text-[#E6E0D6] cursor-pointer"
            >
              Return to Barracks
            </button>
          </div>
          <button
            type="button"
            onClick={onResume}
            className="px-5 py-2 bg-[#B91C1C] hover:bg-[#991B1B] text-[#F5EFE6] text-xs font-semibold cursor-pointer"
          >
            Resume
          </button>
        </div>
      </div>
    </div>
  );
};

interface GameOverModalProps {
  hud: HudSnapshot;
  onRestart: () => void;
  onExit: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({ hud, onRestart, onExit }) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#06070A]/88 p-4 pointer-events-auto">
      <div className="w-full max-w-[520px] tactical-plate p-6 space-y-5 text-center">
        <div>
          <div className="text-xs text-[#B91C1C] font-semibold">SQUAD OVERRUN</div>
          <h2 className="font-display text-3xl font-bold text-[#E6E0D6] mt-1">
            Quarantine Breach
          </h2>
          <p className="text-xs text-[#9B9386] mt-1">
            Fell in Section 0{hud.floor} · {hud.biome.name}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3 py-3 border-y border-[#B4A894]/15 font-mono-num">
          <div>
            <div className="text-[11px] text-[#9B9386]">Kills</div>
            <div className="text-xl font-bold text-[#E6E0D6]">{hud.totalKills}</div>
          </div>
          <div>
            <div className="text-[11px] text-[#9B9386]">Bio-Cores</div>
            <div className="text-xl font-bold text-[#D97706]">+{hud.runBioCores}</div>
          </div>
          <div>
            <div className="text-[11px] text-[#9B9386]">Relics</div>
            <div className="text-xl font-bold text-[#E6E0D6]">{hud.activeRelics.length}</div>
          </div>
        </div>

        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={onExit}
            className="px-4 py-2.5 tactical-inset hover:border-[#B4A894]/40 text-xs font-medium text-[#E6E0D6] cursor-pointer"
          >
            Return to Barracks
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="px-5 py-2.5 bg-[#B91C1C] hover:bg-[#991B1B] text-[#F5EFE6] text-xs font-semibold cursor-pointer"
          >
            Redeploy Squad
          </button>
        </div>
      </div>
    </div>
  );
};
