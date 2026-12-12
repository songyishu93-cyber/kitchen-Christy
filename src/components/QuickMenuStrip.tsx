import React from 'react';
import { RECIPES } from '../data/recipes';
import { PlateIngredient, RecipeId } from '../types/game';

const SHORT_ING: Record<PlateIngredient, string> = {
  toasted_bun: 'Bun',
  toasted_sourdough: 'Sourdough',
  cooked_beef: 'Beef',
  cooked_chicken: 'Chicken',
  cheese: 'Cheddar',
  lettuce: 'Lettuce',
  tomato: 'Tomato',
  aioli: 'Aioli',
  bowl: 'Bowl',
  fries: 'Fries',
};

const ORDER: RecipeId[] = [
  'cheeseburger',
  'chicken_deluxe',
  'grilled_cheese',
  'garden_salad',
  'crispy_fries',
];

export const QuickMenuStrip: React.FC = () => {
  return (
    <div className="fixed top-12 sm:top-[52px] left-0 right-0 z-25 pointer-events-none flex justify-center px-2 pt-1">
      <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 overflow-x-auto max-w-full bg-[#2C1810]/90 backdrop-blur-xs border-2 border-amber-400/50 rounded-xl px-2.5 py-1 shadow-md">
        {ORDER.map((id) => {
          const rec = RECIPES[id];
          const formula = rec.required
            .map((r) => `${r.count > 1 ? `${r.count}×` : ''}${SHORT_ING[r.item]}`)
            .join(' + ');
          return (
            <div
              key={id}
              className="flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-[#3E2419] border border-amber-200/20 shrink-0"
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: rec.accentColor }}
              />
              <span className="text-[10.5px] font-bold text-amber-200 whitespace-nowrap">
                {rec.name.replace('Classic ', '').replace('Crispy ', '').replace('Fresh ', '').replace('Golden ', '')}:
              </span>
              <span className="text-[10px] font-medium text-amber-50/90 whitespace-nowrap">
                {formula}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
