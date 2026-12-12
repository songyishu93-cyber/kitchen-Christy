import {
  ActiveCustomer,
  ColdIngredientId,
  CookableId,
  CustomerArchetype,
  DragPayload,
  DrinkId,
  DrinkSlot,
  FloatingText,
  GrillSlot,
  Particle,
  PlateIngredient,
  PlateSlot,
} from '../types/game';
import { KitchenLayout, pointInRect, Rect, rectCenter } from './layout';
import { DRINKS, identifyPlate } from '../data/recipes';
import { assetManager, FoodSpriteKey } from './assets';

const OUTLINE = '#2C1810';

export interface RenderState {
  time: number;
  streak: number;
  layout: KitchenLayout;
  customers: (ActiveCustomer | null)[];
  plates: PlateSlot[];
  grill: GrillSlot[];
  press: {
    id: number;
    item: 'raw_bun' | 'raw_sourdough' | null;
    elapsed: number;
    cookTime: number;
    burnTime: number;
    status: string;
    popAnim: number;
  }[];
  drinks: DrinkSlot[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  drag: DragPayload | null;
  shakeAmount: number;
  hoverPlateIdx: number | null;
  hoverCustomerIdx: number | null;
  hoverTrash: boolean;
  trashLidAngle: number;
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function fillStrokeRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string | CanvasGradient,
  stroke = OUTLINE,
  lineWidth = 2.2
) {
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (lineWidth > 0) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function drawSpriteContain(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement | undefined | null,
  cx: number,
  cy: number,
  maxW: number,
  maxH: number,
  withShadow = true
): boolean {
  if (!sprite || sprite.width === 0 || sprite.height === 0) return false;
  const scale = Math.min(maxW / sprite.width, maxH / sprite.height);
  const w = sprite.width * scale;
  const h = sprite.height * scale;
  ctx.save();
  if (withShadow) {
    ctx.shadowColor = 'rgba(20, 8, 2, 0.38)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 3;
  }
  ctx.drawImage(sprite, cx - w / 2, cy - h / 2, w, h);
  ctx.restore();
  return true;
}

export function renderKitchen(ctx: CanvasRenderingContext2D, state: RenderState) {
  const { width: W, height: H, tier1End } = state.layout;
  ctx.save();

  if (state.shakeAmount > 0.2) {
    const sx = (Math.random() - 0.5) * state.shakeAmount;
    const sy = (Math.random() - 0.5) * state.shakeAmount;
    ctx.translate(sx, sy);
  }

  // ==================== TIER 1: 3D BISTRO BACKDROP ====================
  drawBistroBackground(ctx, state);

  // ==================== 3D CUSTOMERS ====================
  state.customers.forEach((cust, i) => {
    if (!cust) return;
    const slot = state.layout.customerSlots[i];
    drawCustomer(ctx, cust, slot, tier1End, state.time, state.hoverCustomerIdx === i);
  });

  // Polished 3D Oak & Brass Service Counter Lip (glows warmly during Combo Fever!)
  const counterLipH = Math.max(14, H * 0.022);
  const isFever = state.streak >= 3;
  const lipGrad = ctx.createLinearGradient(0, tier1End - counterLipH, 0, tier1End + 6);
  lipGrad.addColorStop(0, isFever ? '#FCD34D' : '#D99B52');
  lipGrad.addColorStop(0.28, isFever ? '#F59E0B' : '#B87435');
  lipGrad.addColorStop(0.75, '#7C431C');
  lipGrad.addColorStop(1, '#3E1E0B');
  ctx.fillStyle = lipGrad;
  ctx.fillRect(0, tier1End - counterLipH, W, counterLipH + 6);
  ctx.fillStyle = isFever ? 'rgba(254, 240, 138, 0.72)' : 'rgba(255, 243, 210, 0.35)';
  ctx.fillRect(0, tier1End - counterLipH + 1, W, 3);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, tier1End - counterLipH);
  ctx.lineTo(W, tier1End - counterLipH);
  ctx.moveTo(0, tier1End + 4);
  ctx.lineTo(W, tier1End + 4);
  ctx.stroke();

  // ==================== TIER 2: 3D PREP & PLATING COUNTER ====================
  drawPrepCounterBackground(ctx, state);

  // Serving Plates
  state.plates.forEach((plate, idx) => {
    const rect = state.layout.plateSlots[idx];
    const isTarget =
      state.drag !== null &&
      !state.drag.isBurnt &&
      !state.drag.isCooking &&
      (state.drag.sourceType === 'COLD' ||
        state.drag.sourceType === 'GRILL' ||
        state.drag.sourceType === 'PRESS');
    const isHover = state.hoverPlateIdx === idx;
    drawPlateSlot(ctx, plate, rect, isTarget, isHover, state.time);
  });

  // Cold Prep Station
  drawColdPrepStation(ctx, state);

  // Beverage Dispenser
  drawBeverageDispenser(ctx, state);

  // ==================== TIER 3: 3D HOT COOKING STATION ====================
  drawHotStationBackground(ctx, state);

  // Raw Bins
  state.layout.rawBins.forEach((bin) => {
    drawRawBin(ctx, bin.id, bin.rect, bin.label);
  });

  // Cast-Iron Grill
  drawGrillStation(ctx, state);

  // Panini / Toast Press
  drawPaniniPress(ctx, state);

  // Trash Bin
  drawTrashBin(ctx, state.layout.trashRect, state.trashLidAngle, state.hoverTrash, state.drag !== null);

  // ==================== PARTICLES ====================
  drawParticles(ctx, state.particles);

  // ==================== DRAGGED ITEM OVERLAY ====================
  if (state.drag && state.drag.hasMoved) {
    drawDraggedPayload(ctx, state.drag, state.time);
  }

  // ==================== FLOATING TEXT POPUPS ====================
  drawFloatingTexts(ctx, state.floatingTexts);

  ctx.restore();
}

function drawBistroBackground(ctx: CanvasRenderingContext2D, state: RenderState) {
  const { width: W, tier1End, hudHeight } = state.layout;
  const bgImg = assetManager.assets.bistroBg;

  if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, tier1End);
    ctx.clip();

