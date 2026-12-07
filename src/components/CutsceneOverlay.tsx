import React, { useEffect, useState } from 'react';
import { ChevronRight, FastForward } from 'lucide-react';
import type { CutsceneHudState } from '../game/types';

interface CutsceneOverlayProps {
  cutscene: CutsceneHudState;
  onAdvance: () => void;
  onSkip: () => void;
}

export const CutsceneOverlay: React.FC<CutsceneOverlayProps> = ({
  cutscene,
  onAdvance,
  onSkip,
}) => {
  const fullText = cutscene.beat.text;
  const [visibleChars, setVisibleChars] = useState(0);

  useEffect(() => {
    setVisibleChars(0);
    const id = window.setInterval(() => {
      setVisibleChars((prev) => {
        if (prev >= fullText.length) {
          window.clearInterval(id);
          return prev;
        }
        return prev + 2;
      });
    }, 18);
    return () => window.clearInterval(id);
  }, [cutscene.beatIndex, fullText]);

  const isTyping = visibleChars < fullText.length;
  const isLast = cutscene.beatIndex + 1 >= cutscene.totalBeats;

  const handleContinue = () => {
    if (isTyping) {
      setVisibleChars(fullText.length);
    } else {
      onAdvance();
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between pointer-events-auto select-none">
      {/* Top Cinema Letterbox Bar */}
      <div className="bg-[#07080B]/95 border-b border-[#B4A894]/15 px-6 py-4 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="font-display text-base font-bold text-[#E6E0D6] truncate">
            {cutscene.title}
          </div>
          <div className="text-xs text-[#9B9386] font-mono-num">
            Scene {cutscene.beatIndex + 1} of {cutscene.totalBeats}
          </div>
        </div>
        <button
          type="button"
          onClick={onSkip}
          className="px-3.5 py-2 tactical-plate text-xs font-medium text-[#C4BCB0] hover:text-[#E6E0D6] flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          <FastForward className="w-3.5 h-3.5" />
          <span>Skip Cutscene [Esc]</span>
        </button>
      </div>

      {/* Unobstructed 3D Cutscene Viewport Center */}
      <div className="flex-1 cursor-pointer" onClick={handleContinue} />

      {/* Bottom Cinema Letterbox Dialogue Bar */}
      <div
        onClick={handleContinue}
        className="bg-[#07080B]/95 border-t border-[#B4A894]/15 px-6 py-5 cursor-pointer"
      >
        <div className="max-w-4xl mx-auto flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span
                className="font-display text-base font-bold"
                style={{ color: cutscene.beat.accentColor ?? '#D97706' }}
              >
                {cutscene.beat.speaker}
              </span>
              <span aria-hidden="true" className="text-[#9B9386]">
                ·
              </span>
              <span className="text-[#9B9386]">{cutscene.beat.role}</span>
            </div>
            <p className="text-[15px] leading-relaxed text-[#E6E0D6] max-w-3xl">
              {fullText.slice(0, visibleChars)}
            </p>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleContinue();
            }}
            className="px-4 py-2.5 bg-[#D97706] hover:bg-[#EA8A1A] text-[#090A0D] text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
          >
            <span>{isTyping ? 'Reveal' : isLast ? 'Start Combat' : 'Continue'}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
