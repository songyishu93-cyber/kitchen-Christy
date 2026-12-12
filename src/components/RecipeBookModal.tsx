import React from 'react';
import { X, UtensilsCrossed, Coffee } from 'lucide-react';
import { DRINKS, RECIPES } from '../data/recipes';

interface Props {
  onClose: () => void;
}

export const RecipeBookModal: React.FC<Props> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-3xl max-h-[86vh] bg-[#FDFBF7] border-[3px] border-[#2C1810] rounded-3xl shadow-[0_10px_0_#2C1810] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 bg-[#F3E5D0] border-b-2 border-[#2C1810]">
          <div className="flex items-center gap-2.5">
            <UtensilsCrossed className="w-6 h-6 text-[#B45309]" />
            <h2 className="font-display text-2xl font-bold text-[#2C1810]">
              Bistro Recipe Guide
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white hover:bg-amber-100 border-2 border-[#2C1810] text-[#2C1810] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto ledger-scroll space-y-6">
          <div>
            <h3 className="font-display text-lg font-bold text-[#7C2D12] mb-3">
              Plated Dishes (Assemble on Serving Plates)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {Object.values(RECIPES).map((recipe) => (
                <div
                  key={recipe.id}
                  className="bg-white border-2 border-[#2C1810]/25 rounded-2xl p-4"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <h4 className="font-display font-bold text-base text-[#2C1810]">
                      {recipe.name}
                    </h4>
                    <span className="font-mono-num font-bold text-sm text-emerald-700">
                      ${recipe.price}
                    </span>
                  </div>
                  <p className="text-xs text-[#5C3317] mt-1">{recipe.tagline}</p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {recipe.steps.map((step, idx) => (
                      <span
                        key={idx}
                        className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-amber-50 border border-amber-300 text-[#7C2D12]"
                      >
                        {idx + 1}. {step}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="font-display text-lg font-bold text-[#7C2D12] mb-3 flex items-center gap-2">
              <Coffee className="w-5 h-5" />
              <span>Beverage Dispenser (Tap to Pour, Drag to Customer)</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {Object.values(DRINKS).map((drink) => (
                <div
                  key={drink.id}
                  className="bg-white border-2 border-[#2C1810]/25 rounded-2xl p-3.5"
                >
                  <div className="flex items-baseline justify-between">
                    <h4 className="font-display font-bold text-sm text-[#2C1810]">
                      {drink.name}
                    </h4>
                    <span className="font-mono-num font-bold text-xs text-emerald-700">
                      ${drink.price}
                    </span>
                  </div>
                  <p className="text-xs text-[#5C3317] mt-1">{drink.tagline}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="px-6 py-3.5 bg-[#F3E5D0] border-t-2 border-[#2C1810] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-display font-bold border-2 border-[#2C1810] shadow-[0_3px_0_#2C1810] cursor-pointer"
          >
            Back to Kitchen
          </button>
        </div>
      </div>
    </div>
  );
};
