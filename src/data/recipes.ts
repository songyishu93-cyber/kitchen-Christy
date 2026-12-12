import { DrinkId, PlateIngredient, RecipeId } from '../types/game';

export interface RecipeDefinition {
  id: RecipeId;
  name: string;
  price: number;
  tagline: string;
  steps: string[];
  required: { item: PlateIngredient; count: number }[];
  accentColor: string;
}

export interface DrinkDefinition {
  id: DrinkId;
  name: string;
  price: number;
  tagline: string;
  color: string;
  highlight: string;
}

export const RECIPES: Record<RecipeId, RecipeDefinition> = {
  cheeseburger: {
    id: 'cheeseburger',
    name: 'Classic Cheeseburger',
    price: 16,
    tagline: 'Juicy grilled beef & melty cheddar on a toasted brioche bun',
    steps: ['Toast Brioche Bun', 'Grill Beef Patty', 'Add Melted Cheddar'],
    required: [
      { item: 'toasted_bun', count: 1 },
      { item: 'cooked_beef', count: 1 },
      { item: 'cheese', count: 1 },
    ],
    accentColor: '#D97706',
  },
  chicken_deluxe: {
    id: 'chicken_deluxe',
    name: 'Crispy Chicken Deluxe',
    price: 18,
    tagline: 'Golden chicken fillet with crisp lettuce & rich garlic aioli',
    steps: ['Toast Brioche Bun', 'Grill Chicken Fillet', 'Add Lettuce + Garlic Aioli'],
    required: [
      { item: 'toasted_bun', count: 1 },
      { item: 'cooked_chicken', count: 1 },
      { item: 'lettuce', count: 1 },
      { item: 'aioli', count: 1 },
    ],
    accentColor: '#EA580C',
  },
  grilled_cheese: {
    id: 'grilled_cheese',
    name: 'Grilled Cheese Panini',
    price: 15,
    tagline: 'Pressed sourdough stuffed with double melted cheddar & tomato',
    steps: ['Press Sourdough', 'Add 2× Melted Cheddar', 'Add Sliced Tomato'],
    required: [
      { item: 'toasted_sourdough', count: 1 },
      { item: 'cheese', count: 2 },
      { item: 'tomato', count: 1 },
    ],
    accentColor: '#CA8A04',
  },
  garden_salad: {
    id: 'garden_salad',
    name: 'Fresh Garden Salad',
    price: 14,
    tagline: 'Light & vibrant greens with sliced tomato & creamy garlic aioli',
    steps: ['Place Salad Bowl', 'Add Fresh Lettuce', 'Add Tomato + Garlic Aioli'],
    required: [
      { item: 'bowl', count: 1 },
      { item: 'lettuce', count: 1 },
      { item: 'tomato', count: 1 },
      { item: 'aioli', count: 1 },
    ],
    accentColor: '#16A34A',
  },
  crispy_fries: {
    id: 'crispy_fries',
    name: 'Golden Fries Basket',
    price: 9,
    tagline: 'Hot, crunchy salted fries served in a bistro basket',
    steps: ['Plate Crispy Fries Basket'],
    required: [{ item: 'fries', count: 1 }],
    accentColor: '#EAB308',
  },
};

export const DRINKS: Record<DrinkId, DrinkDefinition> = {
  lemon_tea: {
    id: 'lemon_tea',
    name: 'Iced Lemon Tea',
    price: 6,
    tagline: 'Tangy, chilled citrus brew over crystal ice',
    color: '#F59E0B',
    highlight: '#FEF08A',
  },
  berry_fizz: {
    id: 'berry_fizz',
    name: 'Sparkling Berry Fizz',
    price: 7,
    tagline: 'Sweet, bubbly berry soda with lively fizz',
    color: '#DB2777',
    highlight: '#FBCFE8',
  },
  espresso: {
    id: 'espresso',
    name: 'Classic Espresso',
    price: 5,
    tagline: 'Bold, bitter dark-roast shot for instant energy',
    color: '#3E2723',
    highlight: '#A1887F',
  },
};

export interface PlateEvaluation {
  matchedRecipe: RecipeId | null;
  matchQuality: 'EXACT' | 'PARTIAL' | 'WRONG';
  reason?: string;
}

function countIngredients(list: PlateIngredient[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const item of list) {
    counts[item] = (counts[item] || 0) + 1;
  }
  return counts;
}

export function identifyPlate(ingredients: PlateIngredient[]): RecipeId | null {
  if (ingredients.length === 0) return null;
  const c = countIngredients(ingredients);

  if (c.fries && ingredients.length === 1) return 'crispy_fries';
  if (c.bowl || (c.lettuce && c.tomato && !c.toasted_bun && !c.toasted_sourdough)) {
    return 'garden_salad';
  }
  if (c.toasted_sourdough) return 'grilled_cheese';
  if (c.toasted_bun && c.cooked_chicken) return 'chicken_deluxe';
  if (c.toasted_bun && c.cooked_beef) return 'cheeseburger';
  return null;
}

