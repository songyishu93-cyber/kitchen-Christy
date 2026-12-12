import React from 'react';
import { Pause, Volume2, VolumeX, BookOpen, Flame, ClipboardList, Layers, Coins } from 'lucide-react';
import { CEFRLevel } from '../types/game';

interface Props {
  cefr: CEFRLevel;
  dayNumber: number;
  revenue: number;
  totalCoins: number;
  timeLeft: number;
  streak: number;
  ordersCompleted: number;
  muted: boolean;
  showQuickMenu: boolean;
  onToggleQuickMenu: () => void;
  onToggleMute: () => void;
  onOpenRecipes: () => void;
  onOpenLedger: () => void;
  onPause: () => void;
}

export const GameHud: React.FC<Props> = ({
  cefr,
  dayNumber,
  revenue,
  totalCoins,
  timeLeft,
  streak,
  ordersCompleted,
  muted,
  showQuickMenu,
  onToggleQuickMenu,
  onToggleMute,
  onOpenRecipes,
  onOpenLedger,
  onPause,
}) => {
  const secs = Math.max(0, Math.ceil(timeLeft));
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  const timeStr = `${mins}:${rem.toString().padStart(2, '0')}`;
  const isUrgent = secs <= 20;
  const isFever = streak >= 3;

  return (
    <header className="fixed top-0 left-0 right-0 z-30 h-12 sm:h-[52px] bg-[#2C1810] border-b-[2.5px] border-[#1A0E09] px-3 sm:px-5 flex items-center justify-between gap-2 text-[#FFFDF8]">
      {/* Left: Brand, Day & Level */}
      <div className="flex items-center gap-2 min-w-0">
        <span className="font-display font-bold text-base sm:text-lg text-amber-300 tracking-tight whitespace-nowrap hidden sm:inline">
          English Kitchen
        </span>
        <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-[#4A2C1D] border border-amber-400/40 text-amber-100 shrink-0">
          Day {dayNumber}
        </span>
        <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-amber-400 text-[#2C1810] shrink-0">
          {cefr}
        </span>
      </div>

      {/* Center: Shift Clock, Day Coins, Total Coins & Fever */}
      <div className="flex items-center gap-2.5 sm:gap-4">
        <div
          className={`font-mono-num font-bold text-sm sm:text-base px-2.5 py-0.5 rounded-lg border ${
            isUrgent
              ? 'bg-rose-600 border-rose-300 text-white animate-pulse'
              : 'bg-[#3E2419] border-amber-500/35 text-amber-100'
          }`}
        >
          {timeStr}
        </div>

        <div className="flex items-baseline gap-1.5">
          <span className="font-mono-num font-bold text-sm sm:text-base text-emerald-400 whitespace-nowrap">
            +${revenue}
          </span>
          <span className="hidden md:inline font-mono-num text-[10px] text-amber-200/70">
            {revenue < 100 ? '/ ★$100' : revenue < 200 ? '/ ★★$200' : '★★★'}
          </span>
        </div>

        <div className="hidden sm:flex items-center gap-1 font-mono-num font-bold text-xs text-amber-300 bg-[#3E2419] px-2 py-0.5 rounded-lg border border-amber-400/25 whitespace-nowrap">
          <Coins className="w-3.5 h-3.5 text-amber-400" />
          <span>{totalCoins + revenue}</span>
        </div>

        {streak >= 2 && (
          <div
            className={`hidden xs:flex sm:flex items-center gap-1 font-mono-num font-bold text-xs sm:text-sm px-2 py-0.5 rounded-lg whitespace-nowrap ${
              isFever
                ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-[#2C1810] border border-amber-200 shadow-sm'
                : 'text-amber-300'
            }`}
          >
            <Flame className={`w-3.5 h-3.5 ${isFever ? 'text-[#2C1810] fill-[#2C1810]' : 'text-orange-400 fill-orange-400'}`} />
            <span>{streak}×{isFever ? ' FEVER' : ''}</span>
          </div>
        )}
      </div>

      {/* Right: Controls */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          type="button"
          onClick={onToggleQuickMenu}
          title="Toggle Quick Recipe Bar"
          className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-xs font-bold cursor-pointer whitespace-nowrap transition-colors ${
            showQuickMenu
              ? 'bg-amber-400 border-[#1A0E09] text-[#2C1810]'
              : 'bg-[#4A2C1D] hover:bg-[#5E3825] border-amber-400/30 text-amber-100'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Menu Bar</span>
        </button>

        <button
          type="button"
          onClick={onOpenRecipes}
          className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#4A2C1D] hover:bg-[#5E3825] border border-amber-400/30 text-xs font-bold text-amber-100 cursor-pointer whitespace-nowrap"
        >
          <BookOpen className="w-3.5 h-3.5 text-amber-300" />
          <span className="hidden sm:inline">Recipes</span>
        </button>

        {ordersCompleted > 0 && (
          <button
            type="button"
            onClick={onOpenLedger}
            title="Review Day Summary"
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#4A2C1D] hover:bg-[#5E3825] border border-amber-400/30 text-xs font-bold text-amber-100 cursor-pointer whitespace-nowrap"
          >
            <ClipboardList className="w-3.5 h-3.5 text-emerald-300" />
            <span className="hidden lg:inline">Summary</span>
          </button>
        )}

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          className="p-1.5 rounded-lg bg-[#4A2C1D] hover:bg-[#5E3825] border border-amber-400/30 text-amber-100 cursor-pointer"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={onPause}
          aria-label="Pause game"
          className="p-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 border border-[#1A0E09] text-[#2C1810] cursor-pointer"
        >
          <Pause className="w-4 h-4 fill-current" />
        </button>
      </div>
    </header>
  );
};
