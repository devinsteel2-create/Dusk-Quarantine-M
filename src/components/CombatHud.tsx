import React from 'react';
import { Pause, Volume2, VolumeX } from 'lucide-react';
import { ELEMENT_META } from '../game/data';
import type { FloatingDamagePopup, HudSnapshot } from '../game/types';

interface CombatHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onRequestLock: () => void;
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function popupStyle(pop: FloatingDamagePopup): { text: string; colorClass: string } {
  if (pop.kind === 'player_hit') {
    return { text: `-${pop.amount}`, colorClass: 'text-red-400 font-bold text-base' };
  }
  if (pop.kind === 'evade') {
    return { text: pop.label ?? 'EVADED', colorClass: 'text-sky-300 font-bold text-xs tracking-wider' };
  }
  if (pop.kind === 'blocked') {
    return {
      text: `${pop.label ?? 'BLOCKED'} -${pop.amount}`,
      colorClass: 'text-amber-300 font-bold text-xs tracking-wider',
    };
  }
  if (pop.kind === 'proc') {
    return {
      text: pop.amount > 0 ? `${pop.label} ${pop.amount}` : pop.label ?? 'PROC',
      colorClass: 'text-amber-200 font-bold text-xs tracking-wide',
    };
  }
  if (pop.kind === 'weakspot') {
    return { text: `${pop.amount}!`, colorClass: 'text-[#F59E0B] font-bold text-lg' };
  }
  if (pop.kind === 'crit') {
    return { text: `${pop.amount}`, colorClass: 'text-[#FBBF24] font-bold text-base' };
  }
  return { text: `${pop.amount}`, colorClass: 'text-[#E6E0D6] font-semibold text-sm' };
}

