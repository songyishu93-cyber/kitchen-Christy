import React from 'react';
import { Play, RotateCcw, Home, BookOpen } from 'lucide-react';
import { CEFRLevel } from '../types/game';

interface Props {
  cefr: CEFRLevel;
  dayNumber: number;
  onChangeCefr: (level: CEFRLevel) => void;
  onResume: () => void;
  onRestart: () => void;
  onOpenRecipes: () => void;
  onQuitToMenu: () => void;
}

const LEVELS: CEFRLevel[] = ['A2', 'B1', 'B2', 'C1'];

export const PauseModal: React.FC<Props> = ({
  cefr,
  dayNumber,
  onChangeCefr,
  onResume,
  onRestart,
  onOpenRecipes,
  onQuitToMenu,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A0E09]/75 backdrop-blur-xs p-4">
      <div className="w-full max-w-md bg-[#FDFBF7] border-[3px] border-[#2C1810] rounded-3xl shadow-[0_10px_0_#2C1810] overflow-hidden">
        <div className="px-6 py-4 bg-[#F4E6CE] border-b-2 border-[#2C1810] text-center">
          <p className="text-xs font-bold uppercase tracking-wider text-[#92400E]">
            Day {dayNumber} · Level {cefr}
          </p>
          <h2 className="font-display text-2xl font-bold text-[#2C1810]">Kitchen Paused</h2>
        </div>

        <div className="p-6 space-y-5">
          <div>
            <span className="block text-xs font-bold text-[#7C2D12] mb-1">
              English Difficulty Level
            </span>
            <p className="text-[11px] text-[#5C3317] mb-2">
              Your selected level stays locked across days until you switch it here or on the title screen.
            </p>
            <div className="grid grid-cols-4 gap-2">
              {LEVELS.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => onChangeCefr(lvl)}
                  className={`py-2 rounded-xl font-display font-bold text-sm border-2 cursor-pointer ${
                    cefr === lvl
                      ? 'bg-amber-400 border-[#2C1810] text-[#2C1810] shadow-[0_2px_0_#2C1810]'
                      : 'bg-white border-[#2C1810]/25 text-[#5C3317] hover:border-[#2C1810]'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={onResume}
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-display font-bold border-2 border-[#2C1810] shadow-[0_3px_0_#2C1810] flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Resume Day {dayNumber} ({cefr})</span>
            </button>

            <button
              type="button"
              onClick={onOpenRecipes}
              className="w-full py-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-[#2C1810] font-bold text-sm border-2 border-[#2C1810] flex items-center justify-center gap-2 cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              <span>View Recipe Guide</span>
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onRestart}
                className="py-2.5 rounded-xl bg-white hover:bg-stone-100 text-[#2C1810] font-bold text-sm border-2 border-[#2C1810] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Restart Day</span>
              </button>
              <button
                type="button"
                onClick={onQuitToMenu}
                className="py-2.5 rounded-xl bg-white hover:bg-rose-50 text-rose-800 font-bold text-sm border-2 border-[#2C1810] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Home className="w-4 h-4" />
                <span>Change / Menu</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
