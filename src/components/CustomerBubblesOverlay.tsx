import React, { useState } from 'react';
import { HelpCircle, Check, Sparkles, Volume2 } from 'lucide-react';
import { ActiveCustomer, ClueWord } from '../types/game';
import { KitchenLayout } from '../game/layout';
import { speakEnglish } from '../audio/speech';

interface Props {
  customers: (ActiveCustomer | null)[];
  layout: KitchenLayout;
  isDragging: boolean;
  showOnboarding: boolean;
  showQuickMenu: boolean;
  onDismissOnboarding: () => void;
  onAskHint: (slotIndex: 0 | 1 | 2) => void;
}

export const CustomerBubblesOverlay: React.FC<Props> = ({
  customers,
  layout,
  isDragging,
  showOnboarding,
  showQuickMenu,
  onDismissOnboarding,
  onAskHint,
}) => {
  const [activeClue, setActiveClue] = useState<{
    uid: string;
    clue: ClueWord;
  } | null>(null);

  const renderDialogueWithClues = (cust: ActiveCustomer, slotIdx: number) => {
    const text = cust.clarified ? cust.scenario.clarifyReply : cust.scenario.dialogue;
    if (cust.clarified) {
      return <span className="text-amber-900 font-medium">{text}</span>;
    }

    const clues = cust.scenario.clues;
    if (!clues || clues.length === 0) return <span>{text}</span>;

    const escaped = clues.map((c) => c.phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
    const parts = text.split(regex);

    const tooltipAlign =
      slotIdx === 0
        ? 'left-0'
        : slotIdx === 2
        ? 'right-0'
        : 'left-1/2 -translate-x-1/2';

    return parts.map((part, idx) => {
      const matched = clues.find((c) => c.phrase.toLowerCase() === part.toLowerCase());
      if (!matched) {
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      }
      const isSelected =
        activeClue?.uid === cust.uid &&
        activeClue.clue.phrase.toLowerCase() === matched.phrase.toLowerCase();

      return (
        <span
          key={idx}
          className="relative inline-block"
          onMouseEnter={() => setActiveClue({ uid: cust.uid, clue: matched })}
          onMouseLeave={() => setActiveClue(null)}
          onClick={(e) => {
            e.stopPropagation();
            if (!isSelected) speakEnglish(matched.phrase, 0.9);
            setActiveClue(isSelected ? null : { uid: cust.uid, clue: matched });
          }}
        >
          <span
            className={`cursor-help font-semibold underline decoration-2 underline-offset-2 rounded px-0.5 transition-colors ${
              isSelected
                ? 'bg-amber-200 text-amber-950 decoration-amber-700'
                : 'decoration-amber-600/80 text-[#7C2D12] hover:bg-amber-100'
            }`}
          >
            {part}
          </span>
          {isSelected && (
            <span
              className={`absolute ${tooltipAlign} top-full mt-1.5 z-50 w-52 rounded-lg bg-[#2C1810] text-amber-50 p-2.5 text-xs shadow-xl border-2 border-amber-400 pointer-events-none text-left`}
            >
              <span className="block font-bold text-amber-300">{matched.phrase}</span>
              <span className="block text-amber-50/95 leading-snug mt-0.5">{matched.meaning}</span>
              <span className="block text-amber-200/80 mt-1 text-[11px]">
                Synonyms: {matched.synonym}
              </span>
            </span>
          )}
        </span>
      );
    });
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none">
      {customers.map((cust, i) => {
        if (!cust || cust.leaving) return null;
        const slot = layout.customerSlots[i];
        const patiencePct = Math.max(0, Math.min(100, (cust.patience / cust.maxPatience) * 100));
        const barColor =
          patiencePct > 55
            ? 'bg-emerald-500'
            : patiencePct > 25
            ? 'bg-amber-500'
            : 'bg-rose-500 animate-pulse';

        const bubbleWidth = Math.min(slot.w - 6, 336);
        const bubbleLeft = slot.x + (slot.w - bubbleWidth) / 2;
        const bubbleTop = layout.hudHeight + (showQuickMenu ? 34 : 6);
        const needsBoth = Boolean(cust.scenario.dish && cust.scenario.drink);
        const spokenText = cust.clarified ? cust.scenario.clarifyReply : cust.scenario.dialogue;

        return (
          <div
            key={cust.uid}
            style={{
              left: `${bubbleLeft}px`,
              top: `${bubbleTop}px`,
              width: `${bubbleWidth}px`,
              opacity: cust.arrivalX,
              transform: `translateY(${(1 - cust.arrivalX) * -10}px)`,
            }}
            className={`absolute transition-all duration-150 ${
              isDragging ? 'pointer-events-none opacity-85' : 'pointer-events-auto'
            }`}
          >
            <div className="relative bg-[#FFFDF8] border-[2.5px] border-[#2C1810] rounded-2xl px-3 py-2 shadow-[0_4px_0_#2C1810]">
              {/* Top Row: Name, CEFR level, Speak & Clarify Buttons */}
              <div className="flex items-center justify-between gap-1 mb-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-display font-bold text-xs text-[#2C1810] truncate">
                    {cust.scenario.customerName}
                  </span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-[#7C2D12] border border-[#2C1810]/20 shrink-0">
                    {cust.scenario.cefr}
                  </span>
                  {needsBoth && (
                    <span className="flex items-center gap-1 text-[10px] font-semibold text-[#5C3317] shrink-0">
                      <span className={cust.dishServed ? 'text-emerald-700 font-bold' : 'opacity-65'}>
                        Dish{cust.dishServed ? '✓' : ''}
                      </span>
                      <span>·</span>
                      <span className={cust.drinkServed ? 'text-emerald-700 font-bold' : 'opacity-65'}>
                        Drink{cust.drinkServed ? '✓' : ''}
                      </span>
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      speakEnglish(spokenText, 0.94);
                    }}
                    title="Listen to English pronunciation"
                    aria-label="Listen to English order"
                    className="p-1 rounded-lg bg-amber-100 hover:bg-amber-200 border border-[#2C1810]/40 text-[#7C2D12] transition-colors cursor-pointer"
                  >
                    <Volume2 className="w-3 h-3" />
                  </button>

                  {!cust.clarified && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onAskHint(cust.slotIndex);
                      }}
                      title="Ask a follow-up question (-6.5s patience)"
                      className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-400 hover:bg-amber-300 active:translate-y-px border border-[#2C1810] text-[10px] font-bold text-[#2C1810] transition-colors cursor-pointer"
                    >
                      <HelpCircle className="w-3 h-3" />
                      <span>Hint?</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Dialogue or Reaction */}
              {cust.reactionMessage ? (
                <p className="text-xs font-semibold text-rose-700 leading-snug py-0.5">
                  {cust.reactionMessage}
                </p>
              ) : (
                <p className="text-[11.5px] sm:text-xs text-[#2C1810] leading-snug">
                  {renderDialogueWithClues(cust, i)}
                </p>
              )}

              {/* Patience Bar */}
              <div className="mt-1.5 h-1.5 w-full bg-[#E5D5C0] rounded-full overflow-hidden border border-[#2C1810]/25">
                <div
                  className={`h-full transition-all duration-150 ${barColor}`}
                  style={{ width: `${patiencePct}%` }}
                />
              </div>

              {/* Speech bubble tail */}
              <div className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 w-4 h-4 bg-[#FFFDF8] border-r-[2.5px] border-b-[2.5px] border-[#2C1810] rotate-45" />
            </div>

            {/* First-Customer Onboarding Callout */}
            {showOnboarding && i === 0 && (
              <div
                onClick={onDismissOnboarding}
                className="mt-3 bg-[#2C1810] text-amber-50 text-[11px] rounded-xl px-3 py-2 shadow-lg border-2 border-amber-400 flex items-start gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-amber-300 block">How to Play</span>
                  <span>
                    Tap underlined words for clues or 🔊 to listen. Cook meat &amp; bread below, stack on plates, then drag to the customer!
                  </span>
                </div>
                <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
