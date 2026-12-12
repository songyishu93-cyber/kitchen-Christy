import React, { useMemo } from 'react';
import {
  Star,
  ArrowRight,
  RotateCcw,
  BookOpen,
  Home,
  Coins,
  ShieldCheck,
  Volume2,
  Sparkles,
} from 'lucide-react';
import { CEFRLevel, ShiftOrderLog, VocabSummaryEntry } from '../types/game';
import { DRINKS, RECIPES } from '../data/recipes';
import { speakEnglish } from '../audio/speech';

interface Props {
  cefr: CEFRLevel;
  dayNumber: number;
  revenue: number;
  totalCoins: number;
  thievesRepelled: number;
  maxStreak: number;
  logs: ShiftOrderLog[];
  thiefVocab: VocabSummaryEntry[];
  canResume?: boolean;
  onResume?: () => void;
  onNextShift: () => void;
  onReplayShift: () => void;
  onPracticeWords: () => void;
  onBackToTitle: () => void;
}

export const DebriefLedger: React.FC<Props> = ({
  cefr,
  dayNumber,
  revenue,
  totalCoins,
  thievesRepelled,
  maxStreak,
  logs,
  thiefVocab,
  canResume = false,
  onResume,
  onNextShift,
  onReplayShift,
  onPracticeWords,
  onBackToTitle,
}) => {
  const totalOrders = logs.length;
  const exactCount = logs.filter((l) => l.outcome === 'EXACT').length;
  const partialCount = logs.filter((l) => l.outcome === 'PARTIAL').length;
  const accuracy =
    totalOrders > 0
      ? Math.round(((exactCount + partialCount * 0.5) / totalOrders) * 100)
      : 0;

  // Star targets scaled for 3-minute day
  const stars =
    revenue >= 220 && accuracy >= 75
      ? 3
      : revenue >= 110 && accuracy >= 55
      ? 2
      : revenue > 0
      ? 1
      : 0;

  // Deduplicated Summary of Key Vocabulary across Orders + Bandit Fill-in-the-Blanks
  const keyVocabSummary = useMemo(() => {
    const map = new Map<string, VocabSummaryEntry>();
    logs.forEach((entry) => {
      entry.scenario.clues.forEach((clue) => {
        const key = clue.phrase.toLowerCase();
        if (!map.has(key)) {
          map.set(key, {
            phrase: clue.phrase,
            meaning: clue.meaning,
            synonym: clue.synonym,
            source: 'Order',
          });
        }
      });
    });
    thiefVocab.forEach((tv) => {
      const key = tv.phrase.toLowerCase();
      if (!map.has(key)) {
        map.set(key, tv);
      }
    });
    return Array.from(map.values());
  }, [logs, thiefVocab]);

  const renderHighlightedDialogue = (text: string, clues: { phrase: string }[]) => {
    if (!clues.length) return text;
    const escaped = clues.map((c) => c.phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
    return text.split(regex).map((part, idx) => {
      const isClue = clues.some((c) => c.phrase.toLowerCase() === part.toLowerCase());
      return isClue ? (
        <mark
          key={idx}
          className="bg-amber-200/80 text-[#2C1810] font-semibold px-1 rounded"
        >
          {part}
        </mark>
      ) : (
        <React.Fragment key={idx}>{part}</React.Fragment>
      );
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A0E09]/80 backdrop-blur-xs p-3 sm:p-6">
      <div className="w-full max-w-4xl max-h-[92vh] bg-[#FDFBF7] border-[3px] border-[#2C1810] rounded-3xl shadow-[0_12px_0_#2C1810] flex flex-col overflow-hidden">
        {/* Settlement Header */}
        <div className="px-6 py-4 bg-[#F4E6CE] border-b-2 border-[#2C1810] flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#92400E]">
              Day {dayNumber} Complete · Level {cefr} (Locked)
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#2C1810]">
              End-of-Day Gold &amp; Vocabulary Summary
            </h2>
          </div>

          <div className="flex items-center gap-1.5">
            {[1, 2, 3].map((n) => (
              <Star
                key={n}
                className={`w-8 h-8 ${
                  n <= stars
                    ? 'fill-amber-400 text-[#2C1810]'
                    : 'fill-stone-200 text-stone-400'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Gold & Performance KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x-2 divide-[#2C1810]/15 bg-white border-b-2 border-[#2C1810]/20 text-center py-3 px-4">
          <div className="py-1">
            <div className="text-[11px] font-semibold text-[#78350F]">Today&apos;s Coins</div>
            <div className="font-mono-num text-2xl font-bold text-emerald-700">+${revenue}</div>
          </div>
          <div className="py-1">
            <div className="text-[11px] font-semibold text-[#78350F] flex items-center justify-center gap-1">
              <Coins className="w-3.5 h-3.5 text-amber-500" />
              <span>Total Gold Balance</span>
            </div>
            <div className="font-mono-num text-2xl font-bold text-amber-600">{totalCoins}</div>
          </div>
          <div className="py-1">
            <div className="text-[11px] font-semibold text-[#78350F] flex items-center justify-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>Bandits Repelled</span>
            </div>
            <div className="font-mono-num text-2xl font-bold text-[#2C1810]">{thievesRepelled}</div>
          </div>
          <div className="py-1">
            <div className="text-[11px] font-semibold text-[#78350F]">Accuracy / Streak</div>
            <div className="font-mono-num text-xl sm:text-2xl font-bold text-[#2C1810]">
              {accuracy}% <span className="text-sm text-amber-600">({maxStreak}×)</span>
            </div>
          </div>
        </div>

        {/* Scrollable Settlement Body */}
        <div className="flex-1 overflow-y-auto ledger-scroll p-5 sm:p-6 space-y-6">
          {/* Summary of Key Vocabulary Section */}
          <section className="bg-amber-50/90 border-2 border-[#2C1810]/25 rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-600" />
                <h3 className="font-display text-lg font-bold text-[#2C1810]">
                  Summary of Key Vocabulary ({keyVocabSummary.length} Words)
                </h3>
              </div>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-amber-200 text-[#7C2D12]">
                Level {cefr}
              </span>
            </div>

            {keyVocabSummary.length === 0 ? (
              <p className="text-xs text-[#5C3317]">
                Serve orders or repel bandits during the shift to collect today&apos;s key English vocabulary!
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {keyVocabSummary.map((item) => (
                  <div
                    key={item.phrase}
                    className="bg-white border border-[#2C1810]/20 rounded-xl px-3.5 py-2.5 flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-display font-bold text-sm text-[#92400E]">
                          {item.phrase}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                            item.source === 'Bandit'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {item.source === 'Bandit' ? 'Bandit Quiz' : 'Customer'}
                        </span>
                      </div>
                      <p className="text-xs text-[#2C1810] mt-0.5 leading-snug">{item.meaning}</p>
                      <p className="text-[11px] text-[#78350F] mt-0.5">
                        Synonyms: <span className="font-medium">{item.synonym}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => speakEnglish(item.phrase, 0.9)}
                      title={`Pronounce "${item.phrase}"`}
                      className="p-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 border border-[#2C1810]/25 text-[#7C2D12] shrink-0 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Order-by-Order Breakdown */}
          <section className="space-y-3">
            <h3 className="font-display text-base font-bold text-[#7C2D12]">
              Day {dayNumber} Customer Orders ({logs.length})
            </h3>
            {logs.length === 0 ? (
              <div className="text-center py-6 text-sm text-[#5C3317] bg-white rounded-2xl border border-[#2C1810]/15">
                No customer orders completed yet this day.
              </div>
            ) : (
              logs.map((entry, idx) => {
                const targetLabel = [
                  entry.scenario.dish ? RECIPES[entry.scenario.dish].name : null,
                  entry.scenario.drink ? DRINKS[entry.scenario.drink].name : null,
                ]
                  .filter(Boolean)
                  .join(' + ');

                const outcomeStyle =
                  entry.outcome === 'EXACT'
                    ? 'text-emerald-800 bg-emerald-100 border-emerald-400'
                    : entry.outcome === 'PARTIAL'
                    ? 'text-amber-800 bg-amber-100 border-amber-400'
                    : 'text-rose-800 bg-rose-100 border-rose-400';

                return (
                  <div
                    key={entry.uid}
                    className="bg-white border-2 border-[#2C1810]/20 rounded-2xl p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm">
                        <span className="font-mono-num font-bold text-[#78350F]">
                          #{idx + 1}
                        </span>
                        <span className="font-display font-bold text-[#2C1810]">
                          {entry.scenario.customerName}
                        </span>
                        <span className="text-xs text-[#78350F]">
                          · {entry.scenario.cefr} · Expected: <strong>{targetLabel}</strong>
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {entry.earned > 0 && (
                          <span className="font-mono-num text-xs font-bold text-emerald-700">
                            +${entry.earned}
                            {entry.tip > 0 ? ` (+$${entry.tip} tip)` : ''}
                          </span>
                        )}
                        <span
                          className={`text-xs font-bold px-2 py-0.5 rounded-md border ${outcomeStyle}`}
                        >
                          {entry.outcome === 'EXACT'
                            ? 'Exact Match'
                            : entry.outcome === 'PARTIAL'
                            ? 'Partial Match'
                            : 'Missed'}
                        </span>
                      </div>
                    </div>

                    <p className="text-sm text-[#2C1810] leading-relaxed bg-[#FAF5EB] rounded-xl px-3.5 py-2 border border-[#2C1810]/10">
                      &ldquo;{renderHighlightedDialogue(entry.scenario.dialogue, entry.scenario.clues)}&rdquo;
                    </p>

                    <p className="text-xs text-[#5C3317] leading-snug">
                      <strong className="text-[#2C1810]">Contextual Deduction:</strong>{' '}
                      {entry.scenario.deductionExplanation}
                    </p>
                  </div>
                );
              })
            )}
          </section>
        </div>

        {/* Settlement Footer Actions */}
        <div className="px-6 py-4 bg-[#F4E6CE] border-t-2 border-[#2C1810] flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToTitle}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-stone-100 border-2 border-[#2C1810] text-sm font-bold text-[#2C1810] cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>Menu / Change Level</span>
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onPracticeWords}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-300 hover:bg-amber-200 border-2 border-[#2C1810] text-sm font-bold text-[#2C1810] shadow-[0_3px_0_#2C1810] cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              <span>Practice Words</span>
            </button>

            <button
              type="button"
              onClick={onReplayShift}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-amber-50 border-2 border-[#2C1810] text-sm font-bold text-[#2C1810] shadow-[0_3px_0_#2C1810] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Replay Day {dayNumber}</span>
            </button>

            {canResume && onResume ? (
              <button
                type="button"
                onClick={onResume}
                className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 border-2 border-[#2C1810] text-sm font-display font-bold text-white shadow-[0_3px_0_#2C1810] cursor-pointer"
              >
                <span>Resume Day {dayNumber}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onNextShift}
                className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 border-2 border-[#2C1810] text-sm font-display font-bold text-white shadow-[0_3px_0_#2C1810] cursor-pointer"
              >
                <span>Start Day {dayNumber + 1} ({cefr})</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
