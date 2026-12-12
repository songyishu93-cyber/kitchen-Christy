import { PlateIngredient, PlateSlot, RecipeId } from '../types/game';
import { evaluatePlateForOrder, identifyPlate } from '../data/recipes';

export function isPlateCompleteRecipe(ingredients: PlateIngredient[]): RecipeId | null {
  const identified = identifyPlate(ingredients);
  if (!identified) return null;
  const evalRes = evaluatePlateForOrder(ingredients, identified);
  return evalRes.matchQuality === 'EXACT' ? identified : null;
}

/**
 * Context-aware smart plate selector for quick-tap assembly.
 * Avoids corrupting already-completed recipes and pairs ingredients with matching bases.
 * Returns -1 when no suitable plate is free (instead of silently ruining Plate 0).
 */
export function findSmartPlateFor(plates: PlateSlot[], ingredient: PlateIngredient): number {
  const isEmpty = (p: PlateSlot) => p.ingredients.length === 0;
  const isComplete = (p: PlateSlot) => isPlateCompleteRecipe(p.ingredients) !== null;
  const count = (p: PlateSlot, item: PlateIngredient) =>
    p.ingredients.filter((x) => x === item).length;

  // Fries & Salad Bowl go strictly on an empty plate (never dumped onto an active burger/panini)
  if (ingredient === 'fries' || ingredient === 'bowl') {
    return plates.findIndex(isEmpty);
  }

  // Bread bases: pair onto waiting cooked meat/cheese plates first, then empty plate
  if (ingredient === 'toasted_bun') {
    const waitingMeat = plates.findIndex(
      (p) =>
        !isEmpty(p) &&
        !p.ingredients.includes('toasted_bun') &&
        !p.ingredients.includes('toasted_sourdough') &&
        !p.ingredients.includes('bowl') &&
        !p.ingredients.includes('fries')
    );
    if (waitingMeat !== -1) return waitingMeat;
    return plates.findIndex(isEmpty);
  }

  if (ingredient === 'toasted_sourdough') {
    const waitingCheeseOrTomato = plates.findIndex(
      (p) =>
        !isEmpty(p) &&
        !p.ingredients.includes('toasted_sourdough') &&
        !p.ingredients.includes('toasted_bun') &&
        !p.ingredients.includes('cooked_beef') &&
        !p.ingredients.includes('cooked_chicken') &&
        !p.ingredients.includes('bowl') &&
        !p.ingredients.includes('fries')
    );
    if (waitingCheeseOrTomato !== -1) return waitingCheeseOrTomato;
    return plates.findIndex(isEmpty);
  }

  // Cooked proteins: pair onto incomplete bun plate first, then empty plate, else stack on bun plate
  if (ingredient === 'cooked_beef' || ingredient === 'cooked_chicken') {
    const waitingBun = plates.findIndex(
      (p) =>
        p.ingredients.includes('toasted_bun') &&
        !p.ingredients.includes('cooked_beef') &&
        !p.ingredients.includes('cooked_chicken')
    );
    if (waitingBun !== -1) return waitingBun;
    const empty = plates.findIndex(isEmpty);
    if (empty !== -1) return empty;
    // Allow deliberate extra-meat stacking only if player keeps tapping onto an existing burger
    return plates.findIndex((p) => p.ingredients.includes('toasted_bun'));
  }

  // Cheese: prioritize incomplete panini (needs 2) or burger (needs 1)
  if (ingredient === 'cheese') {
    const paniniNeeds = plates.findIndex(
      (p) =>
        p.ingredients.includes('toasted_sourdough') &&
        count(p, 'cheese') < 2 &&
        !p.ingredients.includes('cooked_beef') &&
        !p.ingredients.includes('cooked_chicken')
    );
    if (paniniNeeds !== -1) return paniniNeeds;

    const burgerNeeds = plates.findIndex(
      (p) =>
        (p.ingredients.includes('toasted_bun') || p.ingredients.includes('cooked_beef')) &&
        !p.ingredients.includes('cooked_chicken') &&
        !p.ingredients.includes('cheese')
    );
    if (burgerNeeds !== -1) return burgerNeeds;

    const incomplete = plates.findIndex(
      (p) =>
        !isEmpty(p) &&
        !isComplete(p) &&
        !p.ingredients.includes('fries') &&
        !p.ingredients.includes('bowl')
    );
    if (incomplete !== -1) return incomplete;
    return plates.findIndex(isEmpty);
  }

  // Lettuce: prioritize Salad Bowl or Chicken Deluxe BEFORE touching burgers
  if (ingredient === 'lettuce') {
    const saladNeeds = plates.findIndex(
      (p) => p.ingredients.includes('bowl') && !p.ingredients.includes('lettuce')
    );
    if (saladNeeds !== -1) return saladNeeds;

    const chickenNeeds = plates.findIndex(
      (p) =>
        (p.ingredients.includes('cooked_chicken') || p.ingredients.includes('toasted_bun')) &&
        !p.ingredients.includes('cooked_beef') &&
        !p.ingredients.includes('lettuce') &&
        !isComplete(p)
    );
    if (chickenNeeds !== -1) return chickenNeeds;

    const partial = plates.findIndex(
      (p) =>
        !isEmpty(p) &&
        !isComplete(p) &&
        !p.ingredients.includes('fries') &&
        !p.ingredients.includes('lettuce')
    );
    if (partial !== -1) return partial;
    return plates.findIndex(isEmpty);
  }

  // Tomato: prioritize Panini or Salad Bowl
  if (ingredient === 'tomato') {
    const paniniOrSaladNeeds = plates.findIndex(
      (p) =>
        (p.ingredients.includes('toasted_sourdough') || p.ingredients.includes('bowl')) &&
        !p.ingredients.includes('tomato')
    );
    if (paniniOrSaladNeeds !== -1) return paniniOrSaladNeeds;

    const partial = plates.findIndex(
      (p) =>
        !isEmpty(p) &&
        !isComplete(p) &&
        !p.ingredients.includes('fries') &&
        !p.ingredients.includes('tomato')
    );
    if (partial !== -1) return partial;
    return plates.findIndex(isEmpty);
  }

  // Garlic Aioli: prioritize Chicken Deluxe or Salad Bowl
  if (ingredient === 'aioli') {
    const saladOrChicken = plates.findIndex(
      (p) =>
        (p.ingredients.includes('bowl') || p.ingredients.includes('cooked_chicken')) &&
        !p.ingredients.includes('aioli')
    );
    if (saladOrChicken !== -1) return saladOrChicken;

    const partial = plates.findIndex(
      (p) =>
        !isEmpty(p) &&
        !isComplete(p) &&
        !p.ingredients.includes('fries') &&
        !p.ingredients.includes('aioli')
    );
    if (partial !== -1) return partial;
    return plates.findIndex(isEmpty);
  }

  return plates.findIndex(isEmpty);
}
