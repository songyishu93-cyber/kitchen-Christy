import React, { useMemo, useState } from 'react';
import { ShieldAlert, ShieldCheck, Volume2, ArrowRight, Sparkles, Lock } from 'lucide-react';
import { ThiefEncounter } from '../types/game';
import { assetManager } from '../game/assets';
import { speakEnglish } from '../audio/speech';
import { soundEngine } from '../audio/soundEngine';

interface Props {
  encounter: ThiefEncounter;
  encounterNumber: number;
  onRepelled: (encounter: ThiefEncounter) => void;
}

export const ThiefEncounterModal: React.FC<Props> = ({
  encounter,
  encounterNumber,
  onRepelled,
}) => {
  const [qIdx, setQIdx] = useState(0);
  const [solvedCurrent, setSolvedCurrent] = useState(false);
  const [wrongAttempt, setWrongAttempt] = useState<string | null>(null);
  const [eliminated, setEliminated] = useState<string[]>([]);

  const current = encounter.questions[qIdx];
  const isLast = qIdx === encounter.questions.length - 1;
  const allSolved = isLast && solvedCurrent;

  const choices = useMemo(() => {
    if (!current) return [];
    const list = [current.answer, ...current.distractors];
    return [...list].sort((a, b) => {
      // Deterministic yet mixed order per question id
      const ha = (a.charCodeAt(0) * 31 + current.id.charCodeAt(current.id.length - 1)) % 97;
      const hb = (b.charCodeAt(0) * 31 + current.id.charCodeAt(current.id.length - 1)) % 97;
      return ha - hb;
    });
  }, [current]);

  if (!current) return null;

  const handlePick = (word: string) => {
    if (solvedCurrent) return;
    if (word === current.answer) {
      setWrongAttempt(null);
      setSolvedCurrent(true);
      soundEngine.playGrillDing();
      speakEnglish(`${current.beforeBlank} ${current.answer} ${current.afterBlank}`, 0.94);
    } else {
      setWrongAttempt(word);
      setEliminated((prev) => (prev.includes(word) ? prev : [...prev, word]));
      soundEngine.playWrong();
    }
  };

  const handleNext = () => {
    if (allSolved) {
      onRepelled(encounter);
      return;
    }
    setQIdx((prev) => prev + 1);
    setSolvedCurrent(false);
    setWrongAttempt(null);
    setEliminated([]);
  };

  const thiefImgSrc =
    assetManager.assets.thiefDataUrl || '/src/assets/images/thief_robber_3d_1796035965035.jpg';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A0E09]/85 backdrop-blur-xs p-3 sm:p-6 select-none">
      <div className="w-full max-w-2xl bg-[#FDFBF7] border-[3.5px] border-[#2C1810] rounded-[28px] shadow-[0_14px_0_#2C1810] overflow-hidden">
        {/* Alert Header */}
        <div className="relative bg-gradient-to-r from-[#991B1B] via-[#B91C1C] to-[#7F1D1D] px-5 py-4 border-b-[3px] border-[#2C1810] flex items-center gap-4">
          <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-[#FEF3C7] border-[2.5px] border-[#2C1810] shadow-inner shrink-0 flex items-center justify-center overflow-hidden">
            <img
              src={thiefImgSrc}
              alt={encounter.roleTitle}
              className="w-full h-full object-contain scale-105"
            />
          </div>

          <div className="min-w-0 flex-1 text-white">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-400 text-[#2C1810] text-[11px] font-bold border border-[#2C1810]">
                <ShieldAlert className="w-3.5 h-3.5" />
                INTRUDER #{encounterNumber} · {current.cefr}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/25 border border-emerald-300/50 text-emerald-100 text-[11px] font-semibold">
                <Lock className="w-3 h-3" />
                No Timer · Kitchen Paused
              </span>
            </div>

            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight drop-shadow-[0_2px_0_#2C1810]">
              {encounter.roleTitle}!
            </h2>
            <p className="text-xs sm:text-sm text-amber-100/95 leading-snug mt-0.5">
              &ldquo;{encounter.taunt}&rdquo;
            </p>
          </div>
        </div>

        {/* Body: Fill-in-the-Blank Challenge */}
        <div className="p-5 sm:p-6 space-y-4">
          {/* Step Progress Dots */}
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#92400E]">
              Fill-in-the-Blank Defense · Sentence {qIdx + 1} / {encounter.questions.length}
            </span>
            <div className="flex items-center gap-1.5">
              {encounter.questions.map((q, idx) => {
                const done = idx < qIdx || (idx === qIdx && solvedCurrent);
                const active = idx === qIdx && !solvedCurrent;
                return (
                  <span
                    key={q.id}
                    className={`h-2.5 rounded-full transition-all border border-[#2C1810] ${
                      done
                        ? 'w-7 bg-emerald-500'
                        : active
                        ? 'w-7 bg-amber-400'
                        : 'w-2.5 bg-stone-200'
                    }`}
                  />
                );
              })}
            </div>
          </div>

          {/* Sentence Card with Blank */}
          <div className="bg-white border-2 border-[#2C1810]/25 rounded-2xl p-4 sm:p-5 space-y-3 shadow-xs">
            <div className="flex items-start justify-between gap-2">
              <p className="text-base sm:text-lg font-semibold text-[#2C1810] leading-relaxed">
                <span>{current.beforeBlank} </span>
                <span
                  className={`inline-flex items-center justify-center min-w-[104px] px-3 py-0.5 mx-1 rounded-xl border-2 font-display font-bold transition-all ${
                    solvedCurrent
                      ? 'bg-emerald-100 border-emerald-600 text-emerald-900'
                      : 'bg-amber-100 border-dashed border-[#B45309] text-[#92400E]'
                  }`}
                >
                  {solvedCurrent ? `✓ ${current.answer}` : '______'}
                </span>
                <span> {current.afterBlank}</span>
              </p>

              <button
                type="button"
                onClick={() =>
                  speakEnglish(
                    `${current.beforeBlank} ${solvedCurrent ? current.answer : 'blank'} ${current.afterBlank}`,
                    0.92
                  )
                }
                title="Listen to sentence"
                className="p-2 rounded-xl bg-amber-100 hover:bg-amber-200 border border-[#2C1810]/30 text-[#7C2D12] shrink-0 cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
              </button>
            </div>

            {/* Contextual Meaning Hint */}
            <div className="text-xs text-[#5C3317] bg-[#FAF5EB] rounded-xl px-3 py-2 border border-amber-300/60">
              <strong className="text-[#92400E]">Clue:</strong> {current.meaning}
              {solvedCurrent && (
                <span className="ml-2 text-emerald-800 font-semibold">
                  · Synonyms: {current.synonym}
                </span>
              )}
            </div>
          </div>

          {/* Wrong Choice Gentle Feedback */}
          {wrongAttempt && !solvedCurrent && (
            <div className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-300 rounded-xl px-3 py-2">
              &ldquo;{wrongAttempt}&rdquo; doesn&apos;t fit here—check the clue above and pick another word!
            </div>
          )}

          {/* Word Tiles (4 choices) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {choices.map((word) => {
              const isEliminated = eliminated.includes(word);
              const isAnswer = solvedCurrent && word === current.answer;
              return (
                <button
                  key={word}
                  type="button"
                  disabled={solvedCurrent || isEliminated}
                  onClick={() => handlePick(word)}
                  className={`py-3 px-3 rounded-2xl border-2 font-display font-bold text-sm sm:text-base transition-all ${
                    isAnswer
                      ? 'bg-emerald-500 border-[#2C1810] text-white shadow-[0_3px_0_#2C1810] scale-[1.02]'
                      : isEliminated
                      ? 'bg-stone-100 border-stone-300 text-stone-400 line-through cursor-not-allowed'
                      : 'bg-amber-300 hover:bg-amber-200 active:translate-y-0.5 border-[#2C1810] text-[#2C1810] shadow-[0_3px_0_#2C1810] cursor-pointer'
                  }`}
                >
                  {word}
                </button>
              );
            })}
          </div>

          {/* Continue / Repel Button once current sentence is solved */}
          {solvedCurrent && (
            <button
              type="button"
              onClick={handleNext}
              className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 active:translate-y-0.5 border-[2.5px] border-[#2C1810] text-white font-display text-lg font-bold shadow-[0_4px_0_#2C1810] flex items-center justify-center gap-2 cursor-pointer"
            >
              {allSolved ? (
                <>
                  <ShieldCheck className="w-5 h-5" />
                  <span>Repel Bandit! (+15 Gold Bonus)</span>
                  <Sparkles className="w-4 h-4 text-amber-300" />
                </>
              ) : (
                <>
                  <span>Next Blank</span>
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