    const imgAspect = bgImg.naturalWidth / bgImg.naturalHeight;
    const areaH = tier1End;
    const areaAspect = W / areaH;
    let drawW = W;
    let drawH = areaH;
    let drawX = 0;
    let drawY = 0;
    if (areaAspect > imgAspect) {
      drawW = W;
      drawH = W / imgAspect;
      drawY = (areaH - drawH) * 0.42;
    } else {
      drawH = areaH;
      drawW = areaH * imgAspect;
      drawX = (W - drawW) * 0.5;
    }
    ctx.drawImage(bgImg, drawX, drawY, drawW, drawH);

    const scrim = ctx.createLinearGradient(0, hudHeight, 0, tier1End);
    scrim.addColorStop(0, 'rgba(44, 24, 16, 0.24)');
    scrim.addColorStop(0.55, 'rgba(44, 24, 16, 0.08)');
    scrim.addColorStop(1, 'rgba(44, 24, 16, 0.3)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, W, tier1End);
    ctx.restore();
    return;
  }

  const wallGrad = ctx.createLinearGradient(0, 0, 0, tier1End);
  wallGrad.addColorStop(0, '#4A2C1D');
  wallGrad.addColorStop(0.4, '#8B4513');
  wallGrad.addColorStop(1, '#5C3317');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, W, tier1End);
}

