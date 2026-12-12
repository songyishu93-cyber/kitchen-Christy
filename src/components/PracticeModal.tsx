import React, { useState } from 'react';
import { X, CheckCircle2, HelpCircle, RotateCw } from 'lucide-react';
import { CustomerScenario } from '../types/game';
import { DRINKS, RECIPES } from '../data/recipes';

interface Props {
  scenarios: CustomerScenario[];
  onClose: () => void;
  onStartNewShift: () => void;
}

export const PracticeModal: React.FC<Props> = ({ scenarios, onClose, onStartNewShift }) => {
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);

  const current = scenarios[index % Math.max(1, scenarios.length)];

  if (!current) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
        <div className="bg-[#FDFBF7] border-[3px] border-[#2C1810] rounded-3xl p-6 max-w-md w-full text-center space-y-4">
          <h2 className="font-display text-2xl font-bold text-[#2C1810]">No Words to Review Yet</h2>
          <p className="text-sm text-[#5C3317]">
            Play a shift first and any tricky or missed customer phrases will appear here for focused practice!
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl bg-amber-400 border-2 border-[#2C1810] font-bold text-[#2C1810] cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  const targetDish = current.dish ? RECIPES[current.dish].name : null;
  const targetDrink = current.drink ? DRINKS[current.drink].name : null;
  const targetSummary = [targetDish, targetDrink].filter(Boolean).join(' + ');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A0E09]/80 backdrop-blur-xs p-4">
      <div className="w-full max-w-xl bg-[#FDFBF7] border-[3px] border-[#2C1810] rounded-3xl shadow-[0_12px_0_#2C1810] overflow-hidden">
        <div className="px-6 py-4 bg-[#F4E6CE] border-b-2 border-[#2C1810] flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-[#92400E]">
              Vocabulary &amp; Deduction Drill · {index + 1} / {scenarios.length}
            </span>
            <h2 className="font-display text-xl font-bold text-[#2C1810]">
              Practice Missed Phrases
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white border-2 border-[#2C1810] text-[#2C1810] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold text-[#78350F]">
            <span className="px-2 py-0.5 rounded bg-amber-100 border border-amber-300">
              {current.cefr}
            </span>
            <span>{current.customerName} asked:</span>
          </div>

          <p className="text-base font-medium text-[#2C1810] bg-white border-2 border-[#2C1810]/15 rounded-2xl p-4 leading-relaxed">
            &ldquo;{current.dialogue}&rdquo;
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {current.clues.map((c, idx) => (
              <div
                key={idx}
                className="bg-amber-50 border border-amber-300 rounded-xl p-3 text-xs"
              >
                <div className="font-bold text-sm text-[#92400E]">{c.phrase}</div>
                <div className="text-[#2C1810] mt-0.5">{c.meaning}</div>
                <div className="text-[#78350F] mt-1 font-medium">
                  Synonyms: {c.synonym}
                </div>
              </div>
            ))}
          </div>

          {revealed ? (
            <div className="bg-emerald-50 border-2 border-emerald-500 rounded-2xl p-4 space-y-1.5">
              <div className="flex items-center gap-1.5 text-emerald-800 font-display font-bold">
                <CheckCircle2 className="w-5 h-5" />
                <span>Correct Order: {targetSummary}</span>
              </div>
              <p className="text-xs text-emerald-950 leading-relaxed">
                {current.deductionExplanation}
              </p>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setRevealed(true)}
              className="w-full py-3 rounded-xl bg-amber-400 hover:bg-amber-300 border-2 border-[#2C1810] font-display font-bold text-[#2C1810] flex items-center justify-center gap-2 shadow-[0_3px_0_#2C1810] cursor-pointer"
            >
              <HelpCircle className="w-4 h-4" />
              <span>Reveal Matching Dish &amp; Deduction</span>
            </button>
          )}
        </div>

        <div className="px-6 py-4 bg-[#F4E6CE] border-t-2 border-[#2C1810] flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              setRevealed(false);
              setIndex((prev) => (prev + 1) % scenarios.length);
            }}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-amber-50 border-2 border-[#2C1810] text-sm font-bold text-[#2C1810] cursor-pointer"
          >
            <RotateCw className="w-4 h-4" />
            <span>Next Phrase</span>
          </button>

          <button
            type="button"
            onClick={onStartNewShift}
            className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 border-2 border-[#2C1810] text-sm font-display font-bold text-white shadow-[0_3px_0_#2C1810] cursor-pointer"
          >
            Back to Kitchen
          </button>
        </div>
      </div>
    </div>
  );
};
