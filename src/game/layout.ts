import { ColdIngredientId, CookableId, DrinkId } from '../types/game';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface KitchenLayout {
  width: number;
  height: number;
  hudHeight: number;
  tier1End: number; // Customer counter bottom
  tier2End: number; // Prep counter bottom
  customerSlots: Rect[];
  plateSlots: Rect[];
  coldBins: { id: ColdIngredientId; rect: Rect; label: string }[];
  drinkSlots: { id: DrinkId; rect: Rect; label: string }[];
  rawBins: { id: CookableId; rect: Rect; label: string; target: 'GRILL' | 'PRESS' }[];
  grillArea: Rect;
  grillSlots: Rect[];
  pressArea: Rect;
  pressSlots: Rect[];
  trashRect: Rect;
}

export function computeKitchenLayout(width: number, height: number): KitchenLayout {
  const hudHeight = Math.max(46, Math.min(56, height * 0.065));
  const tier1End = Math.round(height * 0.42);
  const tier2End = Math.round(height * 0.68);
  const tier2H = tier2End - tier1End;
  const tier3H = height - tier2End;

  const pad = Math.max(10, Math.min(20, width * 0.015));

  // 1. Top Tier: 3 Customer Slots
  const slotW = (width - pad * 4) / 3;
  const customerSlots: Rect[] = [0, 1, 2].map((i) => ({
    x: pad + i * (slotW + pad),
    y: hudHeight + 4,
    w: slotW,
    h: tier1End - hudHeight - 8,
  }));

  // 2. Middle Tier: Plates (36%), Cold Prep (38%), Drinks (26%)
  const platesZoneW = width * 0.35;
  const coldZoneW = width * 0.39;
  const drinkZoneW = width - platesZoneW - coldZoneW;

  const plateSpacing = pad * 0.7;
  const plateW = (platesZoneW - pad * 1.4 - plateSpacing * 2) / 3;
  const plateH = Math.min(tier2H * 0.78, plateW * 0.92);
  const plateY = tier1End + (tier2H - plateH) * 0.55;
  const plateSlots: Rect[] = [0, 1, 2].map((i) => ({
    x: pad + i * (plateW + plateSpacing),
    y: plateY,
    w: plateW,
    h: plateH,
  }));

  // Cold Prep 3x2 grid
  const coldStartX = platesZoneW + pad * 0.5;
  const coldInnerW = coldZoneW - pad;
  const coldCols = 3;
  const coldRows = 2;
  const coldGapX = Math.max(6, pad * 0.55);
  const coldGapY = Math.max(6, tier2H * 0.05);
  const coldBtnW = (coldInnerW - coldGapX * (coldCols - 1)) / coldCols;
  const coldBtnH = (tier2H - coldGapY * (coldRows + 1.4)) / coldRows;
  const coldStartY = tier1End + coldGapY * 0.85;

  const coldItems: { id: ColdIngredientId; label: string }[] = [
    { id: 'bowl', label: 'Bowl' },
    { id: 'lettuce', label: 'Lettuce' },
    { id: 'tomato', label: 'Tomato' },
    { id: 'cheese', label: 'Cheddar' },
    { id: 'aioli', label: 'Aioli' },
    { id: 'fries', label: 'Fries' },
  ];

  const coldBins = coldItems.map((item, idx) => {
    const col = idx % coldCols;
    const row = Math.floor(idx / coldCols);
    return {
      id: item.id,
      label: item.label,
      rect: {
        x: coldStartX + col * (coldBtnW + coldGapX),
        y: coldStartY + row * (coldBtnH + coldGapY),
        w: coldBtnW,
        h: coldBtnH,
      },
    };
  });

  // Beverage Dispenser (3 vertical tap bays)
  const drinkStartX = platesZoneW + coldZoneW + pad * 0.4;
  const drinkInnerW = drinkZoneW - pad * 1.4;
  const drinkGap = Math.max(6, pad * 0.5);
  const drinkW = (drinkInnerW - drinkGap * 2) / 3;
  const drinkH = tier2H * 0.82;
  const drinkY = tier1End + (tier2H - drinkH) * 0.52;

  const drinkDefs: { id: DrinkId; label: string }[] = [
    { id: 'lemon_tea', label: 'Lemon Tea' },
    { id: 'berry_fizz', label: 'Berry Fizz' },
    { id: 'espresso', label: 'Espresso' },
  ];

  const drinkSlots = drinkDefs.map((d, i) => ({
    id: d.id,
    label: d.label,
    rect: {
      x: drinkStartX + i * (drinkW + drinkGap),
      y: drinkY,
      w: drinkW,
      h: drinkH,
    },
  }));

  // 3. Bottom Tier: Raw Bins (22%), Grill (37%), Panini Press (26%), Trash (15%)
  const rawZoneW = width * 0.23;
  const grillZoneW = width * 0.37;
  const pressZoneW = width * 0.26;
  const trashZoneW = width - rawZoneW - grillZoneW - pressZoneW;

  const rawGap = Math.max(6, pad * 0.5);
  const rawW = (rawZoneW - pad * 1.4 - rawGap) / 2;
  const rawH = (tier3H - rawGap * 3.2) / 2;
  const rawStartY = tier2End + rawGap * 1.1;

  const rawDefs: { id: CookableId; label: string; target: 'GRILL' | 'PRESS' }[] = [
    { id: 'raw_beef', label: 'Beef', target: 'GRILL' },
    { id: 'raw_chicken', label: 'Chicken', target: 'GRILL' },
    { id: 'raw_bun', label: 'Bun', target: 'PRESS' },
    { id: 'raw_sourdough', label: 'Sourdough', target: 'PRESS' },
  ];

  const rawBins = rawDefs.map((r, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    return {
      id: r.id,
      label: r.label,
      target: r.target,
      rect: {
        x: pad + col * (rawW + rawGap),
        y: rawStartY + row * (rawH + rawGap),
        w: rawW,
        h: rawH,
      },
    };
  });

  // Grill (3 slots)
  const grillArea: Rect = {
    x: rawZoneW + pad * 0.3,
    y: tier2End + pad * 0.7,
    w: grillZoneW - pad * 0.6,
    h: tier3H - pad * 1.4,
  };
  const grillSlotGap = Math.max(8, pad * 0.6);
  const gSlotW = (grillArea.w - grillSlotGap * 4) / 3;
  const gSlotH = grillArea.h * 0.72;
  const grillSlots: Rect[] = [0, 1, 2].map((i) => ({
    x: grillArea.x + grillSlotGap + i * (gSlotW + grillSlotGap),
    y: grillArea.y + (grillArea.h - gSlotH) * 0.54,
    w: gSlotW,
    h: gSlotH,
  }));

  // Panini / Toast Press (2 slots)
  const pressArea: Rect = {
    x: rawZoneW + grillZoneW + pad * 0.3,
    y: tier2End + pad * 0.7,
    w: pressZoneW - pad * 0.6,
    h: tier3H - pad * 1.4,
  };
  const pGap = Math.max(8, pad * 0.6);
  const pSlotW = (pressArea.w - pGap * 3) / 2;
  const pSlotH = pressArea.h * 0.72;
  const pressSlots: Rect[] = [0, 1].map((i) => ({
    x: pressArea.x + pGap + i * (pSlotW + pGap),
    y: pressArea.y + (pressArea.h - pSlotH) * 0.54,
    w: pSlotW,
    h: pSlotH,
  }));

  // Trash Bin
  const trashW = Math.min(trashZoneW - pad * 1.2, 118);
  const trashH = Math.min(tier3H - pad * 1.8, 134);
  const trashRect: Rect = {
    x: rawZoneW + grillZoneW + pressZoneW + (trashZoneW - trashW) * 0.5,
    y: tier2End + (tier3H - trashH) * 0.55,
    w: trashW,
    h: trashH,
  };

  return {
    width,
    height,
    hudHeight,
    tier1End,
    tier2End,
    customerSlots,
    plateSlots,
    coldBins,
    drinkSlots,
    rawBins,
    grillArea,
    grillSlots,
    pressArea,
    pressSlots,
    trashRect,
  };
}

export function pointInRect(x: number, y: number, r: Rect, inflate = 0): boolean {
  return (
    x >= r.x - inflate &&
    x <= r.x + r.w + inflate &&
    y >= r.y - inflate &&
    y <= r.y + r.h + inflate
  );
}

export function rectCenter(r: Rect): Point {
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}