export const CombatHud: React.FC<CombatHudProps> = ({
  hud,
  muted,
  onToggleMute,
  onPause,
  onRequestLock,
}) => {
  const primary = hud.players[0];

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* Player Damage Blood Vignette */}
      {hud.horrorBloodFlash > 0.01 && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            opacity: hud.horrorBloodFlash * 0.65,
            background:
              'radial-gradient(circle at center, transparent 48%, rgba(127, 29, 29, 0.85) 100%)',
          }}
        />
      )}

      {/* World-Projected Floating Damage Numbers */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        {hud.damagePopups.map((pop) => {
          if (pop.screenX < 2 || pop.screenX > 98 || pop.screenY < 4 || pop.screenY > 94) {
            return null;
          }
          const st = popupStyle(pop);
          return (
            <div
              key={pop.id}
              className={`absolute font-mono-num drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] animate-dmg-rise ${st.colorClass}`}
              style={{
                left: `${pop.screenX}%`,
                top: `${pop.screenY}%`,
              }}
            >
              {st.text}
            </div>
          );
        })}
      </div>

      {/* Over-the-Shoulder Reticle & Hit-Marker */}
      {hud.isOverShoulder && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
          <div className="relative w-10 h-10 flex items-center justify-center">
            <div className="w-1 h-1 bg-[#E6E0D6] rounded-full" />
            <span
              className="absolute w-2.5 h-[1.5px] bg-[#E6E0D6]/85"
              style={{ transform: `translateX(-${Math.round(hud.crosshairSpread)}px)` }}
            />
            <span
              className="absolute w-2.5 h-[1.5px] bg-[#E6E0D6]/85"
              style={{ transform: `translateX(${Math.round(hud.crosshairSpread)}px)` }}
            />
            <span
              className="absolute h-2.5 w-[1.5px] bg-[#E6E0D6]/85"
              style={{ transform: `translateY(-${Math.round(hud.crosshairSpread)}px)` }}
            />
            <span
              className="absolute h-2.5 w-[1.5px] bg-[#E6E0D6]/85"
              style={{ transform: `translateY(${Math.round(hud.crosshairSpread)}px)` }}
            />
            {hud.hitMarker !== 'none' && (
              <div
                className={`absolute w-5 h-5 ${
                  hud.hitMarker === 'kill'
                    ? 'text-red-500'
                    : hud.hitMarker === 'weakspot'
                    ? 'text-amber-400'
                    : 'text-[#E6E0D6]'
                }`}
              >
                <span className="absolute inset-0 rotate-45 border-t-2 border-b-2 border-current scale-50" />
                <span className="absolute inset-0 -rotate-45 border-t-2 border-b-2 border-current scale-50" />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Top Row: Open-World Tactical Radar & Sector Info (Left), Boss Bar (Center), Quick Actions (Right) */}
      <div className="flex items-start justify-between gap-4 p-4">
        <div className="flex items-start gap-3">
          {hud.radar && (
            <div className="tactical-plate p-1.5 shrink-0">
              <div className="relative w-28 h-28 bg-[#0A0C10] border border-[#B4A894]/15 overflow-hidden">
                {/* Highway & Crossroads Reference Lines */}
                <div className="absolute left-1/2 top-0 bottom-0 w-2 -translate-x-1/2 bg-[#23262D]" />
                <div className="absolute top-1/2 left-0 right-0 h-1.5 -translate-y-1/2 bg-[#23262D]" />
                <div className="absolute left-1/2 top-1 text-[9px] font-mono-num text-[#9B9386] -translate-x-1/2">
                  N
                </div>

                {/* Blips mapped from world coordinates [-half, +half] to [0%, 100%] */}
                {hud.radar.blips.map((b, idx) => {
                  const half = Math.max(1, hud.radar!.worldHalfSize);
                  const px = 50 + (b.x / half) * 46;
                  const py = 50 + (b.z / half) * 46;
                  if (px < 2 || px > 98 || py < 2 || py > 98) return null;
                  if (b.kind === 'gate') {
                    return (
                      <div
                        key={`g-${idx}`}
                        className={`absolute w-2.5 h-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 ${
                          hud.extractionOpen ? 'bg-emerald-400' : 'bg-[#D97706]'
                        }`}
                        style={{ left: `${px}%`, top: `${py}%` }}
                      />
                    );
                  }
                  if (b.kind === 'boss') {
                    return (
                      <div
                        key={`b-${idx}`}
                        className="absolute w-2.5 h-2.5 -translate-x-1/2 -translate-y-1/2 bg-red-500 rotate-45"
                        style={{ left: `${px}%`, top: `${py}%` }}
                      />
                    );
                  }
                  if (b.kind === 'shrine' || b.kind === 'supply') {
                    return (
                      <div
                        key={`l-${idx}`}
                        className="absolute w-1.5 h-1.5 -translate-x-1/2 -translate-y-1/2 bg-[#C29B6B]"
                        style={{ left: `${px}%`, top: `${py}%` }}
                      />
                    );
                  }
                  if (b.kind === 'ally') {
                    return (
                      <div
                        key={`a-${idx}`}
                        className="absolute w-1.5 h-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-sky-400"
                        style={{ left: `${px}%`, top: `${py}%` }}
                      />
                    );
                  }
                  return (
                    <div
                      key={`z-${idx}`}
                      className="absolute w-1 h-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-red-400/90"
                      style={{ left: `${px}%`, top: `${py}%` }}
                    />
                  );
                })}

                {/* Lead Player Marker */}
                <div
                  className="absolute w-2 h-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#E6E0D6] border border-[#090A0D]"
                  style={{
                    left: `${50 + (hud.radar.playerX / Math.max(1, hud.radar.worldHalfSize)) * 46}%`,
                    top: `${50 + (hud.radar.playerZ / Math.max(1, hud.radar.worldHalfSize)) * 46}%`,
                  }}
                />
              </div>
            </div>
          )}

          <div className="tactical-plate px-3.5 py-2.5 space-y-0.5 max-w-[270px]">
            <div className="font-display text-sm font-bold text-[#E6E0D6]">
              Sector 0{hud.floor} · {hud.biome.name}
            </div>
            <div className="text-[11px] text-[#E6E0D6] font-medium">
              {hud.radar?.objectiveText ?? `${hud.enemiesRemaining} Hostiles Nearby`}
            </div>
            <div className="text-[11px] text-[#D97706] font-mono-num">
              {formatClock(hud.elapsedSeconds)} · Kills {hud.totalKills} · Cores {hud.runBioCores}
            </div>
          </div>
        </div>

        {/* Boss HP Bar */}
        {hud.boss && (
          <div className="w-full max-w-[380px] tactical-plate px-4 py-2.5">
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-display font-bold text-[#E6E0D6]">{hud.boss.name}</span>
              <span className="font-mono-num text-[#C4BCB0]">
                {hud.boss.hp} / {hud.boss.maxHp}
              </span>
            </div>
            <div className="h-2 bg-[#1F1517] overflow-hidden">
              <div
                className="h-full bg-[#B91C1C] transition-all duration-100"
                style={{
                  width: `${Math.max(0, Math.min(100, (hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100))}%`,
                }}
              />
            </div>
          </div>
        )}

        <div className="flex items-center gap-2 pointer-events-auto">
          {hud.isOverShoulder && !hud.pointerLocked && (
            <button
              type="button"
              onClick={onRequestLock}
              className="px-3 py-1.5 tactical-plate text-xs font-medium text-[#D97706] hover:text-[#F5EFE6] cursor-pointer whitespace-nowrap"
            >
              Click to Aim Lock
            </button>
          )}
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="p-2 tactical-plate text-[#9B9386] hover:text-[#E6E0D6] cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onPause}
            aria-label="Pause game"
            className="p-2 tactical-plate text-[#9B9386] hover:text-[#E6E0D6] cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Center Banner / Interact Prompt */}
      <div className="fixed left-1/2 top-24 -translate-x-1/2 flex flex-col items-center gap-2 pointer-events-none">
        {hud.bannerText && (
          <div className="tactical-plate px-4 py-1.5 text-xs font-semibold text-[#E6E0D6]">
            {hud.bannerText}
          </div>
        )}
        {hud.interactPrompt && (
          <div className="tactical-plate px-3.5 py-1.5 text-xs font-medium text-[#D97706]">
            {hud.interactPrompt}
          </div>
        )}
      </div>

      {/* Bottom Corner HUDs */}
      {primary && (
        <div className="fixed bottom-4 left-4 right-4 flex items-end justify-between gap-4 pointer-events-none">
          {/* Player Vitals (and Co-op teammates stacked cleanly if >1) */}
          <div className="flex flex-col gap-2 max-w-[320px] w-full">
            {hud.players.map((pl) => {
              const hpPct = Math.max(0, Math.min(100, (pl.hp / Math.max(1, pl.maxHp)) * 100));
              const stamPct = Math.max(0, Math.min(100, (pl.stamina / Math.max(1, pl.maxStamina)) * 100));
              return (
                <div key={pl.slotIndex} className="tactical-plate px-3.5 py-2.5 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-display font-bold text-[#E6E0D6] truncate">
                      P{pl.slotIndex + 1} · {pl.name}
                    </span>
                    <span className="font-mono-num text-[#E6E0D6]">
                      {pl.downed ? 'DOWNED' : `${pl.hp}/${pl.maxHp}`}
                    </span>
                  </div>
                  <div className="h-2 bg-[#1A1618] overflow-hidden">
                    <div
                      className={`h-full transition-all duration-100 ${
                        pl.downed ? 'bg-red-900' : 'bg-[#B91C1C]'
                      }`}
                      style={{ width: `${hpPct}%` }}
                    />
                  </div>
                  <div className="h-1 bg-[#14171D] overflow-hidden">
                    <div
                      className="h-full bg-[#9CA3AF] transition-all duration-75"
                      style={{ width: `${stamPct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#9B9386] font-mono-num">
                    <span>
                      Flasks [H]: {pl.flasks}/{pl.maxFlasks}
                    </span>
                    <span>
                      {pl.isGuarding ? 'Guarding' : pl.passiveActiveLabel ?? pl.weightTier}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Primary Player Weapon & Skill Readout */}
          <div className="tactical-plate px-4 py-3 w-full max-w-[300px] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] text-[#9B9386]">
                  {primary.activeSlot === 'primary' ? 'Primary [Q]' : 'Sidearm [Q]'} ·{' '}
                  <span style={{ color: ELEMENT_META[primary.activeElement].color }}>
                    {ELEMENT_META[primary.activeElement].label}
                  </span>
                </div>
                <div className="font-display text-sm font-bold text-[#E6E0D6] truncate">
                  {primary.activeWeaponName}
                </div>
              </div>
              <div className="text-right font-mono-num">
                <div className="text-lg font-bold text-[#E6E0D6] leading-none">
                  {primary.maxAmmo > 0 ? `${primary.ammo}/${primary.maxAmmo}` : 'BLADE'}
                </div>
                {primary.isReloading && (
                  <div className="text-[10px] text-[#D97706] mt-0.5">
                    Reloading {Math.round(primary.reloadProgress * 100)}%
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#B4A894]/15 text-[11px]">
              <div className="tactical-inset px-2.5 py-1.5">
                <div className="text-[#9B9386]">Skill [G]</div>
                <div className="font-mono-num font-semibold text-[#E6E0D6] truncate">
                  {primary.powerCooldownRemaining > 0
                    ? `${primary.powerCooldownRemaining.toFixed(1)}s`
                    : primary.powerName}
                </div>
              </div>
              <div className="tactical-inset px-2.5 py-1.5">
                <div className="text-[#9B9386]">Mod [X]</div>
                <div className="font-mono-num font-semibold text-[#D97706]">
                  {primary.modCharge >= 100 ? 'READY' : `${primary.modCharge}%`}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