function drawCustomer(
  ctx: CanvasRenderingContext2D,
  cust: ActiveCustomer,
  slot: Rect,
  counterY: number,
  time: number,
  isHoverTarget: boolean
) {
  const cx = slot.x + slot.w / 2;
  const slideOffset = (1 - cust.arrivalX) * 140 + cust.leaveProgress * 180;
  const drawX = cx + (cust.slotIndex === 0 ? -slideOffset : slideOffset);

  const bob = Math.sin(time * 3.5 + cust.bobPhase) * 3;
  const breathe = 1 + Math.sin(time * 2.5 + cust.bobPhase) * 0.014;
  const impatientShake = cust.mood === 'IMPATIENT' ? Math.sin(time * 20) * 2.5 : 0;

  const charMaxH = Math.max(92, Math.min(185, slot.h * 0.62));
  const charMaxW = Math.min(slot.w * 0.78, charMaxH * 1.05);
  const spriteSize = Math.min(charMaxH, charMaxW);

  ctx.save();
  ctx.translate(drawX + impatientShake, counterY - 12 + bob);

  if (isHoverTarget) {
    const glow = ctx.createRadialGradient(0, -spriteSize * 0.5, 10, 0, -spriteSize * 0.5, spriteSize * 0.75);
    glow.addColorStop(0, 'rgba(34, 197, 94, 0.78)');
    glow.addColorStop(1, 'rgba(34, 197, 94, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -spriteSize * 0.5, spriteSize * 0.75, 0, Math.PI * 2);
    ctx.fill();
  }

  const custSprite = assetManager.assets.customers[cust.scenario.archetype];
  if (custSprite) {
    ctx.save();
    ctx.scale(breathe, 2 - breathe * 0.99);
    ctx.shadowColor = 'rgba(20, 8, 2, 0.55)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 4;

    if (cust.mood === 'DISAPPOINTED') {
      ctx.filter = 'saturate(0.65) brightness(0.92)';
    } else if (cust.mood === 'ECSTATIC') {
      ctx.filter = 'brightness(1.08) saturate(1.12)';
    }

    ctx.drawImage(
      custSprite,
      -spriteSize * 0.55,
      -spriteSize * 0.98,
      spriteSize * 1.1,
      spriteSize * 1.04
    );
    ctx.restore();

    if (cust.mood === 'IMPATIENT') {
      const dropY = -spriteSize * 0.78 + ((time * 22) % 12);
      ctx.beginPath();
      ctx.moveTo(spriteSize * 0.25, dropY - 7);
      ctx.quadraticCurveTo(spriteSize * 0.31, dropY + 2, spriteSize * 0.25, dropY + 6);
      ctx.quadraticCurveTo(spriteSize * 0.19, dropY + 2, spriteSize * 0.25, dropY - 7);
      ctx.fillStyle = '#38BDF8';
      ctx.fill();
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.8;
      ctx.stroke();
    } else if (cust.mood === 'ECSTATIC') {
      ctx.fillStyle = '#FACC15';
      [
        [-spriteSize * 0.36, -spriteSize * 0.8],
        [spriteSize * 0.36, -spriteSize * 0.75],
      ].forEach(([sx, sy]) => {
        ctx.beginPath();
        ctx.arc(sx, sy + Math.sin(time * 8) * 3, 5, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  } else {
    const sc = Math.min(1, spriteSize / 120);
    ctx.scale(sc, sc);
    drawFallbackCustomer(ctx, cust.scenario.archetype);
  }

  ctx.restore();
}

function drawFallbackCustomer(ctx: CanvasRenderingContext2D, arch: CustomerArchetype) {
  const colors: Record<CustomerArchetype, string> = {
    critic: '#7F1D1D',
    commuter: '#92400E',
    genz: '#0F766E',
    tourist: '#F59E0B',
    athlete: '#15803D',
  };
  ctx.beginPath();
  ctx.ellipse(0, -20, 38, 28, 0, 0, Math.PI * 2);
  ctx.fillStyle = colors[arch];
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -64, 26, 0, Math.PI * 2);
  ctx.fillStyle = '#F5CBA7';
  ctx.fill();
  ctx.stroke();
}

function drawPrepCounterBackground(ctx: CanvasRenderingContext2D, state: RenderState) {
  const { width: W, tier1End, tier2End } = state.layout;
  const h = tier2End - tier1End;
  const counterImg = assetManager.assets.counterBg;

  if (counterImg && counterImg.complete && counterImg.naturalWidth > 0) {
    // Draw cropped wood + cream marble 3D surface across Tier 2
    const iw = counterImg.naturalWidth;
    const ih = counterImg.naturalHeight;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, tier1End, W, h);
    ctx.clip();
    ctx.drawImage(
      counterImg,
      iw * 0.08,
      ih * 0.30,
      iw * 0.84,
      ih * 0.56,
      0,
      tier1End,
      W,
      h
    );
    // Warm overhead lighting sheen
    const sheen = ctx.createLinearGradient(0, tier1End, 0, tier2End);
    sheen.addColorStop(0, 'rgba(255, 248, 235, 0.14)');
    sheen.addColorStop(0.75, 'rgba(0, 0, 0, 0)');
    sheen.addColorStop(1, 'rgba(44, 24, 16, 0.22)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, tier1End, W, h);
    ctx.restore();
  } else {
    const prepGrad = ctx.createLinearGradient(0, tier1End, 0, tier2End);
    prepGrad.addColorStop(0, '#FDF8F0');
    prepGrad.addColorStop(0.55, '#F3E5D0');
    prepGrad.addColorStop(1, '#B38856');
    ctx.fillStyle = prepGrad;
    ctx.fillRect(0, tier1End, W, h);
  }

  // Subtle recessed plating mat around the 3 plates
  const firstPlate = state.layout.plateSlots[0];
  const lastPlate = state.layout.plateSlots[2];
  const boardX = firstPlate.x - 8;
  const boardY = tier1End + 8;
  const boardW = lastPlate.x + lastPlate.w - firstPlate.x + 16;
  const boardH = h - 18;
  fillStrokeRoundRect(
    ctx,
    boardX,
    boardY,
    boardW,
    boardH,
    14,
    'rgba(141, 85, 36, 0.22)',
    'rgba(44, 24, 16, 0.45)',
    2
  );

  // Brushed metallic trim between Tier 2 and Tier 3
  const trimGrad = ctx.createLinearGradient(0, tier2End - 6, 0, tier2End + 4);
  trimGrad.addColorStop(0, '#CBD5E1');
  trimGrad.addColorStop(0.5, '#64748B');
  trimGrad.addColorStop(1, '#1E293B');
  ctx.fillStyle = trimGrad;
  ctx.fillRect(0, tier2End - 6, W, 10);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, tier2End - 6);
  ctx.lineTo(W, tier2End - 6);
  ctx.stroke();
}

function drawPlateSlot(
  ctx: CanvasRenderingContext2D,
  plate: PlateSlot,
  rect: Rect,
  isTarget: boolean,
  isHover: boolean,
  time: number
) {
  const c = rectCenter(rect);
  const rx = rect.w * 0.47;
  const ry = rect.h * 0.4;

  ctx.save();
  if (isTarget) {
    ctx.beginPath();
    ctx.ellipse(c.x, c.y + 4, rx + 7, ry + 7, 0, 0, Math.PI * 2);
    ctx.strokeStyle = isHover ? '#16A34A' : 'rgba(245, 158, 11, 0.9)';
    ctx.lineWidth = isHover ? 4.5 : 2.5;
    ctx.setLineDash(isHover ? [] : [6, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 3D drop shadow under ceramic plate
  ctx.beginPath();
  ctx.ellipse(c.x, c.y + 8, rx * 0.96, ry * 0.92, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(25, 10, 4, 0.35)';
  ctx.fill();

  const plateImg = assetManager.assets.plate;
  if (plateImg) {
    ctx.drawImage(plateImg, c.x - rx, c.y - ry + 2, rx * 2, ry * 2);
  } else {
    ctx.beginPath();
    ctx.ellipse(c.x, c.y + 3, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }

  // Render freely stacked 3D food sprites
  if (plate.ingredients.length > 0) {
    const bounce = plate.bounceAnim > 0 ? Math.sin(plate.bounceAnim * Math.PI) * 0.16 : 0;
    const sc = Math.min(1.06, rect.w / 102) * (1 + bounce);
    ctx.save();
    ctx.translate(c.x, c.y + 3);
    ctx.scale(sc, sc);
    drawAssembledIngredients(ctx, plate.ingredients);
    ctx.restore();

    const recipe = identifyPlate(plate.ingredients);
    if (recipe) {
      const shortNames: Record<string, string> = {
        cheeseburger: 'Burger',
        chicken_deluxe: 'Chicken',
        grilled_cheese: 'Panini',
        garden_salad: 'Salad',
        crispy_fries: 'Fries',
      };
      const tag = shortNames[recipe];
      if (tag) {
        // Check if dish meets exact requirements for green completion badge
        const counts: Record<string, number> = {};
        for (const ing of plate.ingredients) counts[ing] = (counts[ing] || 0) + 1;
        const isDone =
          (recipe === 'cheeseburger' && (counts.cheese || 0) >= 1) ||
          (recipe === 'chicken_deluxe' && (counts.lettuce || 0) >= 1 && (counts.aioli || 0) >= 1) ||
          (recipe === 'grilled_cheese' && (counts.cheese || 0) >= 2 && (counts.tomato || 0) >= 1) ||
          (recipe === 'garden_salad' && (counts.bowl || 0) >= 1 && (counts.lettuce || 0) >= 1 && (counts.tomato || 0) >= 1 && (counts.aioli || 0) >= 1) ||
          recipe === 'crispy_fries';

        const pulse = isDone ? 1 + Math.sin(time * 5) * 0.03 : 1;
        ctx.save();
        ctx.translate(c.x, rect.y + rect.h - 3);
        ctx.scale(pulse, pulse);
        fillStrokeRoundRect(
          ctx,
          -34,
          -14,
          68,
          17,
          6,
          isDone ? '#DCFCE7' : '#FEF3C7',
          isDone ? '#15803D' : OUTLINE,
          1.8
        );
        ctx.fillStyle = isDone ? '#14532D' : OUTLINE;
        ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(isDone ? `✓ ${tag}` : `${tag}...`, 0, -2);
        ctx.restore();
      }
    }

    // Small 1-tap clear plate badge on top-right corner
    const clearX = rect.x + rect.w - 11;
    const clearY = rect.y + 11;
    ctx.save();
    ctx.beginPath();
    ctx.arc(clearX, clearY, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#FEE2E2';
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#B91C1C';
    ctx.font = '700 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('×', clearX, clearY + 4);
    ctx.restore();
  }
  ctx.restore();
}

export function drawAssembledIngredients(ctx: CanvasRenderingContext2D, ingredients: PlateIngredient[]) {
  const counts: Record<string, number> = {};
  for (const item of ingredients) {
    counts[item] = (counts[item] || 0) + 1;
  }

  const bunCount = counts.toasted_bun || 0;
  const sourdoughCount = counts.toasted_sourdough || 0;
  const beefCount = counts.cooked_beef || 0;
  const chickenCount = counts.cooked_chicken || 0;
  const cheeseCount = counts.cheese || 0;
  const lettuceCount = counts.lettuce || 0;
  const tomatoCount = counts.tomato || 0;
  const aioliCount = counts.aioli || 0;
  const bowlCount = counts.bowl || 0;
  const friesCount = counts.fries || 0;

  const foods = assetManager.assets.foods;

  // 1. Pure Fries Basket
  if (friesCount > 0 && bunCount === 0 && sourdoughCount === 0 && bowlCount === 0 && beefCount === 0 && chickenCount === 0) {
    if (!drawSpriteContain(ctx, foods.fries, 0, -4, 72, 62)) {
      drawFriesBasketFallback(ctx, 0, 0);
    }
    return;
  }

  // 2. Salad Bowl
  if (
    bowlCount > 0 ||
    (bunCount === 0 && sourdoughCount === 0 && beefCount === 0 && chickenCount === 0 && (lettuceCount > 0 || tomatoCount > 0 || aioliCount > 0))
  ) {
    if (!drawSpriteContain(ctx, foods.bowl, 0, 2, 74, 54)) {
      ctx.beginPath();
      ctx.ellipse(0, 2, 34, 16, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#D97706';
      ctx.fill();
    }
    if (lettuceCount > 0) {
      drawSpriteContain(ctx, foods.lettuce, 0, -6, 62, 42);
    }
    if (tomatoCount > 0) {
      drawSpriteContain(ctx, foods.tomato, 0, -10, 54, 36);
    }
    if (aioliCount > 0) {
      drawAioliDrizzle(ctx, 0, -13);
    }
    return;
  }

  // 3. Free-Stacking Burger / Panini / Multi-Meat Tower using 3D Sprites!
  let y = 11;
  const bunSprite = foods.toasted_bun;
  const sourdoughSprite = foods.toasted_sourdough;

  // Bottom Bread Base
  if (sourdoughCount > 0) {
    if (!drawSpriteContain(ctx, sourdoughSprite, 0, y, 68, 36)) {
      drawSourdoughFallback(ctx, 0, y);
    }
    y -= 9;
  } else if (bunCount > 0) {
    if (bunSprite) {
      // Draw bottom half of 3D sesame bun as the base
      const sc = Math.min(68 / bunSprite.width, 46 / bunSprite.height);
      const dw = bunSprite.width * sc;
      const dh = bunSprite.height * sc;
      ctx.save();
      ctx.beginPath();
      ctx.rect(-dw / 2 - 4, y - dh * 0.1, dw + 8, dh * 0.6);
      ctx.clip();
      ctx.drawImage(bunSprite, -dw / 2, y - dh * 0.48, dw, dh);
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.ellipse(0, y, 30, 10, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#D97706';
      ctx.fill();
    }
    y -= 9;
  }

  // Stack ALL meats & cheeses cleanly
  const totalMeats = beefCount + chickenCount;
  let remBeef = beefCount;
  let remChicken = chickenCount;
  let remCheese = cheeseCount;

  while (remBeef > 0 || remChicken > 0) {
    if (remBeef > 0) {
      if (!drawSpriteContain(ctx, foods.cooked_beef, 0, y, 64, 34)) {
        drawBeefPattyFallback(ctx, 0, y);
      }
      y -= 9;
      remBeef--;
    }
    if (remChicken > 0) {
      if (!drawSpriteContain(ctx, foods.cooked_chicken, 0, y, 64, 34)) {
        drawChickenFallback(ctx, 0, y);
      }
      y -= 9;
      remChicken--;
    }
    if (remCheese > 0) {
      if (!drawSpriteContain(ctx, foods.cheese, 0, y + 1, 62, 32)) {
        drawCheeseFallback(ctx, 0, y);
      }
      y -= 5;
      remCheese--;
    }
  }

  for (let i = 0; i < Math.min(3, remCheese); i++) {
    if (!drawSpriteContain(ctx, foods.cheese, 0, y, 62, 32)) {
      drawCheeseFallback(ctx, 0, y);
    }
    y -= 6;
  }

  if (lettuceCount > 0) {
    drawSpriteContain(ctx, foods.lettuce, 0, y, 62, 32);
    y -= 6;
  }
  if (tomatoCount > 0) {
    drawSpriteContain(ctx, foods.tomato, 0, y, 56, 30);
    y -= 6;
  }
  if (aioliCount > 0) {
    drawAioliDrizzle(ctx, 0, y + 2);
    y -= 4;
  }
  if (friesCount > 0) {
    drawSpriteContain(ctx, foods.fries, 24, 2, 42, 40);
  }

  // Cap with Top Bread once fillings are stacked (or 2+ breads)
  const hasFillings = totalMeats > 0 || cheeseCount > 0 || lettuceCount > 0 || tomatoCount > 0 || aioliCount > 0;
  if (sourdoughCount > 0 && (hasFillings || sourdoughCount > 1)) {
    if (!drawSpriteContain(ctx, sourdoughSprite, 0, y - 3, 68, 36)) {
      drawSourdoughFallback(ctx, 0, y - 3);
    }
  } else if (bunCount > 0 && (hasFillings || bunCount > 1)) {
    if (bunSprite) {
      const sc = Math.min(68 / bunSprite.width, 46 / bunSprite.height);
      const dw = bunSprite.width * sc;
      const dh = bunSprite.height * sc;
      ctx.save();
      ctx.shadowColor = 'rgba(20, 8, 2, 0.32)';
      ctx.shadowBlur = 5;
      ctx.shadowOffsetY = 2;
      ctx.beginPath();
      ctx.rect(-dw / 2 - 4, y - dh * 0.72, dw + 8, dh * 0.72);
      ctx.clip();
      ctx.drawImage(bunSprite, -dw / 2, y - dh * 0.72, dw, dh);
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(0, y, 30, Math.PI, 0);
      ctx.fillStyle = '#F59E0B';
      ctx.fill();
    }
  }
}

function drawBeefPattyFallback(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.beginPath();
  ctx.ellipse(x, y, 28, 10, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#5C3317';
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawChickenFallback(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.beginPath();
  ctx.ellipse(x, y, 28, 11, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#EA580C';
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawCheeseFallback(ctx: CanvasRenderingContext2D, x: number, y: number) {
  fillStrokeRoundRect(ctx, x - 26, y - 4, 52, 8, 3, '#FACC15', OUTLINE, 1.8);
}

function drawSourdoughFallback(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.beginPath();
  ctx.ellipse(x, y, 30, 10, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#FDE68A';
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawAioliDrizzle(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.strokeStyle = '#FFFBEB';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(44, 24, 16, 0.35)';
  ctx.shadowBlur = 3;
  ctx.shadowOffsetY = 1.5;
  ctx.beginPath();
  ctx.moveTo(x - 18, y);
  ctx.bezierCurveTo(x - 8, y - 6, x + 8, y + 6, x + 18, y - 1);
  ctx.stroke();
  ctx.restore();
}

function drawFriesBasketFallback(ctx: CanvasRenderingContext2D, x: number, y: number) {
  fillStrokeRoundRect(ctx, x - 20, y - 8, 40, 22, 6, '#DC2626', OUTLINE, 2);
}

function drawColdPrepStation(ctx: CanvasRenderingContext2D, state: RenderState) {
  const bins = state.layout.coldBins;
  const minX = bins[0].rect.x - 7;
  const minY = bins[0].rect.y - 7;
  const maxX = bins[2].rect.x + bins[2].rect.w + 7;
  const maxY = bins[5].rect.y + bins[5].rect.h + 7;

  // 3D Stainless Steel Recessed Well
  ctx.save();
  ctx.shadowColor = 'rgba(20, 8, 2, 0.35)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 4;
  const trayGrad = ctx.createLinearGradient(minX, minY, minX, maxY);
  trayGrad.addColorStop(0, '#F1F5F9');
  trayGrad.addColorStop(0.5, '#94A3B8');
  trayGrad.addColorStop(1, '#475569');
  fillStrokeRoundRect(ctx, minX, minY, maxX - minX, maxY - minY, 13, trayGrad, OUTLINE, 2.5);
  ctx.restore();

  bins.forEach((bin) => {
    const r = bin.rect;
    // Outer metal pan rim
    const rimGrad = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
    rimGrad.addColorStop(0, '#FFFFFF');
    rimGrad.addColorStop(0.7, '#CBD5E1');
    rimGrad.addColorStop(1, '#94A3B8');
    fillStrokeRoundRect(ctx, r.x, r.y, r.w, r.h, 9, rimGrad, '#334155', 1.8);

    // Inner chilled pan depression
    const innerGrad = ctx.createLinearGradient(r.x + 3, r.y + 3, r.x + 3, r.y + r.h - 15);
    innerGrad.addColorStop(0, '#CBD5E1');
    innerGrad.addColorStop(0.25, '#F8FAFC');
    innerGrad.addColorStop(1, '#E2E8F0');
    fillStrokeRoundRect(ctx, r.x + 3.5, r.y + 3.5, r.w - 7, r.h - 17, 6, innerGrad, 'rgba(71,85,105,0.45)', 1);

    const c = rectCenter(r);
    const sprite = assetManager.assets.foods[bin.id];
    if (!drawSpriteContain(ctx, sprite, c.x, c.y - 7, r.w * 0.78, r.h * 0.58)) {
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(c.x, c.y - 6, 14, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = OUTLINE;
    ctx.font = `700 ${Math.max(9, Math.min(11, Math.round(r.w * 0.14)))}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(bin.label, c.x, r.y + r.h - 4);
  });
}

function drawBeverageDispenser(ctx: CanvasRenderingContext2D, state: RenderState) {
  const slots = state.layout.drinkSlots;
  const minX = slots[0].rect.x - 7;
  const minY = slots[0].rect.y - 7;
  const maxX = slots[2].rect.x + slots[2].rect.w + 7;
  const maxY = slots[2].rect.y + slots[2].rect.h + 7;

  // 3D Chrome & Dark Espresso Machine Housing
  ctx.save();
  ctx.shadowColor = 'rgba(20, 8, 2, 0.4)';
  ctx.shadowBlur = 9;
  ctx.shadowOffsetY = 4;
  const bodyGrad = ctx.createLinearGradient(minX, minY, minX, maxY);
  bodyGrad.addColorStop(0, '#F1F5F9');
  bodyGrad.addColorStop(0.18, '#94A3B8');
  bodyGrad.addColorStop(0.82, '#475569');
  bodyGrad.addColorStop(1, '#1E293B');
  fillStrokeRoundRect(ctx, minX, minY, maxX - minX, maxY - minY, 13, bodyGrad, OUTLINE, 2.5);
  ctx.restore();

  slots.forEach((slotCfg, idx) => {
    const drinkState = state.drinks[idx];
    const r = slotCfg.rect;
    const def = DRINKS[slotCfg.id];

    // Recessed bay with metallic inner gradient
    const bayGrad = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h);
    bayGrad.addColorStop(0, '#0F172A');
    bayGrad.addColorStop(0.5, '#1E293B');
    bayGrad.addColorStop(1, '#0F172A');
    fillStrokeRoundRect(ctx, r.x, r.y, r.w, r.h, 9, bayGrad, '#334155', 1.8);

    const cx = r.x + r.w / 2;
    // Glowing 3D Tap Nozzle
    fillStrokeRoundRect(ctx, cx - 11, r.y + 4, 22, 11, 4, def.color, OUTLINE, 2);
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(cx - 3, r.y + 15, 6, 7);

    // Chrome drip grate at bottom
    ctx.fillStyle = '#475569';
    ctx.fillRect(r.x + 5, r.y + r.h - 16, r.w - 10, 3);

    if (drinkState.status === 'POURING') {
      const streamGrad = ctx.createLinearGradient(cx - 2, r.y + 22, cx + 2, r.y + r.h - 22);
      streamGrad.addColorStop(0, def.highlight);
      streamGrad.addColorStop(1, def.color);
      ctx.fillStyle = streamGrad;
      ctx.fillRect(cx - 2.5, r.y + 22, 5, r.h - 44);
    }

    const cupW = Math.min(48, r.w * 0.74);
    const cupH = Math.min(62, r.h * 0.58);
    const cupCenterY = r.y + r.h - cupH / 2 - 16;
    const fillRatio =
      drinkState.status === 'READY'
        ? 1
        : drinkState.status === 'POURING'
        ? Math.min(1, drinkState.progress / drinkState.pourTime)
        : 0;

    drawDrinkCupGraphic(ctx, cx, cupCenterY, cupW, cupH, slotCfg.id, fillRatio, state.time);

    if (drinkState.status === 'READY') {
      const readyGlow = 0.75 + Math.sin(state.time * 6) * 0.25;
      ctx.fillStyle = `rgba(74, 222, 128, ${readyGlow})`;
    } else {
      ctx.fillStyle = '#CBD5E1';
    }
    ctx.font = `700 ${Math.max(8, Math.min(10, Math.round(r.w * 0.14)))}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(
      drinkState.status === 'READY'
        ? 'READY!'
        : drinkState.status === 'POURING'
        ? 'POURING'
        : slotCfg.label.split(' ')[1] || slotCfg.label,
      cx,
      r.y + r.h - 4
    );
  });
}

export function drawDrinkCupGraphic(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  cupW: number,
  cupH: number,
  id: DrinkId,
  fillRatio: number,
  time: number
) {
  const sprite = assetManager.assets.drinks[id];
  if (sprite && sprite.width > 0) {
    const sc = Math.min(cupW / sprite.width, cupH / sprite.height);
    const dw = sprite.width * sc;
    const dh = sprite.height * sc;
    const topY = cy - dh / 2;
    const botY = cy + dh / 2;

    // Empty ghost glass outline first
    ctx.save();
    ctx.globalAlpha = 0.25;
    ctx.filter = 'grayscale(1) brightness(1.4)';
    ctx.drawImage(sprite, cx - dw / 2, topY, dw, dh);
    ctx.restore();

    if (fillRatio > 0.02) {
      ctx.save();
      const clipTop = botY - dh * fillRatio;
      ctx.beginPath();
      ctx.rect(cx - dw / 2 - 2, clipTop, dw + 4, dh * fillRatio + 2);
      ctx.clip();
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 6;
      ctx.drawImage(sprite, cx - dw / 2, topY, dw, dh);
      ctx.restore();
    }
    return;
  }

  // Fallback vector cup while loading
  const def = DRINKS[id];
  const botW = cupW * 0.72;
  const topY = cy - cupH / 2;
  const botY = cy + cupH / 2;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - cupW / 2, topY);
  ctx.lineTo(cx + cupW / 2, topY);
  ctx.lineTo(cx + botW / 2, botY);
  ctx.lineTo(cx - botW / 2, botY);
  ctx.closePath();
  ctx.fillStyle = fillRatio > 0.1 ? def.color : 'rgba(255,255,255,0.22)';
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;
  ctx.stroke();
  void time;
  ctx.restore();
}

function drawHotStationBackground(ctx: CanvasRenderingContext2D, state: RenderState) {
  const { width: W, height: H, tier2End } = state.layout;
  const grillImg = assetManager.assets.grillBg;

  if (grillImg && grillImg.complete && grillImg.naturalWidth > 0) {
    // Tile / stretch the brushed stainless steel left portion of grillBg across Tier 3
    const iw = grillImg.naturalWidth;
    const ih = grillImg.naturalHeight;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, tier2End, W, H - tier2End);
    ctx.clip();
    ctx.drawImage(
      grillImg,
      iw * 0.06,
      ih * 0.42,
      iw * 0.28,
      ih * 0.44,
      0,
      tier2End,
      W,
      H - tier2End
    );
    ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.fillRect(0, tier2End, W, H - tier2End);
    ctx.restore();
    return;
  }

  const steelGrad = ctx.createLinearGradient(0, tier2End, 0, H);
  steelGrad.addColorStop(0, '#64748B');
  steelGrad.addColorStop(0.35, '#475569');
  steelGrad.addColorStop(1, '#1E293B');
  ctx.fillStyle = steelGrad;
  ctx.fillRect(0, tier2End, W, H - tier2End);
}

function drawRawBin(ctx: CanvasRenderingContext2D, id: CookableId, rect: Rect, label: string) {
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 3;
  const trayG = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
  trayG.addColorStop(0, '#F1F5F9');
  trayG.addColorStop(0.55, '#CBD5E1');
  trayG.addColorStop(1, '#64748B');
  fillStrokeRoundRect(ctx, rect.x, rect.y, rect.w, rect.h, 11, trayG, OUTLINE, 2.3);
  ctx.restore();

  const wellG = ctx.createLinearGradient(rect.x + 5, rect.y + 5, rect.x + 5, rect.y + rect.h - 18);
  wellG.addColorStop(0, '#CBD5E1');
  wellG.addColorStop(0.25, '#F8FAFC');
  wellG.addColorStop(1, '#E2E8F0');
  fillStrokeRoundRect(ctx, rect.x + 5, rect.y + 5, rect.w - 10, rect.h - 21, 7, wellG, '#64748B', 1.4);

  const c = rectCenter(rect);
  const sprite = assetManager.assets.foods[id];
  if (!drawSpriteContain(ctx, sprite, c.x, c.y - 6, rect.w * 0.78, rect.h * 0.56)) {
    ctx.fillStyle = id === 'raw_beef' ? '#DC2626' : '#FDBA74';
    ctx.beginPath();
    ctx.arc(c.x, c.y - 6, 14, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = OUTLINE;
  ctx.font = `700 ${Math.max(9, Math.min(11, Math.round(rect.w * 0.14)))}px "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(label, c.x, rect.y + rect.h - 4);
}

function drawGrillStation(ctx: CanvasRenderingContext2D, state: RenderState) {
  const area = state.layout.grillArea;
  const isHotTarget = state.drag?.sourceType === 'RAW_BIN' && state.drag.hasMoved;
  fillStrokeRoundRect(
    ctx,
    area.x,
    area.y,
    area.w,
    area.h,
    14,
    '#1F2937',
    isHotTarget ? '#F59E0B' : OUTLINE,
    isHotTarget ? 3.5 : 3
  );

  const grillImg = assetManager.assets.grillBg;
  if (grillImg && grillImg.complete && grillImg.naturalWidth > 0) {
    const iw = grillImg.naturalWidth;
    const ih = grillImg.naturalHeight;
    ctx.save();
    roundRectPath(ctx, area.x + 4, area.y + 20, area.w - 8, area.h - 24, 10);
    ctx.clip();
    ctx.drawImage(
      grillImg,
      iw * 0.45,
      ih * 0.30,
      iw * 0.44,
      ih * 0.38,
      area.x + 4,
      area.y + 20,
      area.w - 8,
      area.h - 24
    );
    ctx.restore();
  }

  ctx.fillStyle = '#FCD34D';
  ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CAST-IRON GRILL', area.x + area.w / 2, area.y + 15);

  state.grill.forEach((slot, i) => {
    const r = state.layout.grillSlots[i];
    fillStrokeRoundRect(
      ctx,
      r.x,
      r.y,
      r.w,
      r.h,
      10,
      'rgba(17, 24, 39, 0.25)',
      'rgba(245, 158, 11, 0.35)',
      1.8
    );

    if (slot.item) {
      const c = rectCenter(r);
      const pop = 1 + (slot.popAnim > 0 ? Math.sin(slot.popAnim * Math.PI) * 0.15 : 0);
      const cookedKeyMap: Record<CookableId, FoodSpriteKey> = {
        raw_beef: slot.status === 'COOKING' ? 'raw_beef' : 'cooked_beef',
        raw_chicken: slot.status === 'COOKING' ? 'raw_chicken' : 'cooked_chicken',
        raw_bun: slot.status === 'COOKING' ? 'raw_bun' : 'toasted_bun',
        raw_sourdough: slot.status === 'COOKING' ? 'raw_sourdough' : 'toasted_sourdough',
      };
      const sprite = assetManager.assets.foods[cookedKeyMap[slot.item]];

      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(pop, pop);
      if (slot.status === 'BURNT') {
        ctx.filter = 'brightness(0.22) contrast(1.4)';
      } else if (slot.status === 'BURNING') {
        ctx.filter = 'brightness(0.65) sepia(0.4)';
      }
      if (!drawSpriteContain(ctx, sprite, 0, 0, r.w * 0.85, r.h * 0.78)) {
        ctx.beginPath();
        ctx.ellipse(0, 0, 26, 12, 0, 0, Math.PI * 2);
        ctx.fillStyle = slot.status === 'BURNT' ? '#1C1917' : '#9A3412';
        ctx.fill();
      }
      ctx.restore();

      drawCookProgressRing(ctx, r.x + r.w - 16, r.y + 16, slot.status, slot.elapsed, slot.cookTime, slot.burnTime, state.time);
    }
  });
}

function drawPaniniPress(ctx: CanvasRenderingContext2D, state: RenderState) {
  const area = state.layout.pressArea;
  const isBreadTarget =
    state.drag?.sourceType === 'RAW_BIN' &&
    state.drag.hasMoved &&
    (state.drag.ingredient === 'raw_bun' || state.drag.ingredient === 'raw_sourdough');

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  const housingGrad = ctx.createLinearGradient(area.x, area.y, area.x, area.y + area.h);
  housingGrad.addColorStop(0, '#64748B');
  housingGrad.addColorStop(0.25, '#334155');
  housingGrad.addColorStop(1, '#0F172A');
  fillStrokeRoundRect(
    ctx,
    area.x,
    area.y,
    area.w,
    area.h,
    14,
    housingGrad,
    isBreadTarget ? '#FACC15' : OUTLINE,
    isBreadTarget ? 3.5 : 3
  );
  ctx.restore();

  ctx.fillStyle = '#FDE68A';
  ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TOAST & PANINI PRESS', area.x + area.w / 2, area.y + 15);

  state.press.forEach((slot, i) => {
    const r = state.layout.pressSlots[i];
    const plateGrad = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
    plateGrad.addColorStop(0, '#334155');
    plateGrad.addColorStop(0.5, '#1E293B');
    plateGrad.addColorStop(1, '#0F172A');
    fillStrokeRoundRect(ctx, r.x, r.y, r.w, r.h, 10, plateGrad, '#0F172A', 2);

    // 3D cast grill ridges with warm heat reflection
    for (let py = r.y + 10; py < r.y + r.h - 8; py += 9) {
      ctx.strokeStyle = slot.item && slot.status !== 'BURNT' ? 'rgba(245, 158, 11, 0.35)' : '#475569';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(r.x + 6, py);
      ctx.lineTo(r.x + r.w - 6, py);
      ctx.stroke();
    }

    if (slot.item) {
      const c = rectCenter(r);
      const key: FoodSpriteKey =
        slot.item === 'raw_bun'
          ? slot.status === 'COOKING'
            ? 'raw_bun'
            : 'toasted_bun'
          : slot.status === 'COOKING'
          ? 'raw_sourdough'
          : 'toasted_sourdough';

      ctx.save();
      ctx.translate(c.x, c.y + 2);
      if (slot.status === 'BURNT') ctx.filter = 'brightness(0.22)';
      else if (slot.status === 'BURNING') ctx.filter = 'brightness(0.65)';
      if (!drawSpriteContain(ctx, assetManager.assets.foods[key], 0, 0, r.w * 0.85, r.h * 0.78)) {
        drawSourdoughFallback(ctx, 0, 0);
      }
      ctx.restore();

      // Semi-transparent 3D top press clamp bars so Bun vs Sourdough stays clearly visible underneath!
      if (slot.status === 'COOKING') {
        const squash = Math.sin(state.time * 12) * 1.2;
        fillStrokeRoundRect(
          ctx,
          r.x + 6,
          r.y + 5 + squash,
          r.w - 12,
          r.h * 0.24,
          7,
          'rgba(203, 213, 225, 0.88)',
          OUTLINE,
          2
        );
        fillStrokeRoundRect(
          ctx,
          r.x + r.w * 0.3,
          r.y + 1 + squash,
          r.w * 0.4,
          6,
          3,
          '#D97706',
          OUTLINE,
          1.6
        );
      }

      drawCookProgressRing(ctx, r.x + r.w - 16, r.y + 16, slot.status, slot.elapsed, slot.cookTime, slot.burnTime, state.time);
    }
  });
}

function drawCookProgressRing(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  status: string,
  elapsed: number,
  cookTime: number,
  burnTime: number,
  time: number
) {
  const rad = 12;
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, rad, 0, Math.PI * 2);
  ctx.fillStyle = '#0F172A';
  ctx.fill();

  if (status === 'COOKING') {
    const pct = Math.min(1, elapsed / cookTime);
    ctx.beginPath();
    ctx.arc(x, y, rad - 2, -Math.PI / 2, -Math.PI / 2 + pct * Math.PI * 2);
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 3.5;
    ctx.stroke();
  } else if (status === 'READY') {
    ctx.beginPath();
    ctx.arc(x, y, rad - 2, 0, Math.PI * 2);
    ctx.strokeStyle = '#22C55E';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 5, y);
    ctx.lineTo(x - 1, y + 4);
    ctx.lineTo(x + 5, y - 4);
    ctx.strokeStyle = '#4ADE80';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  } else if (status === 'BURNING') {
    const pct = Math.min(1, (elapsed - cookTime) / (burnTime - cookTime));
    const blink = Math.sin(time * 16) > 0;
    ctx.beginPath();
    ctx.arc(x, y, rad - 2, -Math.PI / 2, -Math.PI / 2 + pct * Math.PI * 2);
    ctx.strokeStyle = blink ? '#EF4444' : '#FCA5A5';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.fillStyle = '#EF4444';
    ctx.font = '700 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', x, y + 4);
  } else if (status === 'BURNT') {
    ctx.fillStyle = '#EF4444';
    ctx.font = '700 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✕', x, y + 4);
  }
  ctx.restore();
}

function drawTrashBin(
  ctx: CanvasRenderingContext2D,
  rect: Rect,
  lidAngle: number,
  isHover: boolean,
  isDragging: boolean
) {
  const cx = rect.x + rect.w / 2;
  const bodyW = rect.w * 0.72;
  const bodyH = rect.h * 0.62;
  const bodyY = rect.y + rect.h * 0.3;

  ctx.save();
  if (isHover) {
    ctx.beginPath();
    ctx.arc(cx, rect.y + rect.h / 2, rect.w * 0.6, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(239, 68, 68, 0.3)';
    ctx.fill();
  }

  // 3D Cylindrical Metallic Body
  const binGrad = ctx.createLinearGradient(cx - bodyW / 2, bodyY, cx + bodyW / 2, bodyY);
  if (isHover) {
    binGrad.addColorStop(0, '#DC2626');
    binGrad.addColorStop(0.35, '#F87171');
    binGrad.addColorStop(1, '#991B1B');
  } else {
    binGrad.addColorStop(0, '#64748B');
    binGrad.addColorStop(0.32, '#E2E8F0');
    binGrad.addColorStop(0.75, '#94A3B8');
    binGrad.addColorStop(1, '#475569');
  }

  ctx.beginPath();
  ctx.moveTo(cx - bodyW / 2, bodyY);
  ctx.lineTo(cx + bodyW / 2, bodyY);
  ctx.lineTo(cx + bodyW * 0.42, bodyY + bodyH);
  ctx.lineTo(cx - bodyW * 0.42, bodyY + bodyH);
  ctx.closePath();
  ctx.fillStyle = binGrad;
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(44, 24, 16, 0.28)';
  ctx.lineWidth = 2;
  [-bodyW * 0.18, 0, bodyW * 0.18].forEach((ox) => {
    ctx.beginPath();
    ctx.moveTo(cx + ox, bodyY + 8);
    ctx.lineTo(cx + ox * 0.85, bodyY + bodyH - 8);
    ctx.stroke();
  });

  ctx.save();
  ctx.translate(cx - bodyW * 0.52, bodyY - 2);
  ctx.rotate(-lidAngle * 0.85);
  fillStrokeRoundRect(ctx, 0, -10, bodyW * 1.04, 11, 5, isDragging ? '#E2E8F0' : '#94A3B8', OUTLINE, 2.5);
  fillStrokeRoundRect(ctx, bodyW * 0.38, -16, bodyW * 0.28, 6, 3, '#475569', OUTLINE, 2);
  ctx.restore();

  ctx.fillStyle = '#E2E8F0';
  ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TRASH', cx, bodyY + bodyH + 14);
  ctx.restore();
}

function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]) {
  particles.forEach((p) => {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.alpha);
    ctx.fillStyle = p.color;
    if (p.kind === 'star') {
      ctx.translate(p.x, p.y);
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = (i * 4 * Math.PI) / 5 - Math.PI / 2;
        const r = p.size;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  });
}

function drawDraggedPayload(ctx: CanvasRenderingContext2D, drag: DragPayload, time: number) {
  ctx.save();
  ctx.translate(drag.x, drag.y);

  ctx.beginPath();
  ctx.ellipse(0, 22, 28, 10, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(44, 24, 16, 0.28)';
  ctx.fill();

  ctx.scale(1.18, 1.18);

  if (drag.sourceType === 'PLATE' && drag.plateIngredients) {
    const plateImg = assetManager.assets.plate;
    if (plateImg) {
      ctx.drawImage(plateImg, -38, -20, 76, 48);
    } else {
      ctx.beginPath();
      ctx.ellipse(0, 6, 36, 18, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
    }
    drawAssembledIngredients(ctx, drag.plateIngredients);
  } else if (drag.sourceType === 'DRINK' && drag.drinkId) {
    drawDrinkCupGraphic(ctx, 0, 0, 44, 58, drag.drinkId, 1, time);
  } else if (drag.ingredient) {
    const sprite = assetManager.assets.foods[drag.ingredient as FoodSpriteKey];
    ctx.save();
    if (drag.isBurnt) ctx.filter = 'brightness(0.22) contrast(1.4)';
    if (!drawSpriteContain(ctx, sprite, 0, 0, 64, 56)) {
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fillStyle = drag.isBurnt ? '#1C1917' : '#F59E0B';
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore();
}

function drawFloatingTexts(ctx: CanvasRenderingContext2D, texts: FloatingText[]) {
  texts.forEach((ft) => {
    const progress = 1 - ft.life / ft.maxLife;
    const alpha = progress > 0.7 ? (1 - progress) / 0.3 : 1;
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.translate(ft.x, ft.y);
    ctx.scale(ft.scale, ft.scale);
    ctx.font = '700 22px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = OUTLINE;
    ctx.strokeText(ft.text, 0, 0);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, 0, 0);

    if (ft.subtext) {
      ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
      ctx.lineWidth = 3.5;
      ctx.strokeText(ft.subtext, 0, 18);
      ctx.fillStyle = '#FEF08A';
      ctx.fillText(ft.subtext, 0, 18);
    }
    ctx.restore();
  });
}

export { pointInRect };