export function evaluatePlateForOrder(
  ingredients: PlateIngredient[],
  expectedDish: RecipeId | null
): PlateEvaluation {
  if (!expectedDish) {
    return {
      matchedRecipe: identifyPlate(ingredients),
      matchQuality: 'WRONG',
      reason: 'only_wanted_drink',
    };
  }

  const c = countIngredients(ingredients);
  const identified = identifyPlate(ingredients);

  // Check exact match per recipe
  if (expectedDish === 'cheeseburger') {
    const hasCore = (c.toasted_bun || 0) >= 1 && (c.cooked_beef || 0) >= 1 && (c.cheese || 0) >= 1;
    const hasWrongProtein = (c.cooked_chicken || 0) > 0 || (c.toasted_sourdough || 0) > 0 || (c.bowl || 0) > 0;
    if (hasCore && !hasWrongProtein) {
      return { matchedRecipe: 'cheeseburger', matchQuality: 'EXACT' };
    }
    if ((c.toasted_bun || 0) >= 1 && (c.cooked_beef || 0) >= 1 && !hasWrongProtein) {
      return {
        matchedRecipe: 'cheeseburger',
        matchQuality: 'PARTIAL',
        reason: 'Missed the melted cheddar!',
      };
    }
    return { matchedRecipe: identified, matchQuality: 'WRONG', reason: classifyWrongReason(c, expectedDish) };
  }

  if (expectedDish === 'chicken_deluxe') {
    const hasCore =
      (c.toasted_bun || 0) >= 1 &&
      (c.cooked_chicken || 0) >= 1 &&
      (c.lettuce || 0) >= 1 &&
      (c.aioli || 0) >= 1;
    const hasWrongProtein = (c.cooked_beef || 0) > 0 || (c.toasted_sourdough || 0) > 0 || (c.bowl || 0) > 0;
    if (hasCore && !hasWrongProtein) {
      return { matchedRecipe: 'chicken_deluxe', matchQuality: 'EXACT' };
    }
    if ((c.toasted_bun || 0) >= 1 && (c.cooked_chicken || 0) >= 1 && !hasWrongProtein) {
      return {
        matchedRecipe: 'chicken_deluxe',
        matchQuality: 'PARTIAL',
        reason: 'Missing crisp lettuce or garlic aioli!',
      };
    }
    return { matchedRecipe: identified, matchQuality: 'WRONG', reason: classifyWrongReason(c, expectedDish) };
  }

  if (expectedDish === 'grilled_cheese') {
    const hasSourdough = (c.toasted_sourdough || 0) >= 1;
    const cheeseCount = c.cheese || 0;
    const hasTomato = (c.tomato || 0) >= 1;
    const hasMeatOrBun = (c.cooked_beef || 0) > 0 || (c.cooked_chicken || 0) > 0 || (c.toasted_bun || 0) > 0 || (c.bowl || 0) > 0;
    if (hasSourdough && cheeseCount >= 2 && hasTomato && !hasMeatOrBun) {
      return { matchedRecipe: 'grilled_cheese', matchQuality: 'EXACT' };
    }
    if (hasSourdough && cheeseCount >= 1 && !hasMeatOrBun) {
      return {
        matchedRecipe: 'grilled_cheese',
        matchQuality: 'PARTIAL',
        reason: cheeseCount < 2 ? 'Needed double melted cheddar!' : 'Missed the sliced tomato!',
      };
    }
    return { matchedRecipe: identified, matchQuality: 'WRONG', reason: classifyWrongReason(c, expectedDish) };
  }

  if (expectedDish === 'garden_salad') {
    const hasBowl = (c.bowl || 0) >= 1;
    const hasGreens = (c.lettuce || 0) >= 1 && (c.tomato || 0) >= 1;
    const hasAioli = (c.aioli || 0) >= 1;
    const hasHeavy =
      (c.cooked_beef || 0) > 0 ||
      (c.cooked_chicken || 0) > 0 ||
      (c.toasted_bun || 0) > 0 ||
      (c.toasted_sourdough || 0) > 0 ||
      (c.fries || 0) > 0;
    if (hasBowl && hasGreens && hasAioli && !hasHeavy) {
      return { matchedRecipe: 'garden_salad', matchQuality: 'EXACT' };
    }
    if (hasGreens && !hasHeavy) {
      return {
        matchedRecipe: 'garden_salad',
        matchQuality: 'PARTIAL',
        reason: !hasBowl ? 'Forgot the salad bowl!' : 'Needed garlic aioli dressing!',
      };
    }
    return { matchedRecipe: identified, matchQuality: 'WRONG', reason: classifyWrongReason(c, expectedDish) };
  }

  if (expectedDish === 'crispy_fries') {
    if ((c.fries || 0) >= 1 && ingredients.length === 1) {
      return { matchedRecipe: 'crispy_fries', matchQuality: 'EXACT' };
    }
    if ((c.fries || 0) >= 1) {
      return { matchedRecipe: 'crispy_fries', matchQuality: 'PARTIAL', reason: 'Just wanted plain crispy fries!' };
    }
    return { matchedRecipe: identified, matchQuality: 'WRONG', reason: classifyWrongReason(c, expectedDish) };
  }

  return { matchedRecipe: identified, matchQuality: 'WRONG', reason: 'general' };
}

function classifyWrongReason(c: Record<string, number>, expectedDish: RecipeId): string {
  if (expectedDish === 'garden_salad' && ((c.cooked_beef || 0) > 0 || (c.fries || 0) > 0 || (c.toasted_bun || 0) > 0)) {
    return 'tooHeavy';
  }
  if (expectedDish === 'cheeseburger' && (c.cooked_chicken || 0) > 0) {
    return 'wrongMeat';
  }
  if (expectedDish === 'chicken_deluxe' && (c.cooked_beef || 0) > 0) {
    return 'wrongMeat';
  }
  if (expectedDish === 'grilled_cheese' && (c.toasted_bun || 0) > 0) {
    return 'notToasted';
  }
  return 'general';
}

export const INGREDIENT_LABELS: Record<PlateIngredient, string> = {
  cooked_beef: 'Beef Patty',
  cooked_chicken: 'Chicken Fillet',
  toasted_bun: 'Toasted Bun',
  toasted_sourdough: 'Pressed Sourdough',
  bowl: 'Salad Bowl',
  lettuce: 'Fresh Lettuce',
  tomato: 'Sliced Tomato',
  cheese: 'Cheddar Cheese',
  aioli: 'Garlic Aioli',
  fries: 'Crispy Fries',
};
