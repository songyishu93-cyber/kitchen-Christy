import React from 'react';
import { Play, BookOpen, Flame, ChefHat, Volume2, VolumeX, Coins } from 'lucide-react';
import { CEFRLevel } from '../types/game';

interface Props {
  selectedCefr: CEFRLevel;
  dayNumber: number;
  totalCoins: number;
  onSelectCefr: (level: CEFRLevel) => void;
  bestRevenue: number;
  missedCount: number;
  muted: boolean;
  onToggleMute: () => void;
  onStartShift: () => void;
  onOpenRecipes: () => void;
  onPracticeMissed: () => void;
}

const CEFR_META: { level: CEFRLevel; title: string; desc: string }[] = [
  { level: 'A2', title: 'Elementary', desc: 'Sensory adjectives & clear clues' },
  { level: 'B1', title: 'Intermediate', desc: 'Textures & implied cravings' },
  { level: 'B2', title: 'Upper-Int', desc: 'Indirect hints & combo orders' },
  { level: 'C1', title: 'Advanced', desc: 'Idioms, nuance & critic wit' },
];

export const TitleScreen: React.FC<Props> = ({
  selectedCefr,
  dayNumber,
  totalCoins,
  onSelectCefr,
  bestRevenue,
  missedCount,
  muted,
  onToggleMute,
  onStartShift,
  onOpenRecipes,
  onPracticeMissed,
}) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#2C1810]/72 backdrop-blur-[3px] p-4">
      <div className="w-full max-w-2xl bg-[#FDFBF7] border-[3.5px] border-[#2C1810] rounded-[30px] shadow-[0_14px_0_#2C1810] overflow-hidden">
        {/* Bistro Awning Header */}
        <div className="relative bg-gradient-to-b from-[#B91C1C] to-[#991B1B] px-6 py-6 text-center border-b-[3px] border-[#2C1810]">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="absolute right-4 top-4 p-2 rounded-xl bg-[#FDFBF7]/90 hover:bg-white border-2 border-[#2C1810] text-[#2C1810] cursor-pointer"
          >
            {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>

          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-[#FEF3C7] border-2 border-[#2C1810] text-xs font-bold text-[#7C2D12] mb-2">
            <ChefHat className="w-4 h-4" />
            <span>Tactile Bistro &amp; English Comprehension</span>
          </div>

          <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#FFFDF8] tracking-tight drop-shadow-[0_3px_0_#2C1810]">
            ENGLISH KITCHEN
          </h1>
          <p className="text-amber-100 text-sm mt-1.5 max-w-md mx-auto">
            Decode natural English orders, sizzle dishes on the grill, and repel sneaking bandits with fill-in-the-blank skills!
          </p>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          {/* 3-Step Visual Loop */}
          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="bg-amber-50 border-2 border-[#2C1810]/15 rounded-2xl p-3">
              <div className="font-display font-bold text-sm text-[#92400E]">1. Decode Clues</div>
              <p className="text-[11px] text-[#5C3317] mt-0.5">
                Tap underlined words or 🔊 to hear &amp; understand the craving
              </p>
            </div>
            <div className="bg-orange-50 border-2 border-[#2C1810]/15 rounded-2xl p-3">
              <div className="font-display font-bold text-sm text-[#9A3412]">2. Cook &amp; Plate</div>
              <p className="text-[11px] text-[#5C3317] mt-0.5">
                Grill patties, press sourdough &amp; stack ingredients freely
              </p>
            </div>
            <div className="bg-rose-50 border-2 border-[#2C1810]/15 rounded-2xl p-3">
              <div className="font-display font-bold text-sm text-[#9F1239]">3. Guard the Till</div>
              <p className="text-[11px] text-[#5C3317] mt-0.5">
                Solve untimed English blanks whenever a bandit sneaks in!
              </p>
            </div>
          </div>

          {/* CEFR Difficulty Selector */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <span className="font-display font-bold text-sm text-[#2C1810]">
                Select English Level (Stays Locked Until You Change It)
              </span>
              <div className="flex items-center gap-3">
                {totalCoins > 0 && (
                  <span className="font-mono-num text-xs font-bold text-amber-700 flex items-center gap-1">
                    <Coins className="w-3.5 h-3.5 text-amber-500" />
                    Total Gold: {totalCoins}
                  </span>
                )}
                {bestRevenue > 0 && (
                  <span className="font-mono-num text-xs font-bold text-emerald-700 flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5 text-orange-500" />
                    Best Day: {bestRevenue}
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {CEFR_META.map((item) => {
                const active = selectedCefr === item.level;
                return (
                  <button
                    key={item.level}
                    type="button"
                    onClick={() => onSelectCefr(item.level)}
                    className={`text-left p-2.5 rounded-2xl border-2 transition-all cursor-pointer ${
                      active
                        ? 'bg-amber-400 border-[#2C1810] shadow-[0_3px_0_#2C1810] -translate-y-0.5'
                        : 'bg-white border-[#2C1810]/20 hover:border-[#2C1810]/60'
                    }`}
                  >
                    <div className="flex items-baseline justify-between">
                      <span className="font-display font-bold text-base text-[#2C1810]">
                        {item.level}
                      </span>
                      <span className="text-[11px] font-bold text-[#7C2D12]">
                        {item.title}
                      </span>
                    </div>
                    <p className="text-[10.5px] text-[#5C3317] mt-0.5 leading-tight">
                      {item.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenRecipes}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white hover:bg-amber-50 border-2 border-[#2C1810] text-sm font-bold text-[#2C1810] shadow-[0_3px_0_#2C1810] cursor-pointer"
              >
                <BookOpen className="w-4 h-4" />
                <span>Recipes</span>
              </button>

              {missedCount > 0 && (
                <button
                  type="button"
                  onClick={onPracticeMissed}
                  className="px-3.5 py-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 border-2 border-[#2C1810] text-sm font-bold text-[#7C2D12] cursor-pointer"
                >
                  Practice Words ({missedCount})
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onStartShift}
              className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-8 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 active:translate-y-0.5 border-[2.5px] border-[#2C1810] text-white font-display text-lg font-bold shadow-[0_4px_0_#2C1810] cursor-pointer"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>Start Day {dayNumber} · {selectedCefr} (3:00)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
