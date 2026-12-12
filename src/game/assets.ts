import { CustomerArchetype, DrinkId, PlateIngredient } from '../types/game';

export type FoodSpriteKey =
  | PlateIngredient
  | 'raw_beef'
  | 'raw_chicken'
  | 'raw_bun'
  | 'raw_sourdough';

export interface GameAssets {
  bistroBg: HTMLImageElement | null;
  counterBg: HTMLImageElement | null;
  grillBg: HTMLImageElement | null;
  plate: HTMLCanvasElement | null;
  thief: HTMLCanvasElement | null;
  thiefDataUrl: string | null;
  customers: Record<CustomerArchetype, HTMLCanvasElement | null>;
  foods: Partial<Record<FoodSpriteKey, HTMLCanvasElement>>;
  drinks: Partial<Record<DrinkId, HTMLCanvasElement>>;
}

const IMAGE_PATHS = {
  bistroBg: '/src/assets/images/bistro_kitchen_bg_1796007040426.jpg',
  counterBg: '/src/assets/images/counter_prep_wood_marble_1796007441914.jpg',
  grillBg: '/src/assets/images/kitchen_grill_press_1796007443185.jpg',
  plate: '/src/assets/images/plate_ceramic_3d_1796007443204.jpg',
  thief: '/src/assets/images/thief_robber_3d_1796035965035.jpg',
  proteinsSheet: '/src/assets/images/ingredients_sheet_proteins_breads_1796007443641.jpg',
  coldSheet: '/src/assets/images/ingredients_sheet_cold_sides_1796007445344.jpg',
  drinksSheet: '/src/assets/images/drinks_sheet_3d_1796007444751.jpg',
  critic: '/src/assets/images/customer_critic_1796007039524.jpg',
  commuter: '/src/assets/images/customer_commuter_1796007039971.jpg',
  genz: '/src/assets/images/customer_genz_1796007040683.jpg',
  tourist: '/src/assets/images/customer_tourist_1796007041316.jpg',
  athlete: '/src/assets/images/customer_athlete_1796007040734.jpg',
};

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${src}`));
    img.src = src;
  });
}

// Flood-fill outer solid backdrop (cream or white) into transparent alpha with soft edge feathering
function extractKeyedSprite(
  source: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  tolerance = 36,
  trim = true
): HTMLCanvasElement {
  const w = Math.max(1, Math.round(sw));
  const h = Math.max(1, Math.round(sh));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, w, h);
  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;

  // Sample top-left corner pixel as background color
  const bgR = data[0];
  const bgG = data[1];
  const bgB = data[2];

  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const isBg = (idx: number, tol: number) => {
    const p = idx * 4;
    const dr = data[p] - bgR;
    const dg = data[p + 1] - bgG;
    const db = data[p + 2] - bgB;
    return dr * dr + dg * dg + db * db <= tol * tol;
  };

  const seed = (x: number, y: number) => {
    const idx = y * w + x;
    if (!visited[idx] && isBg(idx, tolerance)) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) {
    seed(x, 0);
    seed(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    seed(0, y);
    seed(w - 1, y);
  }

  while (head < tail) {
    const idx = queue[head++];
    data[idx * 4 + 3] = 0;
    const x = idx % w;
    const y = (idx - x) / w;

    if (x > 0) {
      const n = idx - 1;
      if (!visited[n] && isBg(n, tolerance)) {
        visited[n] = 1;
        queue[tail++] = n;
      }
    }
    if (x < w - 1) {
      const n = idx + 1;
      if (!visited[n] && isBg(n, tolerance)) {
        visited[n] = 1;
        queue[tail++] = n;
      }
    }
    if (y > 0) {
      const n = idx - w;
      if (!visited[n] && isBg(n, tolerance)) {
        visited[n] = 1;
        queue[tail++] = n;
      }
    }
    if (y < h - 1) {
      const n = idx + w;
      if (!visited[n] && isBg(n, tolerance)) {
        visited[n] = 1;
        queue[tail++] = n;
      }
    }
  }

  // Soft 1px feathering on boundary pixels
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      if (!visited[idx]) {
        const hasTransparentNeighbor =
          visited[idx - 1] || visited[idx + 1] || visited[idx - w] || visited[idx + w];
        if (hasTransparentNeighbor && isBg(idx, tolerance + 22)) {
          data[idx * 4 + 3] = 115;
        }
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);

  if (!trim) return canvas;

  // Auto-crop to tight opaque bounding box
  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;
  let found = false;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 20) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
        found = true;
      }
    }
  }
  if (!found) return canvas;

  const tw = Math.max(1, maxX - minX + 1);
  const th = Math.max(1, maxY - minY + 1);
  const trimmed = document.createElement('canvas');
  trimmed.width = tw;
  trimmed.height = th;
  const tCtx = trimmed.getContext('2d');
  tCtx?.drawImage(canvas, minX, minY, tw, th, 0, 0, tw, th);
  return trimmed;
}

function makeLighterDoughVariant(sprite: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = sprite.width;
  c.height = sprite.height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  ctx.filter = 'brightness(1.22) saturate(0.68) contrast(0.9)';
  ctx.drawImage(sprite, 0, 0);
  return c;
}

class AssetManager {
  public assets: GameAssets = {
    bistroBg: null,
    counterBg: null,
    grillBg: null,
    plate: null,
    thief: null,
    thiefDataUrl: null,
    customers: {
      critic: null,
      commuter: null,
      genz: null,
      tourist: null,
      athlete: null,
    },
    foods: {},
    drinks: {},
  };

  private started = false;

  public preload() {
    if (this.started) return;
    this.started = true;

    loadImage(IMAGE_PATHS.bistroBg)
      .then((img) => {
        this.assets.bistroBg = img;
      })
      .catch(() => {});

    loadImage(IMAGE_PATHS.counterBg)
      .then((img) => {
        this.assets.counterBg = img;
      })
      .catch(() => {});

    loadImage(IMAGE_PATHS.grillBg)
      .then((img) => {
        this.assets.grillBg = img;
      })
      .catch(() => {});

    loadImage(IMAGE_PATHS.plate)
      .then((img) => {
        this.assets.plate = extractKeyedSprite(img, 0, 0, img.naturalWidth, img.naturalHeight, 18, true);
      })
      .catch(() => {});

    loadImage(IMAGE_PATHS.thief)
      .then((img) => {
        const sprite = extractKeyedSprite(img, 0, 0, img.naturalWidth, img.naturalHeight, 28, true);
        this.assets.thief = sprite;
        try {
          this.assets.thiefDataUrl = sprite.toDataURL('image/png');
        } catch {
          // ignore
        }
      })
      .catch(() => {});

    // 3x3 Proteins & Breads sheet (Row 0 & Row 1 hold all 6 items)
    loadImage(IMAGE_PATHS.proteinsSheet)
      .then((img) => {
        const cw = img.naturalWidth / 3;
        const ch = img.naturalHeight / 3;
        const pad = cw * 0.03;
        const slice = (col: number, row: number) =>
          extractKeyedSprite(
            img,
            col * cw + pad,
            row * ch + pad,
            cw - pad * 2,
            ch - pad * 2,
            30,
            true
          );

        this.assets.foods.cooked_beef = slice(0, 0);
        this.assets.foods.cooked_chicken = slice(1, 0);
        this.assets.foods.toasted_bun = slice(2, 0);
        this.assets.foods.toasted_sourdough = slice(0, 1);
        this.assets.foods.raw_beef = slice(1, 1);
        this.assets.foods.raw_chicken = slice(2, 1);
        this.assets.foods.raw_bun = makeLighterDoughVariant(this.assets.foods.toasted_bun);
        this.assets.foods.raw_sourdough = makeLighterDoughVariant(this.assets.foods.toasted_sourdough);
      })
      .catch(() => {});

    // 3x3 Cold Prep & Fries sheet (Row 0 & Row 1 hold all 6 items)
    loadImage(IMAGE_PATHS.coldSheet)
      .then((img) => {
        const cw = img.naturalWidth / 3;
        const ch = img.naturalHeight / 3;
        const pad = cw * 0.03;
        const slice = (col: number, row: number) =>
          extractKeyedSprite(
            img,
            col * cw + pad,
            row * ch + pad,
            cw - pad * 2,
            ch - pad * 2,
            30,
            true
          );

        this.assets.foods.bowl = slice(0, 0);
        this.assets.foods.lettuce = slice(1, 0);
        this.assets.foods.tomato = slice(2, 0);
        this.assets.foods.cheese = slice(0, 1);
        this.assets.foods.aioli = slice(1, 1);
        this.assets.foods.fries = slice(2, 1);
      })
      .catch(() => {});

    // 3x1 Drinks sheet (full vertical span 0.305..0.66 keeps lemon/mint/straw intact while avoiding bottom shadow box)
    loadImage(IMAGE_PATHS.drinksSheet)
      .then((img) => {
        const w = img.naturalWidth;
        const h = img.naturalHeight;
        const cw = w / 3;
        const sy = h * 0.305;
        const sh = h * 0.355;
        const insetX = cw * 0.04;

        const sliceDrink = (col: number) =>
          extractKeyedSprite(
            img,
            col * cw + insetX,
            sy,
            cw - insetX * 2,
            sh,
            24,
            true
          );

        this.assets.drinks.lemon_tea = sliceDrink(0);
        this.assets.drinks.berry_fizz = sliceDrink(1);
        this.assets.drinks.espresso = sliceDrink(2);
      })
      .catch(() => {});

    const archetypes: CustomerArchetype[] = ['critic', 'commuter', 'genz', 'tourist', 'athlete'];
    archetypes.forEach((arch) => {
      loadImage(IMAGE_PATHS[arch])
        .then((img) => {
          this.assets.customers[arch] = extractKeyedSprite(
            img,
            0,
            0,
            img.naturalWidth,
            img.naturalHeight,
            42,
            false
          );
        })
        .catch(() => {});
    });
  }
}

export const assetManager = new AssetManager();
